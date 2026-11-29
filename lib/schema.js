import { Type } from "@google/genai";

export const DOC_TYPES = [
  "utility_bill",
  "tax",
  "fine_or_summons",
  "court_or_legal",
  "bank_or_finance",
  "government_notice",
  "healthcare",
  "housing_or_landlord",
  "employment",
  "school",
  "message_or_sms",
  "other"
];

export const URGENCY_LEVELS = ["green", "amber", "red"];
export const AUTH_VERDICTS = ["looks_consistent", "verify_first", "high_risk"];
export const CONFIDENCE_LEVELS = ["high", "medium", "low"];

export const ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  required: [
    "is_readable_document",
    "doc_type",
    "sender",
    "summary_one_line",
    "plain_explanation",
    "what_they_want",
    "amount",
    "deadline",
    "consequence_if_ignored",
    "urgency",
    "key_terms",
    "authenticity",
    "action_plan",
    "extracted_text_preview",
    "notes_for_user"
  ],
  properties: {
    is_readable_document: { type: Type.BOOLEAN },
    doc_type: { type: Type.STRING, enum: DOC_TYPES },
    sender: {
      type: Type.OBJECT,
      required: ["name", "claimed_contact", "source_quote", "confidence"],
      properties: {
        name: { type: Type.STRING, nullable: true },
        claimed_contact: { type: Type.STRING, nullable: true },
        source_quote: { type: Type.STRING, nullable: true },
        confidence: { type: Type.STRING, enum: CONFIDENCE_LEVELS }
      }
    },
    summary_one_line: { type: Type.STRING },
    plain_explanation: { type: Type.STRING },
    what_they_want: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    },
    amount: {
      type: Type.OBJECT,
      nullable: true,
      required: ["value", "currency", "label", "source_quote", "confidence"],
      properties: {
        value: { type: Type.NUMBER, nullable: true },
        currency: { type: Type.STRING, nullable: true },
        label: { type: Type.STRING, nullable: true },
        source_quote: { type: Type.STRING, nullable: true },
        confidence: { type: Type.STRING, enum: CONFIDENCE_LEVELS }
      }
    },
    deadline: {
      type: Type.OBJECT,
      nullable: true,
      required: ["iso", "text", "ambiguous", "source_quote", "confidence"],
      properties: {
        iso: { type: Type.STRING, nullable: true },
        text: { type: Type.STRING, nullable: true },
        ambiguous: { type: Type.BOOLEAN },
        source_quote: { type: Type.STRING, nullable: true },
        confidence: { type: Type.STRING, enum: CONFIDENCE_LEVELS }
      }
    },
    consequence_if_ignored: { type: Type.STRING, nullable: true },
    urgency: {
      type: Type.OBJECT,
      required: ["level", "reason"],
      properties: {
        level: { type: Type.STRING, enum: URGENCY_LEVELS },
        reason: { type: Type.STRING }
      }
    },
    key_terms: {
      type: Type.ARRAY,
      maxItems: "4",
      items: {
        type: Type.OBJECT,
        required: ["term", "meaning"],
        properties: {
          term: { type: Type.STRING },
          meaning: { type: Type.STRING }
        }
      }
    },
    authenticity: {
      type: Type.OBJECT,
      required: ["verdict", "red_flags", "reassuring_signs", "how_to_verify"],
      properties: {
        verdict: { type: Type.STRING, enum: AUTH_VERDICTS },
        red_flags: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ["flag", "why", "quote"],
            properties: {
              flag: { type: Type.STRING },
              why: { type: Type.STRING },
              quote: { type: Type.STRING }
            }
          }
        },
        reassuring_signs: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        },
        how_to_verify: { type: Type.STRING }
      }
    },
    action_plan: {
      type: Type.ARRAY,
      maxItems: "6",
      items: {
        type: Type.OBJECT,
        required: ["step", "detail"],
        properties: {
          step: { type: Type.STRING },
          detail: { type: Type.STRING }
        }
      }
    },
    extracted_text_preview: { type: Type.STRING },
    notes_for_user: { type: Type.STRING, nullable: true }
  }
};

