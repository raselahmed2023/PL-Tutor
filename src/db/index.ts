import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export * from "./schema";

const runtime = globalThis as typeof globalThis & { academyPool?: Pool };
const pool = runtime.academyPool ?? new Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.PG_POOL_MAX) || 5,
  idleTimeoutMillis: 15_000,
  connectionTimeoutMillis: 10_000,
  allowExitOnIdle: true,
});
if (process.env.NODE_ENV === "development") runtime.academyPool = pool;

export const db = drizzle(pool, { schema });
