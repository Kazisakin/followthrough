import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import type { ReplyReader } from "../ai/reply-reader.js";
import type { Reviewer } from "../ai/reviewer.js";
import type { Writer } from "../ai/writer.js";
import { testAi, type AiTestResult } from "../evaluation/ai-test.js";
import { testChecker } from "../evaluation/mistakes.js";
import { readRegister } from "../model/excel.js";
import type { Register } from "../model/types.js";

const sampleFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../sample-data/project-1-sample-data.xlsx");

/** The tests always use the supplied file, so results never depend on the user's changes. */
export function resultRoutes(write: Writer, read: ReplyReader, review: Reviewer, model: string, file: string | null): Router {
  const router = Router();
  let sample: Promise<Register> | null = null;
  const register = () => (sample ??= readRegister(readFileSync(sampleFile)));
  let latest: AiTestResult | null = null;
  try {
    if (file) latest = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    // No saved result yet.
  }
  let running: Promise<AiTestResult> | null = null;

  router.get("/results", async (_req, res) => {
    res.json({ checker: testChecker(await register()), ai: latest });
  });

  router.post("/results", rateLimit({ windowMs: 60_000, limit: 3, message: { error: "Wait a minute before testing again." } }), async (_req, res) => {
    running ??= testAi(await register(), write, read, review, model).finally(() => { running = null; });
    latest = await running;
    if (file) {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, `${JSON.stringify(latest, null, 2)}\n`);
    }
    res.json({ checker: testChecker(await register()), ai: latest });
  });

  return router;
}