function isPlainObject(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isStringOrNull(v) {
  return v === null || typeof v === "string";
}

function isValidIsoDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function validateAnalysisResponse(data) {
  const errors = [];
  if (!isPlainObject(data)) {
    return { ok: false, errors: ["Response must be an object"] };
  }

  if (typeof data.is_readable_document !== "boolean") {
    errors.push("is_readable_document must be boolean");
  }
  if (!DOC_TYPES.includes(data.doc_type)) {
    errors.push("doc_type is invalid");
  }

  if (!isPlainObject(data.sender)) {
    errors.push("sender must be an object");
  } else {
    if (!isStringOrNull(data.sender.name)) errors.push("sender.name must be string|null");
    if (!isStringOrNull(data.sender.claimed_contact)) errors.push("sender.claimed_contact must be string|null");
    if (!isStringOrNull(data.sender.source_quote)) errors.push("sender.source_quote must be string|null");
    if (!CONFIDENCE_LEVELS.includes(data.sender.confidence)) errors.push("sender.confidence is invalid");
  }

  if (typeof data.summary_one_line !== "string") errors.push("summary_one_line must be string");
  if (typeof data.plain_explanation !== "string") errors.push("plain_explanation must be string");

  if (!Array.isArray(data.what_they_want) || !data.what_they_want.every((s) => typeof s === "string")) {
    errors.push("what_they_want must be string[]");
  }

  if (data.amount !== null) {
    if (!isPlainObject(data.amount)) {
      errors.push("amount must be object|null");
    } else {
      const valOk = data.amount.value === null || (typeof data.amount.value === "number" && Number.isFinite(data.amount.value));
      if (!valOk) errors.push("amount.value must be number|null");
      if (!isStringOrNull(data.amount.currency)) errors.push("amount.currency must be string|null");
      if (!isStringOrNull(data.amount.label)) errors.push("amount.label must be string|null");
      if (!isStringOrNull(data.amount.source_quote)) errors.push("amount.source_quote must be string|null");
      if (!CONFIDENCE_LEVELS.includes(data.amount.confidence)) errors.push("amount.confidence is invalid");
    }
  }

  if (data.deadline !== null) {
    if (!isPlainObject(data.deadline)) {
      errors.push("deadline must be object|null");
    } else {
      const isoOk = data.deadline.iso === null || (typeof data.deadline.iso === "string" && isValidIsoDate(data.deadline.iso));
      if (!isoOk) errors.push("deadline.iso must be YYYY-MM-DD|null");
      if (!isStringOrNull(data.deadline.text)) errors.push("deadline.text must be string|null");
      if (typeof data.deadline.ambiguous !== "boolean") errors.push("deadline.ambiguous must be boolean");
      if (!isStringOrNull(data.deadline.source_quote)) errors.push("deadline.source_quote must be string|null");
      if (!CONFIDENCE_LEVELS.includes(data.deadline.confidence)) errors.push("deadline.confidence is invalid");
    }
  }

  if (!isStringOrNull(data.consequence_if_ignored)) {
    errors.push("consequence_if_ignored must be string|null");
  }

  if (!isPlainObject(data.urgency)) {
    errors.push("urgency must be an object");
  } else {
    if (!URGENCY_LEVELS.includes(data.urgency.level)) errors.push("urgency.level is invalid");
    if (typeof data.urgency.reason !== "string") errors.push("urgency.reason must be string");
  }

  if (!Array.isArray(data.key_terms) || data.key_terms.length > 4) {
    errors.push("key_terms must be array of max 4");
  } else if (!data.key_terms.every((k) => isPlainObject(k) && typeof k.term === "string" && typeof k.meaning === "string")) {
    errors.push("key_terms items must have term and meaning strings");
  }

  if (!isPlainObject(data.authenticity)) {
    errors.push("authenticity must be an object");
  } else {
    if (!AUTH_VERDICTS.includes(data.authenticity.verdict)) errors.push("authenticity.verdict is invalid");
    if (
      !Array.isArray(data.authenticity.red_flags) ||
      !data.authenticity.red_flags.every(
        (r) => isPlainObject(r) && typeof r.flag === "string" && typeof r.why === "string" && typeof r.quote === "string"
      )
    ) {
      errors.push("authenticity.red_flags items must have flag, why, quote strings");
    }
    if (
      !Array.isArray(data.authenticity.reassuring_signs) ||
      !data.authenticity.reassuring_signs.every((s) => typeof s === "string")
    ) {
      errors.push("authenticity.reassuring_signs must be string[]");
    }
    if (typeof data.authenticity.how_to_verify !== "string") {
      errors.push("authenticity.how_to_verify must be string");
    }
  }

  if (!Array.isArray(data.action_plan) || data.action_plan.length > 6) {
    errors.push("action_plan must be array of at most 6");
  } else {
    if (data.is_readable_document === true && data.action_plan.length < 3) {
      errors.push("action_plan must have 3 to 6 items for readable documents");
    }
    if (!data.action_plan.every((a) => isPlainObject(a) && typeof a.step === "string" && typeof a.detail === "string")) {
      errors.push("action_plan items must have step and detail strings");
    }
  }

  if (typeof data.extracted_text_preview !== "string") {
    errors.push("extracted_text_preview must be string");
  }
  if (!isStringOrNull(data.notes_for_user)) {
    errors.push("notes_for_user must be string|null");
  }

  if (data.is_readable_document === true) {
    if (!data.summary_one_line.trim()) errors.push("summary_one_line cannot be empty");
    if (!data.plain_explanation.trim()) errors.push("plain_explanation cannot be empty");
    if (!data.authenticity?.how_to_verify?.trim()) errors.push("authenticity.how_to_verify cannot be empty");
  } else if (data.is_readable_document === false) {
    if (!data.notes_for_user || !data.notes_for_user.trim()) {
      errors.push("notes_for_user must explain why document is unreadable");
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const normalized = {
    ...data,
    extracted_text_preview: data.extracted_text_preview.slice(0, 400)
  };
  if (normalized.authenticity.verdict === "looks_consistent" && normalized.authenticity.red_flags.length > 0) {
    normalized.authenticity = { ...normalized.authenticity, verdict: "verify_first" };
  }

  return { ok: true, value: normalized };
}
