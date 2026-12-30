import type { ErrorRequestHandler } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { ClaudeError } from "../ai/claude.js";
import { ImportError } from "../model/excel.js";

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/** Turns errors into a clear message. Unexpected details stay in the server log. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) return void res.status(err.status).json({ error: err.message });
  if (err instanceof ImportError) return void res.status(400).json({ error: err.message });
  if (err instanceof ClaudeError) return void res.status(502).json({ error: err.message });
  if (err instanceof ZodError) return void res.status(400).json({ error: err.issues[0]?.message ?? "Invalid input." });
  if (err instanceof multer.MulterError) {
    const tooBig = err.code === "LIMIT_FILE_SIZE";
    return void res.status(tooBig ? 413 : 400).json({ error: tooBig ? "The file is too large. The limit is 2 MB." : "The upload was not valid." });
  }
  if (err?.type === "entity.parse.failed") return void res.status(400).json({ error: "The request was not valid JSON." });
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server." });
};
