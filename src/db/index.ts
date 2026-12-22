import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export * from "./schema";

/** pg already treats these modes as verify-full, but warns that a future release will not. Name the current behavior. */
function explicitSsl(url?: string) {
  return url?.includes("uselibpqcompat=true") ? url : url?.replace(/([?&]sslmode=)(?:prefer|require|verify-ca)(?=&|$)/, "$1verify-full");
}

const runtime = globalThis as typeof globalThis & { academyPool?: Pool };
const pool = runtime.academyPool ?? new Pool({
  connectionString: explicitSsl(process.env.DATABASE_URL),
  max: Number(process.env.PG_POOL_MAX) || 5,
  idleTimeoutMillis: 15_000,
  connectionTimeoutMillis: 10_000,
  allowExitOnIdle: true,
});
if (process.env.NODE_ENV === "development") runtime.academyPool = pool;

export const db = drizzle(pool, { schema });
