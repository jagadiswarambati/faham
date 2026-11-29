import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import healthHandler from "./api/health.js";
import analyzeHandler from "./api/analyze.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT) || 8080;

app.use(express.json({ limit: "5mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.all("/api/health", healthHandler);
app.all("/api/analyze", analyzeHandler);

app.listen(port, () => {
  console.log(`Faham local server listening on http://localhost:${port}`);
});
