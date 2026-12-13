import { app } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { pool } from "./config/database.js";

async function bootstrap() {
  try {
    logger.info("Initializing PMS server...");

    const server = app.listen(env.PORT, () => {
      logger.info(`${env.PORT} PMS server is up!`);
      logger.info(`Environment: ${env.NODE_ENV}`);
    });

    // graceful shutdown
    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        logger.info("HTTP server closed.");
        await pool.end();
        logger.info("PostgreSQL pool drained.");
        process.exit(0);
      });

      // force shutdown if taking too long
      setTimeout(() => {
        logger.error("Forced shutdown due to timeout");
        process.exit(1);
      }, 10000);
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  } catch (error) {
    logger.fatal({ error }, "Failed to start PMS server");
    process.exit(1);
  }
}

bootstrap();
