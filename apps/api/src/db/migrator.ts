import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pool, withTransaction } from "../config/database.js";
import { logger } from "../config/logger.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsDir = path.join(__dirname, "migrations");

export function getExpectedMigrations(): string[] {
  if (!fs.existsSync(migrationsDir)) {
    throw new Error(`Migrations directory does not exist: ${migrationsDir}`);
  }

  return fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();
}

export function isSchemaVersionCurrent(
  expected: string[],
  applied: string[],
): boolean {
  const expectedSorted = [...expected].sort();
  const appliedSorted = [...applied].sort();
  return (
    expectedSorted.length === appliedSorted.length &&
    expectedSorted.every((migration, index) => migration === appliedSorted[index])
  );
}

export async function checkSchemaVersion(): Promise<boolean> {
  try {
    const expected = getExpectedMigrations();
    const result = await pool.query<{ migration_name: string }>(
      "SELECT migration_name FROM schema_migrations ORDER BY migration_name ASC",
    );
    return isSchemaVersionCurrent(
      expected,
      result.rows.map((row) => row.migration_name),
    );
  } catch (err) {
    logger.error({ err }, "Database schema version check failed");
    return false;
  }
}

export async function runMigrations() {
  logger.info("Starting database migrations...");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      migration_name VARCHAR(255) UNIQUE NOT NULL,
      executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const executedResult = await pool.query<{ migration_name: string }>(
    "SELECT migration_name FROM schema_migrations ORDER BY id ASC",
  );
  const executedSet = new Set(executedResult.rows.map((r) => r.migration_name));

  const migrationFiles = getExpectedMigrations();

  let count = 0;
  for (const file of migrationFiles) {
    if (executedSet.has(file)) {
      continue;
    }

    const filePath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(filePath, "utf-8");

    logger.info({ migration: file }, "Executing migration");

    await withTransaction(async (client) => {
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (migration_name) VALUES ($1)",
        [file],
      );
    });

    logger.info({ migration: file }, "Migration completed successfully");
    count++;
  }

  logger.info({ executedCount: count }, "Database migrations finished");
}

// Allow direct execution via CLI
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runMigrations()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      logger.error({ err }, "Migration failed");
      await pool.end();
      process.exit(1);
    });
}
