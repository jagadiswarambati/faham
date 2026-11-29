import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import analyzeHandler from "../api/analyze.js";

const SAMPLES = [
  { id: "utility-bill", file: "utility-bill.png" },
  { id: "fine-notice", file: "fine-notice.png" },
  { id: "scam-message", file: "scam-message.png" },
];
const LANGS = ["en", "ms", "zh", "ta"];
const LEVELS = ["simple", "very_simple"];

const force = process.argv.includes("--force");
const resultsDir = path.resolve("public/samples/results");
await fs.mkdir(resultsDir, { recursive: true });

function invokeAnalyze(body, idx) {
  return new Promise((resolve) => {
    let statusCode = 200;
    const headers = {};
    const req = {
      method: "POST",
      headers: { "x-forwarded-for": `127.0.1.${(idx % 200) + 1}` },
      body,
    };
    const res = {
      setHeader(k, v) { headers[k] = v; },
      status(code) { statusCode = code; return this; },
      json(payload) { resolve({ status: statusCode, headers, payload }); },
    };
    analyzeHandler(req, res).catch((err) => {
      resolve({ status: 500, headers, payload: { error: { code: "SCRIPT_ERROR", message: err.message } } });
    });
  });
}

const today = new Date().toISOString().slice(0, 10);
let idx = 0;
let saved = 0;
let skipped = 0;
let failed = 0;

for (const sample of SAMPLES) {
  const imgPath = path.resolve("public/samples", sample.file);
  const imgBuf = await fs.readFile(imgPath);
  const image_base64 = imgBuf.toString("base64");

  for (const language of LANGS) {
    for (const level of LEVELS) {
      idx++;
      const outFile = `${sample.id}-${language}-${level}.json`;
      const outPath = path.join(resultsDir, outFile);

      if (!force) {
        try {
          await fs.access(outPath);
          skipped++;
          console.log(`skip ${outFile}`);
          continue;
        } catch {}
      }

      const { status, payload } = await invokeAnalyze(
        { image_base64, mime_type: "image/png", language, level, today },
        idx
      );

      if (status === 200 && payload && !payload.error) {
        await fs.writeFile(outPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
        saved++;
        console.log(`saved ${outFile} (verdict=${payload.authenticity?.verdict}, urgency=${payload.urgency?.level})`);
      } else {
        failed++;
        console.error(`FAIL ${outFile}: status=${status}`, payload?.error || payload);
      }
    }
  }
}

console.log(`Done. saved=${saved}, skipped=${skipped}, failed=${failed}`);
if (failed > 0) process.exit(1);
