import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import healthHandler from "./api/health.js";
import analyzeHandler from "./api/analyze.js";
import ttsHandler from "./api/tts.js";
import askHandler from "./api/ask.js";
import verifySenderHandler from "./api/verify-sender.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT) || 8080;

app.use(express.json({ limit: "5mb" }));
app.use(express.static(path.join(__dirname, "public")));
// Serve fictional sample texts for the "Try a sample" UI buttons
app.use("/samples-text", express.static(path.join(__dirname, "samples-text")));

app.all("/api/health", healthHandler);
app.all("/api/analyze", analyzeHandler);
app.all("/api/tts", ttsHandler);
app.all("/api/ask", askHandler);
app.all("/api/verify-sender", verifySenderHandler);

app.use((err, req, res, next) => {
  if (err?.type === "entity.too.large") {
    return res.status(413).json({
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "This upload is too large (limit 4 MB). Please use a smaller photo or paste the text."
      }
    });
  }
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "We could not read your request. Please try again."
      }
    });
  }
  return next(err);
});

app.listen(port, () => {
  console.log(`Faham local server listening on http://localhost:${port}`);
});
