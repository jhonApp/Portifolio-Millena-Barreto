import { afterEach, describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { acquireLock, LockHeldError, lockPathFor, OWNER_ENV } from "../../../scripts/integration-lock.mjs";

// Two integration runs share one database (CLAUDE.md, "Database"): the second must stop at once and say
// who holds it, instead of failing later with timeouts or missing rows.

const dirs: string[] = [];
function lockFile(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "lock-test-"));
  dirs.push(dir);
  return path.join(dir, "run.lock");
}
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const alive = () => true;
const dead = () => false;

describe("integration run lock", () => {
  it("a second run is refused and the message names the holder", () => {
    const file = lockFile();
    acquireLock({ path: file, pid: 111, cwd: "d:/checkout-a", isAlive: alive, env: {} });
    expect(() => acquireLock({ path: file, pid: 222, isAlive: alive, env: {} })).toThrow(LockHeldError);
    expect(() => acquireLock({ path: file, pid: 222, isAlive: alive, env: {} })).toThrow(/process 111.*d:\/checkout-a/);
  });

  it("the message names the file to delete", () => {
    const file = lockFile();
    acquireLock({ path: file, pid: 111, isAlive: alive, env: {} });
    expect(() => acquireLock({ path: file, pid: 222, isAlive: alive, env: {} })).toThrow(file);
  });

  it("a holder that is no longer running is replaced", () => {
    const file = lockFile();
    acquireLock({ path: file, pid: 111, isAlive: alive, env: {} });
    const second = acquireLock({ path: file, pid: 222, isAlive: dead, env: {} });
    expect(JSON.parse(readFileSync(file, "utf8")).pid).toBe(222);
    second.release();
    expect(existsSync(file)).toBe(false);
  });

  it("release frees the lock, and a run can only release its own", () => {
    const file = lockFile();
    const first = acquireLock({ path: file, pid: 111, isAlive: alive, env: {} });
    writeFileSync(file, JSON.stringify({ pid: 999, cwd: "x", startedAt: "t" }));
    first.release();
    expect(existsSync(file)).toBe(true);
    writeFileSync(file, JSON.stringify({ pid: 111, cwd: "x", startedAt: "t" }));
    first.release();
    expect(existsSync(file)).toBe(false);
    acquireLock({ path: file, pid: 222, isAlive: alive, env: {} });
  });

  it("a run started by the holder (test:integration:both) may go on and does not release it", () => {
    const file = lockFile();
    acquireLock({ path: file, pid: 111, isAlive: alive, env: {} });
    const child = acquireLock({ path: file, pid: 333, isAlive: alive, env: { [OWNER_ENV]: "111" } });
    child.release();
    expect(JSON.parse(readFileSync(file, "utf8")).pid).toBe(111);
    expect(() => acquireLock({ path: file, pid: 444, isAlive: alive, env: { [OWNER_ENV]: "555" } })).toThrow(LockHeldError);
  });

  it("an unreadable lock file counts as held", () => {
    const file = lockFile();
    writeFileSync(file, "");
    expect(() => acquireLock({ path: file, pid: 222, isAlive: alive, env: {} })).toThrow(/could not be read/);
  });

  it("each database has its own lock", () => {
    expect(lockPathFor("http://127.0.0.1:54321")).toBe(lockPathFor("http://127.0.0.1:54321/rest"));
    expect(lockPathFor("http://127.0.0.1:54321")).not.toBe(lockPathFor("http://127.0.0.1:54421"));
  });
});
