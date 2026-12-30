import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { claude } from "./ai/claude.js";
import { claudeReplyReader, type ReplyReader } from "./ai/reply-reader.js";
import { claudeRephraser, type Rephraser } from "./ai/rephraser.js";
import { claudeReviewer, type Reviewer } from "./ai/reviewer.js";
import { claudeWriter, type Writer } from "./ai/writer.js";
import { config } from "./config.js";
import { draftRoutes } from "./controllers/drafts.js";
import { errorHandler } from "./controllers/errors.js";
import { notificationRoutes } from "./controllers/notifications.js";
import { contactRoutes } from "./controllers/contacts.js";
import { registerRoutes } from "./controllers/register.js";
import { replyRoutes } from "./controllers/replies.js";
import { resultRoutes } from "./controllers/results.js";
import { Store } from "./model/store.js";

interface Options {
  store?: Store;
  /** Tests pass stand-ins for these three, so they never call Claude. */
  write?: Writer;
  read?: ReplyReader;
  review?: Reviewer;
  rephrase?: Rephraser;
  /** Where the latest AI test result is saved. */
  resultsFile?: string;
}

export function createApp(options: Options = {}) {
  const model = config.CLAUDE_MODEL;
  const ask = claude(config.ANTHROPIC_API_KEY, model);
  const { store = new Store(), write = claudeWriter(ask), read = claudeReplyReader(ask), review = claudeReviewer(ask), rephrase = claudeRephraser(ask), resultsFile = null } = options;

  const app = express();
  app.use(helmet());
  app.use(cors({ origin: config.FRONTEND_ORIGIN }));
  app.use(rateLimit({ windowMs: 60_000, limit: 300 }));
  app.use(express.json({ limit: "200kb" }));

  // Says whether a key is set. Never returns the key itself.
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, claudeKeySet: config.ANTHROPIC_API_KEY !== "" });
  });
  app.use("/api", registerRoutes(store));
  app.use("/api", draftRoutes(store, write, review, rephrase, model));
  app.use("/api", contactRoutes(store));
  app.use("/api", notificationRoutes(store, model));
  app.use("/api", replyRoutes(store, read));
  app.use("/api", resultRoutes(write, read, review, model, resultsFile));
  app.use("/api", (_req, res) => void res.status(404).json({ error: "Not found." }));
  app.use(errorHandler);
  return app;
}
