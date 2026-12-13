import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { env } from "./env.js";
import { logger } from "./logger.js";

const { Pool } = pg;

const useSsl =
  env.DATABASE_URL.includes("supabase.co") ||
  env.DATABASE_URL.includes("sslmode=require") ||
  (env.NODE_ENV === "production" && !env.DATABASE_URL.includes("localhost"));

const caPem = env.DATABASE_SSL_CA
  ? fs.readFileSync(path.resolve(process.cwd(), env.DATABASE_SSL_CA), "utf8")
  : env.DATABASE_SSL_CA && env.DATABASE_SSL_CA !== "true"
    ? env.DATABASE_SSL_CA.replace(/\\n/g, "\n")
    : undefined;

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  min: env.DB_POOL_MIN,
  max: env.DB_POOL_MAX,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  ...(useSsl
    ? {
        ssl: {
          rejectUnauthorized: env.DATABASE_SSL_REJECT_UNAUTHORIZED,
          ...(caPem ? { ca: caPem } : {}),
        },
      }
    : {}),
});

pool.on("error", (err) => {
  logger.error({ err }, "Unexpected error on idle PostgreSQL client");
});

export async function query<T extends pg.QueryResultRow = any>(
  text: string,
  params?: any[],
): Promise<pg.QueryResult<T>> {
  const start = Date.now();
  const res = await pool.query<T>(text, params);
  const duration = Date.now() - start;
  logger.debug(
    { text, duration, rowCount: res.rowCount },
    "Executed PostgreSQL query",
  );
  return res;
}

export async function withTransaction<T>(
  callback: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    const res = await pool.query("SELECT 1 as healthy");
    return res.rows[0]?.healthy === 1;
  } catch (err) {
    logger.error({ err }, "Database health check failed");
    return false;
  }
}
