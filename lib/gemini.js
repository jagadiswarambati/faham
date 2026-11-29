import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { ANALYSIS_RESPONSE_SCHEMA, validateAnalysisResponse } from "./schema.js";
import { buildSystemInstruction, buildUserPrompt } from "./prompt.js";

const DEFAULT_MODEL = "gemini-3.6-flash";
const FALLBACK_MODELS = ["gemini-3.5-flash", "gemini-2.5-flash"];

let activeModel = null;
let cachedClient = null;
let cachedKey = null;

export function getActiveModel() {
  return activeModel || process.env.GEMINI_MODEL || DEFAULT_MODEL;
}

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

function getModelCandidates() {
  const list = [getActiveModel(), ...FALLBACK_MODELS];
  return list.filter((m, idx) => m && list.indexOf(m) === idx);
}

function isModelUnavailableError(err) {
  const status = err?.status ?? err?.statusCode;
  const msg = String(err?.message || "").toLowerCase();
  if (status === 404) return true;
  if (
    status === 400 &&
    (msg.includes("model") && (msg.includes("not found") || msg.includes("not supported") || msg.includes("unavailable")))
  ) {
    return true;
  }
  return (
    msg.includes("model not found") ||
    msg.includes("is not found for api version") ||
    msg.includes("not supported for generatecontent") ||
    msg.includes("model unavailable")
  );
}

function isTransientError(err) {
  const status = err?.status ?? err?.statusCode;
  return status === 429 || status === 503;
}

function isThinkingRejectedError(err) {
  const status = err?.status ?? err?.statusCode;
  const msg = String(err?.message || "").toLowerCase();
  return status === 400 && (msg.includes("thinking") || msg.includes("thinkinglevel"));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildConfig(model, systemInstruction, includeThinking) {
  const config = {
    systemInstruction,
    responseMimeType: "application/json",
    responseSchema: ANALYSIS_RESPONSE_SCHEMA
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

async function callModelWithRetries(ai, model, contents, systemInstruction) {
  let includeThinking = true;
  let transientRetries = 0;

  while (true) {
    try {
      const config = buildConfig(model, systemInstruction, includeThinking);
      return await ai.models.generateContent({ model, contents, config });
    } catch (err) {
      if (includeThinking && isThinkingRejectedError(err)) {
        includeThinking = false;
        continue;
      }
      if (isTransientError(err) && transientRetries < 2) {
        transientRetries += 1;
        await sleep(400 * transientRetries);
        continue;
      }
      throw err;
    }
  }
}

async function generateWithFallback(ai, contents, systemInstruction) {
  const candidates = getModelCandidates();
  let lastErr = null;

  for (const model of candidates) {
    try {
      const response = await callModelWithRetries(ai, model, contents, systemInstruction);
      activeModel = model;
      return { response, model };
    } catch (err) {
      lastErr = err;
      if (isModelUnavailableError(err)) {
        continue;
      }
      throw err;
    }
  }

  const err = new Error(lastErr?.message || "No supported Gemini model available");
  err.status = lastErr?.status || 503;
  err.code = "MODEL_UNAVAILABLE";
  throw err;
}

function parseJsonText(rawText) {
  if (typeof rawText !== "string" || !rawText.trim()) return null;
  try {
    return JSON.parse(rawText);
  } catch {
    return null;
  }
}

export async function analyzeDocument({ images = [], imageBase64, mimeType, text, language, level, today }) {
  const ai = getClient();
  const systemInstruction = buildSystemInstruction({ language, level, today });

  const imageList = Array.isArray(images) && images.length
    ? images
    : (imageBase64 && mimeType ? [{ image_base64: imageBase64, mime_type: mimeType }] : []);

  const parts = [];
  for (const img of imageList) {
    parts.push({
      inlineData: {
        data: img.image_base64,
        mimeType: img.mime_type
      }
    });
  }
  const basePrompt = buildUserPrompt({ hasImage: imageList.length > 0, text });
  const multiNote = imageList.length > 1
    ? `\n\nThese ${imageList.length} images are consecutive pages of one document, in order. If any page is blurry or unreadable, note which page in notes_for_user.`
    : "";
  parts.push({
    text: basePrompt + multiNote
  });

  // One initial attempt + one retry on invalid JSON or failed schema validation.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const attemptParts =
      attempt === 0
        ? parts
        : [
            ...parts,
            {
              text: "Your previous output did not match the required JSON schema. Return strictly valid JSON matching every required field."
            }
          ];

    const { response, model } = await generateWithFallback(
      ai,
      [{ role: "user", parts: attemptParts }],
      systemInstruction
    );

    const parsed = parseJsonText(response?.text);
    if (!parsed) {
      continue;
    }

    const validation = validateAnalysisResponse(parsed);
    if (validation.ok) {
      return { data: validation.value, model };
    }
  }

  const invalidErr = new Error("Model output failed validation");
  invalidErr.code = "INVALID_MODEL_OUTPUT";
  throw invalidErr;
}
