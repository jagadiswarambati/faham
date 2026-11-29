import { GoogleGenAI } from "@google/genai";
import { checkRateLimit } from "../lib/rateLimit.js";

const TTS_MODELS = ["gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts"];
const MAX_TEXT_CHARS = 1200;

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

function wrapPcmAsWav(pcmBuffer, mimeType = "") {
  const rateMatch = /rate=(\d+)/i.exec(mimeType);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const channels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * channels * (bitsPerSample / 8);
  const blockAlign = channels * (bitsPerSample / 8);

  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcmBuffer.length, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function extractAudioPart(response) {
  const parts = response?.candidates?.[0]?.content?.parts || [];
  for (const part of parts) {
    if (part?.inlineData?.data) {
      return part.inlineData;
    }
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendError(res, 405, "METHOD_NOT_ALLOWED", "Please send a POST request.");
  }

  const limit = checkRateLimit(req);
  if (!limit.allowed) {
    res.setHeader("Retry-After", String(limit.retryAfterSec));
    return sendError(res, 429, "RATE_LIMITED", "Too many requests. Please wait a moment and try again.");
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) {
    return sendError(res, 400, "EMPTY_TEXT", "Please provide text to read aloud.");
  }
  if (text.length > MAX_TEXT_CHARS) {
    return sendError(res, 400, "TEXT_TOO_LONG", "Text chunk is too long for speech.");
  }

  const language = typeof body?.language === "string" ? body.language.trim() : "en";
  const promptText = language
    ? `Read the following text aloud naturally in ${language}:\n${text}`
    : text;

  try {
    const ai = getClient();
    let lastErr = null;

    for (const model of TTS_MODELS) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [{ parts: [{ text: promptText }] }],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: "Kore" }
              }
            }
          }
        });

        const inline = extractAudioPart(response);
        if (!inline) {
          throw new Error("NO_AUDIO_PART");
        }

        const rawBuf = Buffer.from(inline.data, "base64");
        const mime = String(inline.mimeType || "audio/pcm;rate=24000").toLowerCase();
        const isAlreadyContainer = mime.includes("wav") || mime.includes("mp3") || mime.includes("mpeg") || mime.includes("ogg");
        const outBuf = isAlreadyContainer ? rawBuf : wrapPcmAsWav(rawBuf, mime);
        const outMime = isAlreadyContainer ? mime.split(";")[0] : "audio/wav";

        res.setHeader("Content-Type", outMime);
        res.setHeader("Cache-Control", "no-store");
        return res.status(200).send(outBuf);
      } catch (err) {
        lastErr = err;
        if (isModelUnavailableError(err)) {
          continue;
        }
        throw err;
      }
    }

    throw lastErr || new Error("TTS model unavailable");
  } catch (err) {
    if (err?.code === "SERVER_CONFIG_ERROR") {
      return sendError(res, 500, "SERVER_CONFIG_ERROR", "Speech service is not configured.");
    }
    if (err?.status === 429 || err?.statusCode === 429) {
      return sendError(res, 429, "UPSTREAM_RATE_LIMIT", "Speech service is busy. Showing captions instead.");
    }
    console.error("TTS failed:", err?.code || err?.status || "UNKNOWN_ERROR");
    return sendError(res, 502, "TTS_FAILED", "Could not generate speech. Showing captions instead.");
  }
}
