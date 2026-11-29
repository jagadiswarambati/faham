import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const samplesDir = path.join(rootDir, "samples-text");

const argLang = process.argv.find((a) => !a.startsWith("-") && a !== process.argv[0] && a !== process.argv[1]);
const langFlag = process.argv.find((a) => a.startsWith("--lang="))?.split("=")[1];
const language = langFlag || argLang || process.env.TEST_LANG || "en";
const level = process.env.TEST_LEVEL || "simple";
const port = Number(process.env.PORT) || 8080;
const endpoint = process.env.ANALYZE_URL || `http://127.0.0.1:${port}/api/analyze`;
const today = new Date().toISOString().slice(0, 10);

async function main() {
  const files = (await fs.readdir(samplesDir)).filter((f) => f.endsWith(".txt")).sort();
  if (files.length === 0) {
    console.error("No sample files found in samples-text/");
    process.exit(1);
  }

  console.log(`Testing ${files.length} samples against ${endpoint} (language=${language}, level=${level})`);

  let failures = 0;
  for (const file of files) {
    const text = await fs.readFile(path.join(samplesDir, file), "utf8");
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language, level, today })
      });
      const json = await res.json();
      if (!res.ok) {
        failures += 1;
        console.log(`\n[${file}] HTTP ${res.status} ERROR: ${json?.error?.code} - ${json?.error?.message}`);
        continue;
      }
      console.log(`\n[${file}] OK`);
      console.log(`  type=${json.doc_type} | urgency=${json.urgency?.level} | verdict=${json.authenticity?.verdict} | flags=${json.authenticity?.red_flags?.length ?? 0}`);
      console.log(`  summary: ${json.summary_one_line}`);
      console.log(`  deadline: ${json.deadline ? `${json.deadline.iso} (ambiguous=${json.deadline.ambiguous})` : "none"} | steps=${json.action_plan?.length ?? 0}`);
    } catch (err) {
      failures += 1;
      console.log(`\n[${file}] REQUEST FAILED: ${err.message}`);
    }
  }

  if (failures > 0) {
    process.exitCode = 1;
  }
}

main();
