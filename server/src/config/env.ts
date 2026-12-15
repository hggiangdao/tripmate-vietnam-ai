import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveServerRoot(startDir: string): string {
  let current = startDir;
  for (let i = 0; i < 6; i += 1) {
    if (fs.existsSync(path.join(current, "package.json"))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return path.resolve(startDir, "..", "..");
}

const SERVER_ROOT = resolveServerRoot(__dirname);

dotenv.config({ path: path.join(SERVER_ROOT, ".env") });

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  CLIENT_ORIGIN: z.string().default("http://localhost:5173"),
  AI_SERVICE_URL: z.string().url().default("http://127.0.0.1:8000"),
  MONGODB_URI: z.string().min(1, "Thiếu MONGODB_URI trong server/.env"),
  MONGODB_TEST_URI: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().min(16, "JWT_ACCESS_SECRET phải dài tối thiểu 16 ký tự"),
  JWT_REFRESH_SECRET: z.string().min(16, "JWT_REFRESH_SECRET phải dài tối thiểu 16 ký tự"),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("[Server Env Error]", parsed.error.flatten().fieldErrors);
  throw new Error("Cấu hình biến môi trường server/.env không hợp lệ.");
}

export const env = parsed.data;
export const PROJECT_ROOT = path.resolve(SERVER_ROOT, "..");
export const DESTINATIONS_JSON_PATH = path.join(
  PROJECT_ROOT,
  "ai_service",
  "data",
  "destinations.json"
);
export const CLIENT_PUBLIC_DIR = path.join(PROJECT_ROOT, "client", "public");
export const ANH_DIA_DIEM_DIR = path.join(CLIENT_PUBLIC_DIR, "images", "anhdiadiem");
