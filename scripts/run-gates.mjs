// Project entry point for the global Stop hook (~/.claude/hooks/run-gates.mjs).
// Fast, deterministic gates only. The full suite, integration tests and the browser run belong to
// `verify-feature`, not here.
//
// Exit 0: every gate passed. Exit 1: at least one failed (the global hook turns that into the
// blocking exit 2). Every gate runs, so the agent sees all concrete errors at once.
//
// Baseline (2026-12-11): `tsc` is clean. `next lint` has 6 known warnings: 4 jsx-a11y/alt-text (false
// positives, react-pdf <Image> has no alt prop) and 2 react-hooks/exhaustive-deps in Checkout.tsx.
// The ceiling lives in the `lint` script of package.json (`--max-warnings 6`), so this gate and the CI
// run the same command. A new warning fails; lower the number when a known one is fixed.
//
// Unit tests run only for files changed against the default branch, so a turn that touches one
// module does not pay for the whole suite (about 70 s). Set GATES_FULL=1 to run all of them.
import { spawnSync } from "node:child_process";

const WIN = process.platform === "win32";

function git(args) {
  const r = spawnSync("git", args, { encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : "";
}

function baseRef() {
  for (const ref of ["origin/master", "master", "origin/main", "main"]) {
    if (git(["rev-parse", "--verify", "--quiet", ref])) return ref;
  }
  return "";
}

const base = baseRef();
const unitArgs =
  process.env.GATES_FULL === "1" || !base
    ? ["vitest", "run", "--config", "vitest.config.mts"]
    : ["vitest", "run", "--config", "vitest.config.mts", "--changed", base, "--passWithNoTests"];

const GATES = [
  { name: "types", cmd: "npx", args: ["tsc", "--noEmit"] },
  { name: "lint", cmd: "npm", args: ["run", "lint"] },
  { name: "unit tests", cmd: "npx", args: unitArgs },
];

const failures = [];
for (const g of GATES) {
  const r = spawnSync(g.cmd, g.args, { encoding: "utf8", shell: WIN, timeout: 8 * 60 * 1000 });
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}${r.error ? `\n${r.error.message}` : ""}`;
  if (r.error || r.status !== 0) {
    failures.push(`## ${g.name} (${g.cmd} ${g.args.join(" ")})\n${out.trim().split("\n").slice(-25).join("\n")}`);
  }
}

if (failures.length === 0) process.exit(0);
console.error(failures.join("\n\n"));
process.exit(1);
