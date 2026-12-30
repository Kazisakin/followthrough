import { defineConfig } from "@playwright/test";

// Uses its own ports, so it never touches the work in the real app.
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  use: { baseURL: "http://localhost:5174" },
  webServer: [
    { command: "npx tsx --disable-warning=ExperimentalWarning backend/tests/e2e-server.ts", url: "http://127.0.0.1:4100/api/health" },
    { command: "npm run dev -w frontend", url: "http://localhost:5174", env: { WEB_PORT: "5174", API_PORT: "4100" } },
  ],
});
