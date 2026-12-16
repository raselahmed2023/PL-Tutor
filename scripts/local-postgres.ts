import EmbeddedPostgres from "embedded-postgres";
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { rm } from "node:fs/promises";
import { promisify } from "node:util";
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

// The library also calls stop() in its signal handler. Share a single close
// operation with that hook, and only stop a cluster we successfully started.
class LocalPostgres extends EmbeddedPostgres {
  private started = false;
  private stopping?: Promise<void>;
  beforeStop?: () => Promise<void>;
  afterStop?: () => Promise<void>;

  override async start() {
    await super.start();
    this.started = true;
  }

  override stop() {
    if (!this.started) return Promise.resolve();
    return this.stopping ??= this.shutdown();
  }

  private async shutdown() {
    try {
      await this.beforeStop?.();
    } finally {
      if (process.platform === "win32") {
        // taskkill can strand Windows workers holding the port or data files.
        // pg_ctl waits for all workers to finish and the checkpoint to complete.
        const { pg_ctl } = await import("@embedded-postgres/windows-" + process.arch);
        await promisify(execFile)(pg_ctl, ["-D", this.options.databaseDir, "-m", "fast", "-w", "stop"], { windowsHide: true });
      } else {
        await super.stop();
      }
      await this.afterStop?.();
    }
  }
}

export async function localDatabase(dir: string, port: number, persistent: boolean) {
  const root = resolve(dir);
  if (!persistent && (dirname(root) !== resolve(tmpdir()) || !/^pl-fixture-[a-z0-9]{6}$/i.test(basename(root)))) {
    throw Error("Expected an isolated temporary fixture directory.");
  }
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const databaseDir = join(dir, "pg");
  const passFile = join(dir, "local-password");
  if (!existsSync(passFile)) writeFileSync(passFile, randomBytes(32).toString("hex"), { flag: "wx", mode: 0o600 });
  const password = readFileSync(passFile, "utf8");
  const pg = new LocalPostgres({
    databaseDir, port, user: "postgres", password, persistent: true, authMethod: "scram-sha-256",
    initdbFlags: ["--encoding=UTF8", "--locale=C"], postgresFlags: ["-h", "127.0.0.1"],
    onLog: () => {}, onError: () => {},
  });
  if (!existsSync(join(databaseDir, "PG_VERSION"))) await pg.initialise();
  await pg.start();
  process.env.DATABASE_URL = "postgresql://postgres:" + password + "@127.0.0.1:" + port + "/postgres";
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  pg.beforeStop = () => client.end();
  // Windows can keep a file handle briefly after PostgreSQL exits.
  if (!persistent) pg.afterStop = () => rm(root, { recursive:true, force:true, maxRetries:10, retryDelay:250 });
  const close = () => pg.stop();
  try {
    await client.connect();
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
    return { client, close };
  } catch (error) {
    await close();
    throw error;
  }
}
