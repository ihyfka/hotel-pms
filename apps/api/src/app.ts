import express, { Express, Response, Request } from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { checkDatabaseHealth } from "./config/database.js";
import { checkSchemaVersion } from "./db/migrator.js";
import { authRouter } from "./modules/auth/auth.router.js";
import { roomsRouter } from "./modules/rooms/rooms.router.js";
import { roomIssuesRouter } from "./modules/roomIssues/roomIssues.router.js";
import { reservationsRouter } from "./modules/reservations/reservations.router.js";
import { allocationsRouter } from "./modules/allocations/allocations.router.js";
import { paymentsRouter } from "./modules/payments/payments.router.js";
import { reportsRouter } from "./modules/reports/reports.router.js";
import { auditRouter } from "./modules/audit/audit.router.js";

export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    }),
  );
  app.use(
    express.json({
      verify: (req, _res, buf) => {
        (req as any).rawBody = buf.toString("utf8");
      },
    }),
  );
  app.use(requestLogger);

  app.get("/health", (_req: Request, res: Response) => {
    res.status(200).json({ status: "healthy" });
  });

  app.get("/health/ready", async (_req: Request, res: Response) => {
    const isDbHealthy = await checkDatabaseHealth();
    if (!isDbHealthy) {
      return res.status(503).json({ status: "unavailable" });
    }
    const isSchemaCurrent = await checkSchemaVersion();
    if (!isSchemaCurrent) {
      return res.status(503).json({ status: "schema_mismatch" });
    }
    return res.status(200).json({ status: "ready" });
  });

  // domain modules
  app.use("/api/v1", authRouter);
  app.use("/api/v1", roomsRouter);
  app.use("/api/v1", roomIssuesRouter);
  app.use("/api/v1", reservationsRouter);
  app.use("/api/v1", allocationsRouter);
  app.use("/api/v1", paymentsRouter);
  app.use("/api/v1", reportsRouter);
  app.use("/api/v1", auditRouter);

  app.use(errorHandler);

  return app;
}

export const app = createApp();
