import { createApp } from "../src/app.js";
import { standInReader, standInRephraser, standInReviewer, standInWriter } from "./stand-in-writer.js";

// For the browser test only: an empty database in memory, and no calls to Claude.
createApp({ write: standInWriter, read: standInReader, review: standInReviewer }).listen(4100, "127.0.0.1");
