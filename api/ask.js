import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { checkRateLimit } from "../lib/rateLimit.js";

const DEFAULT_MODEL = "gemini-3.6-flash";
const FALLBACK_MODELS = ["gemini-3.5-flash", "gemini-2.5-flash"];
const ALLOWED_LANGUAGES = new Set(["en", "ms", "zh", "ta"]);
const ALLOWED_LEVELS = new Set(["simple", "very_simple"]);
const LANG_NAMES = {
  en: "English",
  ms: "Bahasa Malaysia",
  zh: "Simplified Chinese",
  ta: "Tamil"
};

const ASK_SCHEMA = {
  type: Type.OBJECT,
  required: ["answer"],
  properties: {
    answer: { type: Type.STRING }
  }
};

let activeModel = null;
let cachedClient = null;
let cachedKey = null;

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error("Missing GEMINI_API_KEY");
    err.code = "SERVER_CONFIG_ERROR";
    throw err;
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedKey = apiKey;
  }
  return cachedClient;
}

function sendError(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function isModelUnavailableError(err) {
  const status = err?.status ?? err?.statusCode;
  const msg = String(err?.message || "").toLowerCase();
  if (status === 404) return true;
  if (status === 400 && msg.includes("model")) return true;
  return (
    msg.includes("model not found") ||
    msg.includes("is not found for api version") ||
    msg.includes("not supported") ||
    msg.includes("model unavailable")
  );
}

function isThinkingRejectedError(err) {
  const status = err?.status ?? err?.statusCode;
  const msg = String(err?.message || "").toLowerCase();
  return status === 400 && (msg.includes("thinking") || msg.includes("thinkinglevel"));
}

function buildConfig(model, systemInstruction, includeThinking) {
  const config = {
    systemInstruction,
    responseMimeType: "application/json",
    responseSchema: ASK_SCHEMA
  };
  if (includeThinking) {
    if (model.startsWith("gemini-3")) {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    } else if (model.startsWith("gemini-2.5")) {
      config.thinkingConfig = { thinkingBudget: 0 };
    }
  }
  return config;
}

async function callWithFallback(ai, contents, systemInstruction) {
  const candidates = [activeModel || process.env.GEMINI_MODEL || DEFAULT_MODEL, ...FALLBACK_MODELS]
    .filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  let lastErr = null;
  for (const model of candidates) {
    let includeThinking = true;
    while (true) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents,
          config: buildConfig(model, systemInstruction, includeThinking)
        });
        activeModel = model;
        return res;
      } catch (err) {
        lastErr = err;
        if (includeThinking && isThinkingRejectedError(err)) {
          includeThinking = false;
          continue;
        }
        if (isModelUnavailableError(err)) {
          break;
        }
        throw err;
      }
    }
  }
  throw lastErr || new Error("No supported model available");
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendError(res, 405, "METHOD_NOT_ALLOWED", "Please send a POST request.");
  }

  const limit = checkRateLimit(req);
  if (!limit.allowed) {
    res.setHeader("Retry-After", String(limit.retryAfterSec));
    return sendError(res, 429, "RATE_LIMITED", "Many people are using Faham, please try again in a moment.");
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return sendError(res, 400, "INVALID_JSON", "We could not read your request. Please try again.");
  }

  const question = typeof body.question === "string" ? body.question.trim() : "";
  if (!question) {
    return sendError(res, 400, "EMPTY_QUESTION", "Please type a question first.");
  }
  if (question.length > 400) {
    return sendError(res, 400, "QUESTION_TOO_LONG", "Please keep your question under 400 characters.");
  }

  if (!body.result || typeof body.result !== "object" || Array.isArray(body.result)) {
    return sendError(res, 400, "MISSING_RESULT", "Please analyse a letter first.");
  }

  const language = ALLOWED_LANGUAGES.has(body.language) ? body.language : "en";
  const level = ALLOWED_LEVELS.has(body.level) ? body.level : "simple";
  const levelNote =
    level === "very_simple"
      ? "Use very short, everyday words suitable for someone with low literacy."
      : "Use clear, plain everyday language.";

  const systemInstruction = [
    `You are Faham, a kind assistant helping someone understand an official letter.`,
    `Reply strictly in ${LANG_NAMES[language]}. ${levelNote}`,
    `Answer the user's question in AT MOST 3 short sentences.`,
    `Use ONLY information present in the provided letter analysis JSON.`,
    `If the answer is not in the provided analysis JSON, say clearly that it is not stated in the letter.`,
    `Never invent facts, phone numbers, websites, or agency names. Do not give legal or financial advice, and never claim the letter is genuine.`
  ].join(" ");

  const prompt = `Letter analysis JSON:\n${JSON.stringify(body.result)}\n\nQuestion: ${question}`;

  try {
    const ai = getClient();
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await callWithFallback(
        ai,
        [{ role: "user", parts: [{ text: prompt }] }],
        systemInstruction
      );
      let parsed = null;
      try { parsed = JSON.parse(response?.text || ""); } catch {}
      if (parsed && typeof parsed.answer === "string" && parsed.answer.trim()) {
        return res.status(200).json({ answer: parsed.answer.trim() });
      }
    }
    return sendError(res, 502, "INVALID_MODEL_OUTPUT", "Could not answer right now. Please try again.");
  } catch (err) {
    if (err?.code === "SERVER_CONFIG_ERROR") {
      return sendError(res, 500, "SERVER_CONFIG_ERROR", "The service is not configured yet.");
    }
    if (err?.status === 429 || err?.statusCode === 429) {
      return sendError(res, 429, "UPSTREAM_RATE_LIMIT", "Many people are using Faham, please try again in a moment.");
    }
    console.error("Ask failed:", err?.code || err?.status || "UNKNOWN_ERROR");
    return sendError(res, 502, "ASK_FAILED", "Something went wrong. Please try again.");
  }
}
