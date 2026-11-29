// Per-session scratch database inside the running local Supabase Postgres container.
//
//   node scripts/db-sandbox.mjs create [name]   create the database and apply supabase/migrations
//   node scripts/db-sandbox.mjs drop   [name]   drop it
//   node scripts/db-sandbox.mjs list            list the scratch databases
//
// `name` defaults to CLAUDE_NAMESPACE from .env.local (written by scripts/init-env.mjs).
// Only databases whose name starts with `portifolio_claude_` are ever created or dropped here.
//
// What this is for: trying out a new migration or a SQL function without touching the shared
// `postgres` database that the other sessions and the running app use.
// What it is NOT for: integration tests and the browser run. The app talks to Postgres through the
// Supabase API (PostgREST), and PostgREST is bound to the `postgres` database, so those still run
// against the shared stack. See CLAUDE.md, "Database".
//
// Supabase services own the `storage` schema in the real database. Here it is replaced by the
// minimal stub that the migrations need (`storage.buckets`), so a migration that touches more of
// `storage` or `auth` fails in the sandbox and has to be checked against the real stack.
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const PREFIX = "portifolio_claude_";
const ROOT = process.cwd();

function projectId() {
  const toml = readFileSync(join(ROOT, "supabase", "config.toml"), "utf8");
  return toml.match(/^project_id\s*=\s*"([^"]+)"/m)?.[1];
}

const CONTAINER = `supabase_db_${projectId()}`;

function psql(args, input) {
  const r = spawnSync("docker", ["exec", "-i", CONTAINER, "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", ...args], {
    input,
    encoding: "utf8",
    timeout: 120_000,
  });
  if (r.error) throw new Error(`docker is not usable: ${r.error.message}`);
  return { status: r.status ?? 1, out: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim() };
}

function envNamespace() {
  try {
    return readFileSync(join(ROOT, ".env.local"), "utf8").match(/^CLAUDE_NAMESPACE=(.+)$/m)?.[1]?.trim();
  } catch {
    return undefined;
  }
}

function dbName(arg) {
  const name = (arg ?? envNamespace() ?? "").toLowerCase();
  if (!name.startsWith(PREFIX) || !/^[a-z0-9_]{1,63}$/.test(name)) {
    console.error(`Refusing: the database name must match ${PREFIX}<slug> (got "${name || "nothing"}"). Run scripts/init-env.mjs or pass a name.`);
    process.exit(2);
  }
  return name;
}

const [command, arg] = process.argv.slice(2);

if (command === "list") {
  const r = psql(["-tAc", `select datname from pg_database where datname like '${PREFIX}%' order by 1`]);
  console.log(r.out || "(none)");
  process.exit(r.status);
}

if (command === "create") {
  const name = dbName(arg);
  const exists = psql(["-tAc", `select 1 from pg_database where datname = '${name}'`]);
  if (exists.out === "1") {
    console.error(`${name} already exists. Drop it first to start from a clean state.`);
    process.exit(1);
  }
  let r = psql(["-c", `create database ${name}`]);
  if (r.status !== 0) {
    console.error(r.out);
    process.exit(1);
  }
  const dir = join(ROOT, "supabase", "migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const stub =
    "create schema storage; create table storage.buckets " +
    "(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);\n";
  const sql = stub + files.map((f) => readFileSync(join(dir, f), "utf8")).join("\n;\n");
  r = psql(["-d", name, "-q"], sql);
  if (r.status !== 0) {
    console.error(`Migrations failed in ${name}:\n${r.out.split("\n").slice(-15).join("\n")}`);
    process.exit(1);
  }
  console.log(`${name} created, ${files.length} migrations applied.`);
  process.exit(0);
}

if (command === "drop") {
  const name = dbName(arg);
  const r = psql(["-c", `drop database if exists ${name} with (force)`]);
  console.log(r.out);
  process.exit(r.status);
}

console.error("Usage: node scripts/db-sandbox.mjs create|drop [name] | list");
process.exit(2);
