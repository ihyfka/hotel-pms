import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().default(4000),
    DATABASE_URL: z
      .string()
      .default("postgresql://pms_user:pms_password@localhost:5432/demo_pms"),
    DATABASE_SSL_REJECT_UNAUTHORIZED: z
      .enum(["true", "false"])
      .default("true")
      .transform((value) => value === "true"),
    DATABASE_SSL_CA: z.string().optional(),
    DB_POOL_MIN: z.coerce.number().int().min(0).default(1),
    DB_POOL_MAX: z.coerce.number().int().min(1).default(3),

    JWT_SECRET:
      process.env.NODE_ENV === "production"
        ? z.string().min(32)
        : z.string().min(16).default("dev_jwt_secret_key_for_htech_pms_v1"),

    JWT_ISSUER: z.string().default("hotel-pms"),
    CORS_ORIGIN: z.string().default("http://localhost:3000"),
    DEFAULT_HOTEL_ID: z
      .string()
      .uuid()
      .default("00000000-0000-4000-8000-000000000001"),

    BACHS_WEBHOOK_SECRET:
      process.env.NODE_ENV === "production"
        ? z.string().min(32)
        : z.string().default("webhook_secret_key"),

    BACHS_CHECKOUT_BASE_URL: z.string().default("https://sandbox-api.bachs.io"),

    CRON_SECRET:
      process.env.NODE_ENV === "production"
        ? z.string().min(32)
        : z.string().default("cron_secret"),
  })
  .refine((value) => value.DB_POOL_MIN <= value.DB_POOL_MAX, {
    path: ["DB_POOL_MAX"],
    message: "DB_POOL_MAX must be greater than or equal to DB_POOL_MIN",
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", z.treeifyError(parsed.error));
  throw new Error("Invalid environment configuration");
}

export const env = parsed.data;
