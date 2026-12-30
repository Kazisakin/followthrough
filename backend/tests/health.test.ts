import request from "supertest";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("answers, and never returns the Claude key", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test-secret-value");
  const { createApp } = await import("../src/app.js");
  const res = await request(createApp()).get("/api/health");
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ ok: true, claudeKeySet: true });
  expect(JSON.stringify([res.headers, res.text])).not.toContain("test-secret-value");
});
