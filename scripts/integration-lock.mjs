// A lock for the integration suite. The tests of every session and worktree share one local database
// (CLAUDE.md, "Database"), so two runs at the same time break each other: the second one deletes the orders
// of the first (tests/setup/clean-detached-orders.ts), switches the published questionnaire version under it,
// and slows it past its timeouts. The lock is a file in the OS temp folder, named after the database, so it
// is shared by every checkout on this machine.
//
// Used by tests/setup/integration-lock.ts (a Vitest globalSetup) and by scripts/test-integration-both.mjs.
// A holder that is no longer running is taken over, so a crashed run does not block the next one.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

/** The variable a parent run sets for its Vitest children: the pid that already holds the lock. */
export const OWNER_ENV = "INTEGRATION_LOCK_OWNER_PID";

export class LockHeldError extends Error {
  constructor(holder, path) {
    const who = holder
      ? `process ${holder.pid} started at ${holder.startedAt}, from ${holder.cwd}`
      : "another process (its details could not be read)";
    super(
      `Another integration run holds the shared database: ${who}. ` +
        `Wait for it to finish. If that process is gone and this message stays, delete ${path}.`,
    );
    this.name = "LockHeldError";
    this.holder = holder;
  }
}

/** The lock file of the database behind `url`. Different databases do not share a lock. */
export function lockPathFor(url, dir = tmpdir()) {
  let key = "default";
  try {
    const u = new URL(url);
    key = `${u.hostname}:${u.port}`;
  } catch {
    // No usable URL: every run shares the default lock.
  }
  return join(dir, `portifolio-integration-${createHash("sha256").update(key).digest("hex").slice(0, 12)}.lock`);
}

export function processIsAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM: it exists, we are not allowed to signal it.
    return error?.code === "EPERM";
  }
}

function readHolder(path) {
  try {
    const holder = JSON.parse(readFileSync(path, "utf8"));
    return Number.isInteger(holder?.pid) ? holder : null;
  } catch {
    return null;
  }
}

function tryCreate(path, holder) {
  try {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(holder), { flag: "wx" });
    return true;
  } catch (error) {
    if (error?.code === "EEXIST") return false;
    throw error;
  }
}

/**
 * Takes the lock or throws LockHeldError. Returns `{ release }`; release removes the file only when this
 * process still owns it. Options exist for the tests: `pid`, `isAlive`, `env`, `cwd`, `now`.
 * @param {{
 *   path: string,
 *   pid?: number,
 *   cwd?: string,
 *   now?: () => Date,
 *   isAlive?: (pid: number) => boolean,
 *   env?: Record<string, string | undefined>,
 * }} options
 * @returns {{ release: () => void }}
 */
export function acquireLock({
  path,
  pid = process.pid,
  cwd = process.cwd(),
  now = () => new Date(),
  isAlive = processIsAlive,
  env = process.env,
}) {
  const holder = { pid, cwd, startedAt: now().toISOString() };
  const release = () => {
    if (readHolder(path)?.pid !== pid) return;
    try {
      unlinkSync(path);
    } catch {
      // Already gone.
    }
  };

  if (tryCreate(path, holder)) return { release };

  const current = readHolder(path);
  // A parent run (test:integration:both) holds the lock for the Vitest processes it starts.
  const parent = Number(env[OWNER_ENV]);
  if (current && Number.isInteger(parent) && current.pid === parent && isAlive(parent)) return { release: () => {} };
  if (current && isAlive(current.pid)) throw new LockHeldError(current, path);
  if (!current) throw new LockHeldError(null, path);

  // The holder is gone: take over.
  try {
    unlinkSync(path);
  } catch {
    // Someone else removed it first; the create below decides.
  }
  if (tryCreate(path, holder)) return { release };
  throw new LockHeldError(readHolder(path), path);
}
