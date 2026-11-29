// Project entry point for the global SessionStart hook (~/.claude/hooks/init-env.mjs).
// Copy to `scripts/init-env.mjs` in the project and edit CONFIG.
//
// Contract:
//   - Idempotent: SessionStart also fires on resume, clear and compact. A second run changes nothing.
//   - Fast, no network. Slow provisioning (tables, containers) belongs in the project's own commands.
//   - Prints a short summary (port, namespace). It never prints a secret.
//   - Exits non-zero when the environment is not usable. The global hook hands that failure to the agent.
//
// What it does, in order:
//   1. Creates CONFIG.envFile when missing: copy from the main checkout's file, else from `.env.example`.
//   2. Reserves one port per worktree: the first free one above CONFIG.defaultPort that no other
//      worktree has reserved. The reservation lives in a global registry guarded by a lock.
//   3. Derives a namespace `<project>_claude_<branch>` for shared services (database name, table prefix).
//   4. Writes the port and the namespace into CONFIG.envFile.
//
// The registry reduces port races between parallel agents, it does not remove them:
// check the port again right before starting the server.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const CONFIG = {
  project: "portifolio",
  envFile: ".env.local",
  portVar: "APP_PORT",
  defaultPort: 3000,
  namespaceVar: "CLAUDE_NAMESPACE", // null when the project has no shared service to namespace
};

const STATE_DIR = process.env.CLAUDE_STATE_DIR ?? join(homedir(), ".claude", "state");
const REGISTRY = join(STATE_DIR, "env-registry.json");
const LOCK = join(STATE_DIR, "env-registry.lock");

function git(args) {
  const r = spawnSync("git", args, { encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : "";
}

function isFree(port) {
  return new Promise((resolve) => {
    const s = createServer();
    s.once("error", () => resolve(false));
    s.listen(port, () => s.close(() => resolve(true)));
  });
}

async function withLock(fn) {
  mkdirSync(STATE_DIR, { recursive: true });
  const deadline = Date.now() + 5000;
  for (;;) {
    try {
      mkdirSync(LOCK);
      break;
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      try {
        if (Date.now() - statSync(LOCK).mtimeMs > 30000) rmSync(LOCK, { recursive: true, force: true }); // crashed holder
      } catch {}
      if (Date.now() > deadline) throw new Error(`port registry is locked (${LOCK})`);
      await sleep(50);
    }
  }
  try {
    return await fn();
  } finally {
    rmSync(LOCK, { recursive: true, force: true });
  }
}

function loadRegistry() {
  try {
    return JSON.parse(readFileSync(REGISTRY, "utf8"));
  } catch {
    return {};
  }
}

function readVar(text, key) {
  return text.match(new RegExp(`^${key}=(.*)$`, "m"))?.[1]?.trim();
}

function setVar(text, key, value) {
  const re = new RegExp(`^${key}=.*$`, "m");
  if (re.test(text)) return text.replace(re, `${key}=${value}`);
  return `${text}${text && !text.endsWith("\n") ? "\n" : ""}${key}=${value}\n`;
}

const root = git(["rev-parse", "--show-toplevel"]);
if (!root) throw new Error("not a git repository");
process.chdir(root);

const branch = git(["branch", "--show-current"]);
const slug = (branch || basename(root)).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
const namespace = `${CONFIG.project}_claude_${slug}`;
const mainCheckout = git(["worktree", "list", "--porcelain"]).split("\n")[0].replace(/^worktree /, "");

const envPath = join(root, CONFIG.envFile);
let envSource = "kept";
if (!existsSync(envPath)) {
  const candidates = [
    [join(mainCheckout, CONFIG.envFile), "main checkout"],
    [join(root, ".env.example"), ".env.example"],
  ];
  const found = candidates.find(([p]) => p !== envPath && existsSync(p));
  if (found) copyFileSync(found[0], envPath);
  else writeFileSync(envPath, "");
  envSource = found ? `created from ${found[1]}` : "created empty";
}

const port = await withLock(async () => {
  const registry = loadRegistry();
  for (const dir of Object.keys(registry)) if (!existsSync(dir)) delete registry[dir]; // worktree was removed
  const taken = new Set(Object.entries(registry).filter(([dir]) => dir !== root).map(([, v]) => v.port));

  const text = readFileSync(envPath, "utf8");
  let chosen = registry[root]?.port ?? Number(readVar(text, CONFIG.portVar));
  if (!chosen || taken.has(chosen)) {
    chosen = 0;
    for (let p = CONFIG.defaultPort + 1; p <= CONFIG.defaultPort + 200; p++) {
      if (!taken.has(p) && (await isFree(p))) {
        chosen = p;
        break;
      }
    }
    if (!chosen) throw new Error(`no free port in ${CONFIG.defaultPort + 1}-${CONFIG.defaultPort + 200}`);
  }

  registry[root] = { project: CONFIG.project, port: chosen, namespace, branch, updatedAt: new Date().toISOString() };
  writeFileSync(REGISTRY, `${JSON.stringify(registry, null, 2)}\n`);
  return chosen;
});

let text = setVar(readFileSync(envPath, "utf8"), CONFIG.portVar, port);
if (CONFIG.namespaceVar) text = setVar(text, CONFIG.namespaceVar, namespace);
writeFileSync(envPath, text);

const ignored = spawnSync("git", ["check-ignore", "-q", CONFIG.envFile]).status === 0;

console.log(`init-env (${CONFIG.project}): ${root}`);
console.log(`  ${CONFIG.portVar}=${port} (reserved for this worktree; check it is still free before starting the server)`);
if (CONFIG.namespaceVar) console.log(`  ${CONFIG.namespaceVar}=${namespace} (only remove what carries this prefix)`);
console.log(`  ${CONFIG.envFile}: ${envSource}`);
if (!ignored) console.log(`  WARNING: ${CONFIG.envFile} is not in .gitignore; do not commit it`);
