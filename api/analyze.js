import { analyzeDocument } from "../lib/gemini.js";
import { checkRateLimit } from "../lib/rateLimit.js";

const MAX_BODY_BYTES = 4_300_000;
const MAX_PDF_BYTES = 3 * 1024 * 1024;

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf"
]);
const ALLOWED_LANGUAGES = new Set(["en", "ms", "zh", "ta"]);
const ALLOWED_LEVELS = new Set(["simple", "very_simple"]);

function sendError(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function parseBody(rawBody) {
  if (rawBody === undefined || rawBody === null) return null;
  if (typeof rawBody === "string") {
    if (!rawBody.trim()) return {};
    try {
      return JSON.parse(rawBody);
    } catch {
      return undefined;
    }
  }
  if (typeof rawBody === "object" && !Array.isArray(rawBody)) {
    return rawBody;
  }
  return undefined;
}

function stripDataUrlPrefix(base64Str) {
  const match = /^data:[^;]+;base64,(.*)$/is.exec(base64Str.trim());
  const raw = match ? match[1] : base64Str;
  return raw.replace(/\s+/g, "");
}

function isValidBase64(str) {
  if (!str || str.length % 4 !== 0) return false;
  return /^[A-Za-z0-9+/]+={0,2}$/.test(str);
}

function isValidDateString(str) {
  if (typeof str !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function normalizeForQuoteMatch(str) {
  return String(str || "").toLowerCase().replace(/\s+/g, " ").trim();
}

function verifyFactConfidence(obj, haystackNorm) {
  if (!obj || typeof obj !== "object") return;
  const quoteNorm = normalizeForQuoteMatch(obj.source_quote);
  if (!quoteNorm || !haystackNorm || !haystackNorm.includes(quoteNorm)) {
    obj.confidence = "low";
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendError(res, 405, "METHOD_NOT_ALLOWED", "Please send a POST request to analyze a document.");
  }

  const limit = checkRateLimit(req);
  if (!limit.allowed) {
    res.setHeader("Retry-After", String(limit.retryAfterSec));
    return sendError(res, 429, "RATE_LIMITED", "Too many requests. Please wait a moment and try again.");
  }

  const contentLength = Number(req.headers?.["content-length"]);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return sendError(
      res,
      413,
      "PAYLOAD_TOO_LARGE",
      "This upload is too large (limit 4 MB). Please use a smaller photo or paste the text."
    );
  }

  const body = parseBody(req.body);
  if (body === undefined || body === null) {
    return sendError(res, 400, "INVALID_JSON", "We could not read your request. Please try again.");
  }

  if (Buffer.byteLength(JSON.stringify(body), "utf8") > MAX_BODY_BYTES) {
    return sendError(
      res,
      413,
      "PAYLOAD_TOO_LARGE",
      "This upload is too large (limit 4 MB). Please use a smaller photo or paste the text."
    );
  }

  const language = body.language === undefined ? "en" : body.language;
  if (typeof language !== "string" || !ALLOWED_LANGUAGES.has(language)) {
    return sendError(
      res,
      400,
      "INVALID_LANGUAGE",
      "Please choose English, Bahasa Malaysia, Chinese, or Tamil."
    );
  }

  const level = body.level === undefined ? "simple" : body.level;
  if (typeof level !== "string" || !ALLOWED_LEVELS.has(level)) {
    return sendError(res, 400, "INVALID_LEVEL", "Reading level must be simple or very_simple.");
  }

  const today = body.today === undefined ? new Date().toISOString().slice(0, 10) : body.today;
  if (!isValidDateString(today)) {
    return sendError(res, 400, "INVALID_DATE", "Today's date must be in YYYY-MM-DD format.");
  }

  if (body.text !== undefined && body.text !== null && typeof body.text !== "string") {
    return sendError(res, 400, "INVALID_TEXT", "Letter text must be plain text.");
  }
  const cleanText = typeof body.text === "string" ? body.text.trim() : "";

  const normalizedImages = [];

  if (body.images !== undefined && body.images !== null) {
    if (!Array.isArray(body.images)) {
      return sendError(res, 400, "INVALID_IMAGES", "Uploaded images must be a list.");
    }
    if (body.images.length > 3) {
      return sendError(res, 400, "TOO_MANY_IMAGES", "You can upload up to 3 pages at a time.");
    }
    for (const item of body.images) {
      if (!item || typeof item !== "object" || typeof item.image_base64 !== "string") {
        return sendError(res, 400, "INVALID_IMAGE", "Uploaded image data is not valid.");
      }
      if (typeof item.mime_type !== "string" || !ALLOWED_MIME_TYPES.has(item.mime_type)) {
        return sendError(
          res,
          400,
          "UNSUPPORTED_FILE_TYPE",
          "Please upload a JPEG, PNG, or WebP photo, a small PDF, or paste the letter text."
        );
      }
      const cleaned = stripDataUrlPrefix(item.image_base64);
      if (!isValidBase64(cleaned)) {
        return sendError(res, 400, "INVALID_IMAGE", "Uploaded image data could not be decoded.");
      }
      const decodedBytes = Buffer.from(cleaned, "base64").length;
      if (item.mime_type === "application/pdf" && decodedBytes > MAX_PDF_BYTES) {
        return sendError(
          res,
          413,
          "PDF_TOO_LARGE",
          "This PDF is too large (limit 3 MB). Please take a photo of the page or paste the text instead."
        );
      }
      normalizedImages.push({ image_base64: cleaned, mime_type: item.mime_type });
    }
  } else if (body.image_base64 !== undefined && body.image_base64 !== null && body.image_base64 !== "") {
    if (typeof body.image_base64 !== "string") {
      return sendError(res, 400, "INVALID_IMAGE", "Uploaded image data is not valid.");
    }
    if (typeof body.mime_type !== "string" || !ALLOWED_MIME_TYPES.has(body.mime_type)) {
      return sendError(
        res,
        400,
        "UNSUPPORTED_FILE_TYPE",
        "Please upload a JPEG, PNG, or WebP photo, a small PDF, or paste the letter text."
      );
    }

    const cleanImageBase64 = stripDataUrlPrefix(body.image_base64);
    if (!isValidBase64(cleanImageBase64)) {
      return sendError(res, 400, "INVALID_IMAGE", "Uploaded image data could not be decoded.");
    }

    const decodedBytes = Buffer.from(cleanImageBase64, "base64").length;
    if (body.mime_type === "application/pdf" && decodedBytes > MAX_PDF_BYTES) {
      return sendError(
        res,
        413,
        "PDF_TOO_LARGE",
        "This PDF is too large (limit 3 MB). Please take a photo of the page or paste the text instead."
      );
    }
    normalizedImages.push({ image_base64: cleanImageBase64, mime_type: body.mime_type });
  } else if (body.mime_type !== undefined && body.mime_type !== null && body.mime_type !== "") {
    if (typeof body.mime_type !== "string" || !ALLOWED_MIME_TYPES.has(body.mime_type)) {
      return sendError(
        res,
        400,
        "UNSUPPORTED_FILE_TYPE",
        "Please upload a JPEG, PNG, or WebP photo, a small PDF, or paste the letter text."
      );
    }
  }

  if (!normalizedImages.length && !cleanText) {
    return sendError(
      res,
      400,
      "EMPTY_INPUT",
      "Please upload a photo, select a small PDF, or paste the text of the letter."
    );
  }

  try {
    const { data } = await analyzeDocument({
      images: normalizedImages,
      text: cleanText,
      language,
      level,
      today
    });
    const haystackNorm = normalizeForQuoteMatch(
      [cleanText, data.extracted_text_preview].filter(Boolean).join(" ")
    );
    verifyFactConfidence(data.sender, haystackNorm);
    verifyFactConfidence(data.amount, haystackNorm);
    verifyFactConfidence(data.deadline, haystackNorm);
    return res.status(200).json(data);
  } catch (err) {
    if (err?.code === "SERVER_CONFIG_ERROR") {
      return sendError(
        res,
        500,
        "SERVER_CONFIG_ERROR",
        "The service is not configured yet. Please add a Gemini API key on the server."
      );
    }
    if (err?.code === "INVALID_MODEL_OUTPUT") {
      return sendError(
        res,
        502,
        "INVALID_MODEL_OUTPUT",
        "We could not read a clear result from this document. Please try again."
      );
    }
    if (err?.code === "MODEL_UNAVAILABLE") {
      return sendError(
        res,
        503,
        "MODEL_UNAVAILABLE",
        "The analysis service is temporarily unavailable. Please try again shortly."
      );
    }
    if (err?.status === 429 || err?.statusCode === 429) {
      return sendError(
        res,
        429,
        "UPSTREAM_RATE_LIMIT",
        "The analysis service is busy right now. Please wait a moment and try again."
      );
    }
    console.error("Analyze failed:", err?.code || err?.status || "UNKNOWN_ERROR");
    return sendError(
      res,
      502,
      "ANALYSIS_FAILED",
      "Something went wrong while reading the document. Please try again."
    );
  }
}
