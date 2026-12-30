import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { config } from "./config.js";
import { Store } from "./model/store.js";

const backend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const app = createApp({
  store: new Store(path.join(backend, ".data/followthrough.db")),
  resultsFile: path.join(backend, "results/ai-test.json"),
});

// Only this computer can reach the API.
app.listen(config.PORT, "127.0.0.1", () => {
  console.log(`API ready on http://localhost:${config.PORT}`);
  if (!config.ANTHROPIC_API_KEY) console.log("No AI key yet. Add it to backend/.env");
});
