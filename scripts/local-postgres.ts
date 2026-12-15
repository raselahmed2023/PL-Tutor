import EmbeddedPostgres from "embedded-postgres";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

export async function localDatabase(dir: string, port: number, persistent: boolean) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const databaseDir = join(dir, "pg");
  const passFile = join(dir, "local-password");
  if (!existsSync(passFile)) writeFileSync(passFile, randomBytes(32).toString("hex"), { flag: "wx", mode: 0o600 });
  const password = readFileSync(passFile, "utf8");
  const pg = new EmbeddedPostgres({
    databaseDir, port, user: "postgres", password, persistent, authMethod: "scram-sha-256",
    initdbFlags: ["--encoding=UTF8", "--locale=C"], postgresFlags: ["-h", "127.0.0.1"],
    onLog: () => {}, onError: () => {},
  });
  if (!existsSync(join(databaseDir, "PG_VERSION"))) await pg.initialise();
  await pg.start();
  process.env.DATABASE_URL = "postgresql://postgres:" + password + "@127.0.0.1:" + port + "/postgres";
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  const close = async () => { await client.end(); await pg.stop(); };
  try {
    await client.connect();
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
    return { client, close };
  } catch (error) {
    await close();
    throw error;
  }
}
