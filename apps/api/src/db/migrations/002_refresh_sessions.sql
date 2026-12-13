ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS "refreshTokenHash" TEXT;

UPDATE sessions
SET "revokedAt" = COALESCE("revokedAt", NOW())
WHERE "refreshTokenHash" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_refresh_token_hash
  ON sessions ("refreshTokenHash")
  WHERE "refreshTokenHash" IS NOT NULL;
