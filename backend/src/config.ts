import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, "../.env"), quiet: true });

const schema = z.object({
  ANTHROPIC_API_KEY: z.string().trim().default(""),
  CLAUDE_MODEL: z.string().trim().min(1).default("claude-sonnet-5-6"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  FRONTEND_ORIGIN: z.url().default("http://localhost:5173"),
});

export const config = schema.parse(process.env);
