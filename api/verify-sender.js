import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { checkRateLimit } from "../lib/rateLimit.js";

const DEFAULT_MODEL = "gemini-3.6-flash";
const FALLBACK_MODELS = ["gemini-3.5-flash", "gemini-2.5-flash"];
const ALLOWED_LANGUAGES = new Set(["en", "ms", "zh", "ta"]);
const LANG_NAMES = {
  en: "English",
  ms: "Bahasa Malaysia",
  zh: "Simplified Chinese",
  ta: "Tamil"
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

function isGroundingUnsupportedError(err) {
  const status = err?.status ?? err?.statusCode;
  const msg = String(err?.message || "").toLowerCase();
  return status === 400 && (msg.includes("search") || msg.includes("grounding") || msg.includes("tool"));
}

function extractGroundingSources(response) {
  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seen = new Set();
  const sources = [];
  for (const ch of chunks) {
    const uri = ch?.web?.uri;
    const title = ch?.web?.title || uri;
    if (typeof uri === "string" && /^https?:\/\//i.test(uri) && !seen.has(uri)) {
      seen.add(uri);
      sources.push({ title: String(title).slice(0, 120), url: uri });
    }
  }
  return sources;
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
    return sendError(res, 400, "INVALID_JSON", "We could not read your request.");
  }

  const senderName = typeof body.sender_name === "string" ? body.sender_name.trim().slice(0, 160) : "";
  const claimedContact = typeof body.claimed_contact === "string" ? body.claimed_contact.trim().slice(0, 160) : "";
  const docType = typeof body.doc_type === "string" ? body.doc_type.trim().slice(0, 60) : "other";
  const language = ALLOWED_LANGUAGES.has(body.language) ? body.language : "en";

  if (!senderName && !claimedContact) {
    return sendError(res, 400, "MISSING_SENDER", "No sender name or contact detail was found to check.");
  }

  const systemInstruction = [
    `You are Faham, helping a user check public web information about a sender.`,
    `Reply in ${LANG_NAMES[language]} as plain text in AT MOST 80 words.`,
    `Say what public sources show or do not show about whether this organisation and claimed contact match.`,
    `NEVER say the sender is genuine, authentic, or verified. NEVER invent phone numbers or links.`,
    `Always end with a clear reminder to look up the official website or number yourself.`
  ].join(" ");

  const prompt = [
    `Check public information for:`,
    senderName ? `Organisation / sender name: ${senderName}` : null,
    claimedContact ? `Claimed contact detail: ${claimedContact}` : null,
    `Document type: ${docType}`
  ].filter(Boolean).join("\n");

  const candidates = [activeModel || process.env.GEMINI_MODEL || DEFAULT_MODEL, ...FALLBACK_MODELS]
    .filter((m, i, a) => m && a.indexOf(m) === i);

  try {
    const ai = getClient();
    let lastErr = null;

    for (const model of candidates) {
      try {
        const config = {
          systemInstruction,
          tools: [{ googleSearch: {} }]
        };
        if (model.startsWith("gemini-3")) {
          config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
        }
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config
        });
        activeModel = model;

        const summary = (response?.text || "").trim();
        const sources = extractGroundingSources(response);
        if (!summary) {
          return res.status(200).json({
            summary: "No public search details were returned for this sender. Please look up the official website or number yourself.",
            sources: [],
            grounding_used: false
          });
        }
        return res.status(200).json({
          summary,
          sources,
          grounding_used: sources.length > 0
        });
      } catch (err) {
        lastErr = err;
        if (isModelUnavailableError(err)) continue;
        throw err;
      }
    }
    throw lastErr || new Error("No model available for grounding");
  } catch (err) {
    if (err?.code === "SERVER_CONFIG_ERROR") {
      return sendError(res, 500, "SERVER_CONFIG_ERROR", "The service is not configured yet.");
    }
    if (err?.status === 429 || err?.statusCode === 429) {
      return sendError(res, 429, "UPSTREAM_RATE_LIMIT", "Many people are using Faham, please try again in a moment.");
    }
    if (isGroundingUnsupportedError(err)) {
      return sendError(res, 501, "GROUNDING_UNSUPPORTED", "Online sender lookup is not supported on the current model or key.");
    }
    console.error("Verify-sender failed:", err?.code || err?.status || "UNKNOWN_ERROR");
    return sendError(res, 502, "VERIFY_FAILED", "Could not check online right now. Look up the official website or number yourself.");
  }
}
