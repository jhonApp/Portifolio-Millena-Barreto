// Runs the integration suite twice, once with questionnaire version 2 published and once with version 1,
// and puts the published version back as it was: npm run test:integration:both
// Extra arguments go to Vitest, for example: npm run test:integration:both -- tests/integration/diagnostico/rls.test.ts
//
// It changes which version is published in the LOCAL database, so it refuses any other target. Do not run it
// while another session is running integration tests: they share that database (see CLAUDE.md, "Database").
// Exit codes: 0 both runs passed, 1 a run failed or the setup failed, 2 refused (not a local database).
import { spawn } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import nextEnv from "@next/env";
import { acquireLock, LockHeldError, lockPathFor, OWNER_ENV } from "./integration-lock.mjs";

nextEnv.loadEnvConfig(process.cwd());

const VERSIONS = [2, 1]; // 2 is the default state of the local database; 1 is the second pass.
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (see .env.local).");
  process.exit(1);
}
let host;
try {
  host = new URL(url).hostname;
} catch {
  console.error("SUPABASE_URL is not a valid URL.");
  process.exit(1);
}
if (!LOCAL_HOSTS.has(host)) {
  console.error(
    "Refused: SUPABASE_URL does not point to the local stack. This command changes the published questionnaire version and runs tests that write data.",
  );
  process.exit(2);
}

const db = createClient(url, key, { auth: { persistSession: false } });

// Held for both runs and for the version switches between them. The Vitest children see it through OWNER_ENV.
let lock;
try {
  lock = acquireLock({ path: lockPathFor(url) });
} catch (error) {
  if (error instanceof LockHeldError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
process.on("exit", lock.release);

async function publishedVersion() {
  const { data, error } = await db.from("questionnaire_versions").select("version").eq("status", "published").maybeSingle();
  if (error) throw new Error(`reading the published version: ${error.message}`);
  return data?.version ?? null;
}

async function publish(number) {
  if ((await publishedVersion()) === number) return;
  const { data: target, error } = await db.from("questionnaire_versions").select("id").eq("version", number).maybeSingle();
  if (error) throw new Error(`reading version ${number}: ${error.message}`);
  if (!target) throw new Error(`questionnaire version ${number} does not exist in the local database`);
  const { error: rpcError } = await db.rpc("publish_questionnaire_version", { p_version: target.id });
  if (rpcError) throw new Error(`publishing version ${number}: ${rpcError.message}`);
}

let child = null;
function runVitest(extraArgs) {
  return new Promise((resolve) => {
    child = spawn(
      process.execPath,
      ["node_modules/vitest/vitest.mjs", "run", "--config", "vitest.integration.config.mts", ...extraArgs],
      { stdio: "inherit", env: { ...process.env, [OWNER_ENV]: String(process.pid) } },
    );
    child.on("exit", (code) => {
      child = null;
      resolve(code ?? 1);
    });
    child.on("error", () => {
      child = null;
      resolve(1);
    });
  });
}

async function main() {
  const original = await publishedVersion();
  if (original === null) throw new Error("no questionnaire version is published in the local database");
  const extraArgs = process.argv.slice(2);
  const results = [];
  let restoring = false;

  const restore = async () => {
    if (restoring) return;
    restoring = true;
    try {
      await publish(original);
      console.log(`\nPublished version restored to ${original}.`);
    } catch (error) {
      console.error(`\nCould NOT restore version ${original}: ${error instanceof Error ? error.message : error}`);
      console.error(`Run: npm run quiz:publish -- ${original}`);
      process.exitCode = 1;
    }
  };
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, async () => {
      if (child) child.kill();
      await restore();
      process.exit(130);
    });
  }

  try {
    for (const number of VERSIONS) {
      await publish(number);
      console.log(`\n=== Integration suite with questionnaire version ${number} published ===\n`);
      results.push({ number, code: await runVitest(extraArgs) });
    }
  } finally {
    await restore();
  }

  console.log("\nResult by questionnaire version:");
  for (const { number, code } of results) console.log(`  version ${number}: ${code === 0 ? "passed" : `FAILED (exit ${code})`}`);
  return results.length === VERSIONS.length && results.every((r) => r.code === 0) ? 0 : 1;
}

main().then(
  (code) => {
    process.exitCode = process.exitCode || code;
  },
  (error) => {
    console.error(error instanceof Error ? error.message : "unexpected error");
    process.exitCode = 1;
  },
);
