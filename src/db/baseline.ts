import "./load-env";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { Client } from "pg";
import snapshot from "../../drizzle/meta/0000_snapshot.json";

// Adopt an existing pre-migration schema only after a deliberate, backed-up operator action.
async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('pl-academy:baseline'))");
    const { rows } = await client.query(`SELECT table_name, column_name, data_type, is_nullable
      FROM information_schema.columns WHERE table_schema='public'`);
    const problems: string[] = [];
    for (const table of Object.values(snapshot.tables)) {
      for (const col of Object.values(table.columns)) {
        const actual = rows.find(r => r.table_name === table.name && r.column_name === col.name);
        if (!actual || actual.data_type !== col.type || (actual.is_nullable === "NO") !== col.notNull) {
          problems.push(table.name + "." + col.name);
        }
      }
      const required = Object.keys(table.indexes);
      if (required.length) {
        const idx = await client.query("SELECT indexname FROM pg_indexes WHERE schemaname='public' AND tablename=$1", [table.name]);
        problems.push(...required.filter(name => !idx.rows.some(r => r.indexname===name)));
      }
    }
    const [objects] = (await client.query(`SELECT to_regclass('public.student_code_seq') AS seq,
      to_regclass('drizzle.__drizzle_migrations') AS journal, to_regclass('public.youtube_usage') AS upgraded`)).rows;
    if (!objects.seq || objects.journal || objects.upgraded || problems.length) {
      console.error("Not an untracked baseline. Check schema, sequence and migration journal.", problems);
      process.exitCode = 1;
      return;
    }
    if (!process.argv.includes("--apply")) {
      console.log("Baseline columns and indexes matched. Verify constraints and backup before --apply.");
      return;
    }
    const [initial] = readMigrationFiles({migrationsFolder:"./drizzle"});
    await client.query("CREATE SCHEMA IF NOT EXISTS drizzle");
    await client.query("CREATE TABLE drizzle.__drizzle_migrations (id serial PRIMARY KEY, hash text NOT NULL, created_at bigint)");
    await client.query("INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ($1,$2)",[initial.hash, initial.folderMillis]);
    await client.query("COMMIT");
    console.log("Baseline recorded. Apply remaining migrations with npm run db:migrate.");
  } finally {
    // A disconnected client rolls back an uncommitted inspection or failed adoption.
    await client.end();
  }
}
main().catch(error => { console.error("Baseline inspection failed", error.code ?? error.constructor.name); process.exitCode = 1; });
