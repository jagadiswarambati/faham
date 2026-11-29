/* app.js — Faham frontend logic (plain JS, ES module) */
import { LANGS, t } from "./i18n.js";
import { buildIcsContent } from "./ics.js";
import { playIntro } from "./intro.js";
import { icon } from "./icons.js";

/* ── State ── */
const state = {
  lang: "en",
  level: "simple",
  inputMode: null,
  sampleId: null,
  images: [], // up to 3: { name, file, base64, mimeType, objectUrl }
  text: "",
  loading: false,
  abortController: null,
};

/* ── Helpers ── */
const $ = (id) => document.getElementById(id);
const MAX_SIDE = 1400;
const JPEG_Q = 0.8;
const MAX_JSON_BYTES = 3_500_000;
const MAX_PDF_BYTES = 3 * 1024 * 1024;
const MAX_IMAGES = 3;
const SPEECH_LANG = { en: "en", ms: "ms-MY", zh: "zh-CN", ta: "ta-IN" };
const SS_LARGE_TEXT = "faham_large_text";
const SS_HIGH_CONTRAST = "faham_high_contrast";

let speechRunId = 0;
let captionTimer = null;
let lastResultData = null;
let currentAudio = null;
let currentAudioUrl = null;
let ttsAbortController = null;
let activeUtterance = null;

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function scrollToEl(el) {
  el?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
}

function announceSR(msg) {
  const el = $("sr-status");
  if (!el || !msg) return;
  el.textContent = "";
  setTimeout(() => { el.textContent = msg; }, 30);
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* Days between today (local midnight) and an ISO date string */
function daysFromToday(iso) {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const due = new Date(iso + "T00:00:00");
  return Math.round((due - now) / 86_400_000);
}

/* Escape text for safe innerHTML insertion */
function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* Downscale an image File to max 1400px JPEG and return base64 (no data: prefix) */
function downscaleImage(file, quality = JPEG_Q) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > MAX_SIDE || height > MAX_SIDE) {
        const ratio = Math.min(MAX_SIDE / width, MAX_SIDE / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) return reject(new Error("Canvas toBlob failed"));
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target.result.split(",")[1]);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        },
        "image/jpeg",
        quality
      );
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Image load failed")); };
    img.src = url;
  });
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/* ── UI render ── */
function applyLang(lang) {
  const L = LANGS[lang] ?? LANGS.en;
  document.documentElement.lang = L.htmlLang;
  document.documentElement.dir = L.dir ?? "ltr";
  document.title = "Faham — " + L.tagline;

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    const val = t(lang, key);
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
      el.placeholder = val;
    } else {
      el.textContent = val;
    }
  });

  document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    el.setAttribute("aria-label", t(lang, el.getAttribute("data-i18n-aria")));
  });

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.lang === lang));
  });
}

function setLevel(level) {
  state.level = level;
  document.querySelectorAll(".level-btn").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.level === level));
  });
}

function showStatus(msg, type = "error", { retryable = false } = {}) {
  const el = $("status-msg");
  el.innerHTML = "";
  const p = document.createElement("p");
  p.textContent = msg;
  el.appendChild(p);
  if (retryable) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "status-retry-btn";
    btn.textContent = t(state.lang, "retry");
    btn.addEventListener("click", handleSubmit);
    el.appendChild(btn);
  }
  el.className = `status-msg ${type} visible`;
  el.setAttribute("role", "alert");
  announceSR(msg);
}

function clearStatus() {
  const el = $("status-msg");
  el.className = "status-msg";
  el.textContent = "";
  el.removeAttribute("role");
}

function updateSubmitBtn() {
  const hasInput = state.images.length > 0 || state.text.trim();
  $("submit-btn").disabled = !hasInput || state.loading;
}

function renderFilePreviews() {
  const list = $("file-preview-list");
  if (!list) return;
  list.innerHTML = "";
  if (!state.images.length) {
    list.classList.remove("visible");
    return;
  }
  list.classList.add("visible");
  const lang = state.lang;
  state.images.forEach((item, idx) => {
    const row = document.createElement("div");
    row.className = "file-preview-item";
    const thumbHtml = item.objectUrl
      ? `<img class="preview-thumb visible" src="${item.objectUrl}" alt="" aria-hidden="true" />`
      : "";
    row.innerHTML = `
      <span class="file-page-badge" aria-hidden="true">${idx + 1}</span>
      ${thumbHtml}
      <span class="preview-name">${esc(item.name)}</span>
      <div class="file-preview-actions">
        ${state.images.length > 1 ? `
          <button class="order-btn" type="button" data-move="-1" data-idx="${idx}"
            aria-label="${esc(t(lang, "moveLeft"))} (${idx + 1})" ${idx === 0 ? "disabled" : ""}>←</button>
          <button class="order-btn" type="button" data-move="1" data-idx="${idx}"
            aria-label="${esc(t(lang, "moveRight"))} (${idx + 1})" ${idx === state.images.length - 1 ? "disabled" : ""}>→</button>
        ` : ""}
        <button class="remove-btn" type="button" data-remove="${idx}"
          aria-label="${esc(t(lang, "removeFile"))} ${idx + 1}">${esc(t(lang, "removeFile"))}</button>
      </div>`;
    list.appendChild(row);
  });

  list.querySelectorAll("[data-move]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.idx);
      const dir = Number(btn.dataset.move);
      const target = idx + dir;
      if (target < 0 || target >= state.images.length) return;
      state.sampleId = null;
      const tmp = state.images[idx];
      state.images[idx] = state.images[target];
      state.images[target] = tmp;
      renderFilePreviews();
    });
  });

  list.querySelectorAll("[data-remove]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.remove);
      const removed = state.images.splice(idx, 1)[0];
      if (removed?.objectUrl) URL.revokeObjectURL(removed.objectUrl);
      state.sampleId = null;
      renderFilePreviews();
      updateSubmitBtn();
    });
  });
}

function clearFilePreview() {
  state.images.forEach((im) => { if (im.objectUrl) URL.revokeObjectURL(im.objectUrl); });
  state.images = [];
  renderFilePreviews();
}

function resetInput() {
  state.sampleId = null;
  state.text = "";
  state.inputMode = null;
  $("textarea-paste").value = "";
  $("textarea-paste").classList.remove("visible");
  $("file-input-camera").value = "";
  $("file-input-upload").value = "";
  clearFilePreview();
  clearStatus();
  updateSubmitBtn();
}

function withViewTransition(fn) {
  if (typeof document.startViewTransition === "function" && !prefersReducedMotion()) {
    return document.startViewTransition(fn);
  }
  fn();
  return null;
}

function setLoadingState(loading) {
  state.loading = loading;
  withViewTransition(() => {
    $("input-section").style.display = loading ? "none" : "";
    $("loading-panel").classList.toggle("visible", loading);
  });
  $("submit-btn").disabled = loading;
}

function applyLargeText(enabled, announce = false) {
  document.documentElement.classList.toggle("large-text", enabled);
  $("toggle-large-text")?.setAttribute("aria-pressed", String(enabled));
  try { sessionStorage.setItem(SS_LARGE_TEXT, enabled ? "1" : "0"); } catch {}
  if (announce) announceSR(t(state.lang, enabled ? "largeTextOn" : "largeTextOff"));
}

function applyHighContrast(enabled, announce = false) {
  document.documentElement.classList.toggle("high-contrast", enabled);
  $("toggle-high-contrast")?.setAttribute("aria-pressed", String(enabled));
  try { sessionStorage.setItem(SS_HIGH_CONTRAST, enabled ? "1" : "0"); } catch {}
  if (announce) announceSR(t(state.lang, enabled ? "highContrastOn" : "highContrastOff"));
}

function hideResult() {
  stopReadAloud();
  lastResultData = null;
  $("result-panel").classList.remove("visible");
  $("result-panel").innerHTML = "";
}

/* ── Result renderer ── */
function dueLabel(iso, lang) {
  const days = daysFromToday(iso);
  if (days === 0) return t(lang, "dueToday");
  if (days === 1) return t(lang, "dueInOne");
  if (days === -1) return t(lang, "overdueByOne");
  if (days > 1) return t(lang, "dueIn").replace("{n}", days);
  return t(lang, "overdueBy").replace("{n}", Math.abs(days));
}

function dueCssClass(iso) {
  const days = daysFromToday(iso);
  if (days < 0) return "overdue";
  if (days <= 3) return "urgent";
  if (days <= 7) return "soon";
  return "";
}

function renderUrgencyBanner(urgency, lang) {
  const level = urgency?.level ?? "green";
  const iconNames = { green: "shield-check", amber: "triangle-alert", red: "shield-alert" };
  const iconHtml = icon(iconNames[level] ?? "shield-check", { size: 24 });
  const labels = { green: t(lang, "urgencyGreen"), amber: t(lang, "urgencyAmber"), red: t(lang, "urgencyRed") };
  const label = labels[level] ?? labels.green;
  const reason = esc(urgency?.reason ?? "");
  return `
    <div class="urgency-banner urgency-${level} result-anim" role="status" aria-label="${esc(label)}">
      <span class="urgency-icon" aria-hidden="true">${iconHtml}</span>
      <div class="urgency-text">
        <strong class="urgency-label">${esc(label)}</strong>
        ${reason ? `<span class="urgency-reason"> — ${reason}</span>` : ""}
      </div>
    </div>`;
}

function renderTrustMeta(obj, lang) {
  if (!obj) return "";
  const quoteHtml = obj.source_quote
    ? `<span class="fact-quote">${esc(t(lang, "fromYourLetter"))} “${esc(obj.source_quote)}”</span>`
    : "";
  const needsCheck = obj.confidence === "medium" || obj.confidence === "low";
  const tagHtml = needsCheck
    ? `<span class="confidence-tag">${icon("triangle-alert", { size: 14 })}<span>${esc(t(lang, "doubleCheckTag"))}</span></span>`
    : "";
  return quoteHtml + tagHtml;
}

function renderDocMeta(data, lang) {
  const sender = data.sender?.name ? esc(data.sender.name) : null;
  const docTypesMap = t(lang, "docTypes");
  const rawType = data.doc_type;
  const docType = rawType
    ? esc((typeof docTypesMap === "object" && docTypesMap[rawType]) || rawType.replace(/_/g, " "))
    : null;
  if (!sender && !docType) return "";
  const parts = [];
  if (sender) parts.push(`<span class="meta-item"><span class="meta-key">${esc(t(lang, "senderLabel"))}:</span> ${sender}</span>`);
  if (docType) parts.push(`<span class="meta-item"><span class="meta-key">${esc(t(lang, "docTypeLabel"))}:</span> ${docType}</span>`);
  const senderTrust = sender ? renderTrustMeta(data.sender, lang) : "";
  return `<p class="result-doc-meta">${parts.join(" &nbsp;·&nbsp; ")}${senderTrust}</p>`;
}

function renderWhatTheyWant(items, lang) {
  if (!items?.length) return "";
  const lis = items.map((s) => `<li>${esc(s)}</li>`).join("");
  return `
    <section class="result-section" aria-labelledby="want-heading">
      <h3 id="want-heading" class="result-section-heading">${esc(t(lang, "whatTheyWant"))}</h3>
      <ul class="want-list">${lis}</ul>
    </section>`;
}

function renderKeyFacts(data, lang) {
  const tiles = [];
  const amount = data.amount;
  if (amount && (amount.value !== null || amount.label)) {
    const val = amount.value !== null ? `${amount.currency ?? ""} ${amount.value}`.trim() : "";
    const label = amount.label ? ` (${esc(amount.label)})` : "";
    tiles.push(`<div class="key-fact-tile">
      <span class="key-fact-label">${esc(t(lang, "amountLabel"))}</span>
      <span class="key-fact-value amount-value">${esc(val)}${label}</span>
      ${renderTrustMeta(amount, lang)}
    </div>`);
  }
  const dl = data.deadline;
  let ambig = "";
  if (dl) {
    const dateText = esc(dl.text ?? dl.iso ?? "—");
    tiles.push(`<div class="key-fact-tile">
      <span class="key-fact-label">${esc(t(lang, "deadlineLabel"))}</span>
      <span class="key-fact-value">${dateText}</span>
      ${renderTrustMeta(dl, lang)}
    </div>`);
    if (dl.iso) {
      const css = dueCssClass(dl.iso);
      tiles.push(`<div class="key-fact-tile">
        <span class="key-fact-label">${esc(t(lang, "dueToday").split(" ")[0] || "Status")}</span>
        <span class="key-fact-value"><span class="days-badge ${css}">${esc(dueLabel(dl.iso, lang))}</span></span>
      </div>`);
    }
    if (dl.ambiguous) {
      ambig = `<p class="ambiguous-note">${esc(t(lang, "ambiguousDate"))}</p>`;
    }
  }
  if (!tiles.length) return "";
  return `
    <section class="result-section result-key-facts result-anim" aria-labelledby="facts-heading">
      <h3 id="facts-heading" class="result-section-heading">${esc(t(lang, "keyFacts"))}</h3>
      <div class="key-facts-grid">${tiles.join("")}</div>
      ${ambig}
    </section>`;
}

function renderIfIgnored(text, lang) {
  if (!text) return "";
  return `
    <section class="result-section result-if-ignored" aria-labelledby="ignored-heading">
      <h3 id="ignored-heading" class="result-section-heading">${esc(t(lang, "ifIgnored"))}</h3>
      <p>${esc(text)}</p>
    </section>`;
}

function renderKeyTerms(terms, lang) {
  if (!terms?.length) return "";
  const rows = terms.map((kt) => `
    <div class="term-row">
      <dt class="term-word">${esc(kt.term)}</dt>
      <dd class="term-meaning">${esc(kt.meaning)}</dd>
    </div>`).join("");
  return `
    <section class="result-section" aria-labelledby="terms-heading">
      <h3 id="terms-heading" class="result-section-heading">${esc(t(lang, "wordsExplained"))}</h3>
      <dl class="terms-list">${rows}</dl>
    </section>`;
}

function renderExtractedPreview(preview, lang) {
  if (!preview) return "";
  return `
    <details class="extracted-details">
      <summary class="extracted-summary">${esc(t(lang, "whatWasRead"))}</summary>
      <pre class="extracted-text">${esc(preview)}</pre>
      <p class="retake-link">
        <a href="#main-form" id="retake-link">${esc(t(lang, "retakeLink"))}</a>
      </p>
    </details>`;
}

function renderBottomActions(lang) {
  return `
    <div class="result-actions">
      <button id="start-over-btn" class="action-btn action-btn-secondary" type="button">
        ${esc(t(lang, "startOver"))}
      </button>
      <button id="change-lang-btn" class="action-btn action-btn-primary" type="button">
        ${esc(t(lang, "changeLang"))}
      </button>
    </div>`;
}

/* ── Read aloud (Web Speech API + single pluggable speak hook) ── */
function findMatchingVoice(speechLang) {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const target = speechLang.toLowerCase();
  const base = target.split("-")[0];
  return (
    voices.find((v) => v.lang.toLowerCase() === target) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(base + "-") || v.lang.toLowerCase() === base) ||
    null
  );
}

/**
 * Single hook for speaking one text chunk in the given BCP-47 language.
 * Uses browser speechSynthesis when a matching voice exists; otherwise calls /api/tts.
 */
export async function speak(text, lang) {
  const voice = findMatchingVoice(lang);
  if (voice && typeof SpeechSynthesisUtterance !== "undefined") {
    const res = await new Promise((resolve) => {
      let settled = false;
      const done = (val) => {
        if (settled) return;
        settled = true;
        clearTimeout(guardTimer);
        if (activeUtterance === utt) activeUtterance = null;
        resolve(val);
      };
      const utt = new SpeechSynthesisUtterance(text);
      activeUtterance = utt;
      utt.lang = voice.lang || lang;
      utt.voice = voice;
      utt.onend = () => done({ spoken: true });
      utt.onerror = (e) => {
        const err = e?.error || "error";
        if (err === "canceled" || err === "interrupted") {
          done({ spoken: false, reason: "cancelled" });
        } else {
          done({ spoken: false, reason: "speech-error" });
        }
      };
      const guardMs = Math.max(5000, text.length * 140);
      const guardTimer = setTimeout(() => done({ spoken: true }), guardMs);
      try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        window.speechSynthesis.speak(utt);
      } catch {
        done({ spoken: false, reason: "speech-error" });
      }
    });
    if (res.spoken || res.reason === "cancelled") return res;
  }

  // Browser has no matching voice (or speechSynthesis errored): try Gemini TTS via /api/tts
  try {
    ttsAbortController = new AbortController();
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language: lang }),
      signal: ttsAbortController.signal,
    });
    if (!res.ok) {
      return { spoken: false, reason: "no-voice" };
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    currentAudioUrl = url;
    const audio = new Audio(url);
    currentAudio = audio;

    return await new Promise((resolve) => {
      const cleanup = () => {
        if (currentAudio === audio) currentAudio = null;
        if (currentAudioUrl === url) { URL.revokeObjectURL(url); currentAudioUrl = null; }
      };
      audio.onended = () => { cleanup(); resolve({ spoken: true }); };
      audio.onerror = () => { cleanup(); resolve({ spoken: false, reason: "no-voice" }); };
      audio.play().catch(() => { cleanup(); resolve({ spoken: false, reason: "no-voice" }); });
    });
  } catch (err) {
    if (err?.name === "AbortError") {
      return { spoken: false, reason: "cancelled" };
    }
    return { spoken: false, reason: "no-voice" };
  } finally {
    ttsAbortController = null;
  }
}
window.speak = speak;

function splitSentences(text) {
  return String(text ?? "")
    .split(/(?<=[.!?。！？।])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function buildReadAloudSentences(data, lang) {
  const out = [];
  // 1. Urgency
  const level = data.urgency?.level ?? "green";
  const urgencyLabels = { green: t(lang, "urgencyGreen"), amber: t(lang, "urgencyAmber"), red: t(lang, "urgencyRed") };
  const urgLine = [urgencyLabels[level] ?? urgencyLabels.green, data.urgency?.reason].filter(Boolean).join(". ");
  if (urgLine) out.push(urgLine);

  // 2. Summary
  if (data.summary_one_line) out.push(data.summary_one_line.trim());

  // 3. Explanation
  out.push(...splitSentences(data.plain_explanation));

  // 4. What they want
  if (data.what_they_want?.length) {
    out.push(`${t(lang, "whatTheyWant")}:`);
    data.what_they_want.forEach((item) => { if (item?.trim()) out.push(item.trim()); });
  }

  // 5. Amount / deadline / days-left
  const amount = data.amount;
  if (amount && (amount.value !== null || amount.label)) {
    const val = amount.value !== null ? `${amount.currency ?? ""} ${amount.value}`.trim() : "";
    const lbl = amount.label ? ` (${amount.label})` : "";
    out.push(`${t(lang, "amountLabel")}: ${val}${lbl}`.trim());
  }
  const dl = data.deadline;
  if (dl) {
    const dateText = dl.text ?? dl.iso ?? "";
    const daysText = dl.iso ? dueLabel(dl.iso, lang) : "";
    const dlLine = [dateText, daysText].filter(Boolean).join(". ");
    if (dlLine) out.push(`${t(lang, "deadlineLabel")}: ${dlLine}`);
  }
  return out;
}

function stopReadAloud() {
  speechRunId++;
  if (captionTimer) { clearTimeout(captionTimer); captionTimer = null; }
  if (ttsAbortController) { ttsAbortController.abort(); ttsAbortController = null; }
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.src = "";
    currentAudio = null;
  }
  if (currentAudioUrl) { URL.revokeObjectURL(currentAudioUrl); currentAudioUrl = null; }
  activeUtterance = null;
  if ("speechSynthesis" in window && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
    window.speechSynthesis.cancel();
  }
  ["read-aloud-btn", "read-aloud-b-btn"].forEach((id) => {
    const el = $(id);
    if (el) el.disabled = false;
  });
  ["stop-read-btn", "stop-read-b-btn"].forEach((id) => {
    const el = $(id);
    if (el) el.disabled = true;
  });
}

async function startReadAloudSentences(sentences, lang, ids) {
  stopReadAloud();
  const runId = ++speechRunId;
  if (!sentences.length) return;

  const readBtn = $(ids.readBtn);
  const stopBtn = $(ids.stopBtn);
  const captionsBox = $(ids.captionsBox);
  const captionsText = $(ids.captionsText);
  const voiceNotice = $(ids.voiceNotice);

  if (readBtn) readBtn.disabled = true;
  if (stopBtn) stopBtn.disabled = false;
  captionsBox?.classList.add("visible");
  voiceNotice?.classList.remove("visible");

  const speechLang = SPEECH_LANG[lang] ?? "en";

  let captionsOnly = false;
  for (const sentence of sentences) {
    if (runId !== speechRunId) return;
    if (captionsText) captionsText.textContent = sentence;

    if (!captionsOnly) {
      const res = await speak(sentence, speechLang);
      if (runId !== speechRunId) return;
      if (!res.spoken && res.reason !== "cancelled") {
        captionsOnly = true;
        if (voiceNotice) {
          voiceNotice.textContent = t(lang, "noVoiceMsg");
          voiceNotice.classList.add("visible");
        }
      }
    }
    if (captionsOnly) {
      const delayMs = Math.min(6000, Math.max(2500, sentence.length * 60));
      await new Promise((r) => { captionTimer = setTimeout(r, delayMs); });
      if (runId !== speechRunId) return;
    }
  }

  if (runId === speechRunId) {
    if (readBtn) readBtn.disabled = false;
    if (stopBtn) stopBtn.disabled = true;
    announceSR(t(lang, "readingDone"));
  }
}

function renderReadAloudBar(lang, prefix = "") {
  const readId = prefix ? `read-aloud-${prefix}-btn` : "read-aloud-btn";
  const stopId = prefix ? `stop-read-${prefix}-btn` : "stop-read-btn";
  const noticeId = prefix ? `voice-notice-${prefix}` : "voice-notice";
  const capBoxId = prefix ? `captions-box-${prefix}` : "captions-box";
  const capTextId = prefix ? `captions-text-${prefix}` : "captions-text";
  return `
    <div class="read-aloud-bar">
      <div class="read-aloud-controls">
        <button id="${readId}" class="read-btn" type="button">
          <span aria-hidden="true">🔊</span>
          <span>${esc(t(lang, "readAloud"))}</span>
        </button>
        <button id="${stopId}" class="read-btn read-btn-stop" type="button" disabled>
          <span aria-hidden="true">⏹</span>
          <span>${esc(t(lang, "stopReading"))}</span>
        </button>
      </div>
      <div id="${noticeId}" class="voice-notice" role="status" aria-live="polite"></div>
      <div id="${capBoxId}" class="captions-box" aria-live="polite" aria-atomic="true">
        <div class="captions-label">${esc(t(lang, "captionsLabel"))}</div>
        <p id="${capTextId}" class="captions-text"></p>
      </div>
    </div>`;
}

/* ── Section B: Is it safe? What to do ── */
const VERDICT_META = {
  looks_consistent: { iconName: "shield-check", key: "verdictLooksConsistent" },
  verify_first: { iconName: "triangle-alert", key: "verdictVerifyFirst" },
  high_risk: { iconName: "shield-alert", key: "verdictHighRisk" },
};

function renderSectionB(data, lang) {
  const auth = data.authenticity ?? {};
  const verdict = VERDICT_META[auth.verdict] ? auth.verdict : "verify_first";
  const vMeta = VERDICT_META[verdict];
  const verdictText = t(lang, vMeta.key);

  const redFlagsHtml = auth.red_flags?.length
    ? `<section class="result-section" aria-labelledby="red-flags-heading">
        <h3 id="red-flags-heading" class="result-section-heading">${esc(t(lang, "redFlagsHeading"))}</h3>
        <div class="red-flags-list">
          ${auth.red_flags.map((rf) => `
            <article class="red-flag-card">
              <p class="red-flag-title">${esc(rf.flag)}</p>
              <p class="red-flag-why">${esc(rf.why)}</p>
              ${rf.quote ? `<blockquote class="red-flag-quote">“${esc(rf.quote)}”</blockquote>` : ""}
            </article>`).join("")}
        </div>
      </section>`
    : "";

  const reassuringHtml = auth.reassuring_signs?.length
    ? `<section class="result-section" aria-labelledby="reassuring-heading">
        <h3 id="reassuring-heading" class="result-section-heading">${esc(t(lang, "reassuringHeading"))}</h3>
        <ul class="reassuring-list">
          ${auth.reassuring_signs.map((s) => `<li>${esc(s)}</li>`).join("")}
        </ul>
      </section>`
    : "";

  const hasSenderInfo = Boolean(data.sender?.name || data.sender?.claimed_contact);
  const howToVerifyHtml = `
    <section class="result-section" aria-labelledby="verify-heading">
      <h3 id="verify-heading" class="result-section-heading">${esc(t(lang, "howToCheckHeading"))}</h3>
      ${auth.how_to_verify ? `<p class="verify-text">${esc(auth.how_to_verify)}</p>` : ""}
      <p class="verify-reminder">${esc(t(lang, "verifyReminder"))}</p>
      ${hasSenderInfo ? `
        <div class="verify-online-wrap">
          <button id="verify-sender-btn" class="verify-online-btn" type="button">
            <span aria-hidden="true">${icon("scan", { size: 18 })}</span>
            <span>${esc(t(lang, "checkSenderOnline"))}</span>
          </button>
          <div id="verify-sender-result" class="verify-online-card" role="status" aria-live="polite"></div>
        </div>` : ""}
    </section>`;

  const stepsHtml = data.action_plan?.length
    ? `<section class="result-section" aria-labelledby="action-plan-heading">
        <h3 id="action-plan-heading" class="result-section-heading">${esc(t(lang, "actionPlanHeading"))}</h3>
        <ol class="action-plan-list">
          ${data.action_plan.map((item, i) => `
            <li class="action-plan-item">
              <label class="action-step-label">
                <input class="action-step-check" type="checkbox" />
                <span class="action-step-num">${i + 1}.</span>
                <span class="action-step-body">
                  <span class="action-step-title">${esc(item.step)}</span>
                  ${item.detail ? `<span class="action-step-detail">${esc(item.detail)}</span>` : ""}
                </span>
              </label>
            </li>`).join("")}
        </ol>
        ${data.deadline?.iso ? `
          <div class="calendar-wrap">
            <button id="add-calendar-btn" class="calendar-btn" type="button">
              <span aria-hidden="true">${icon("calendar-plus", { size: 20 })}</span>
              <span>${esc(t(lang, "addCalendar"))}</span>
            </button>
            <p id="calendar-status" class="family-share-status" role="status" aria-live="polite"></p>
          </div>` : ""}
        <div class="family-share-wrap">
          <button id="send-family-btn" class="family-share-btn" type="button">
            <span aria-hidden="true">💬</span>
            <span>${esc(t(lang, "sendToFamily"))}</span>
          </button>
          <p id="family-share-status" class="family-share-status" role="status" aria-live="polite"></p>
        </div>
      </section>`
    : "";

  return `
    <section class="section-b" aria-labelledby="section-b-heading">
      <div class="section-b-header">
        <h2 id="section-b-heading" class="section-b-heading">${esc(t(lang, "sectionBHeading"))}</h2>
      </div>
      <div class="verdict-banner verdict-${verdict}" role="status">
        <span class="verdict-icon" aria-hidden="true">${icon(vMeta.iconName, { size: 24 })}</span>
        <span>${esc(verdictText)}</span>
      </div>
      ${renderReadAloudBar(lang, "b")}
      ${redFlagsHtml}
      ${reassuringHtml}
      ${howToVerifyHtml}
      ${stepsHtml}
    </section>`;
}

function buildSectionBSentences(data, lang) {
  const out = [];
  const auth = data.authenticity ?? {};
  const vMeta = VERDICT_META[auth.verdict] ?? VERDICT_META.verify_first;
  out.push(t(lang, vMeta.key));

  if (auth.red_flags?.length) {
    out.push(`${t(lang, "redFlagsHeading")}:`);
    auth.red_flags.forEach((rf) => {
      out.push([rf.flag, rf.why, rf.quote ? `"${rf.quote}"` : ""].filter(Boolean).join(". "));
    });
  }
  if (auth.reassuring_signs?.length) {
    out.push(`${t(lang, "reassuringHeading")}:`);
    auth.reassuring_signs.forEach((s) => out.push(s));
  }
  out.push(`${t(lang, "howToCheckHeading")}:`);
  if (auth.how_to_verify) out.push(auth.how_to_verify);
  out.push(t(lang, "verifyReminder"));

  if (data.action_plan?.length) {
    out.push(`${t(lang, "actionPlanHeading")}:`);
    data.action_plan.forEach((item, i) => {
      out.push(`${i + 1}. ${[item.step, item.detail].filter(Boolean).join(". ")}`);
    });
  }
  return out;
}

function downloadDeadlineIcs(data, lang) {
  if (!data?.deadline?.iso) return;
  const icsText = buildIcsContent({
    summary: data.summary_one_line,
    deadlineIso: data.deadline.iso,
    whatTheyWant: data.what_they_want ?? [],
    verifyReminder: t(lang, "verifyReminder"),
    ambiguous: Boolean(data.deadline.ambiguous),
    ambiguousNote: t(lang, "ambiguousCalendarNote"),
  });
  const blob = new Blob([icsText], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "faham-reminder.ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  const calStatus = $("calendar-status");
  if (calStatus) {
    calStatus.textContent = t(lang, "calendarAdded");
    calStatus.classList.add("visible");
    if (window.gsap && !prefersReducedMotion()) {
      window.gsap.fromTo(calStatus, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.25, clearProps: "transform,opacity" });
    }
  }
  announceSR(t(lang, "calendarAdded"));
}

function stripContactDetails(str) {
  return String(str ?? "")
    .replace(/https?:\/\/\S+/gi, "[link removed]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email removed]")
    .replace(/(?:\+?\d[\d\s\-()]{6,}\d)/g, "[number removed]");
}

function buildFamilyShareText(data, lang) {
  const lines = [];
  if (data.summary_one_line) {
    lines.push(stripContactDetails(data.summary_one_line.trim()));
  }
  const level = data.urgency?.level ?? "green";
  const urgencyLabels = { green: t(lang, "urgencyGreen"), amber: t(lang, "urgencyAmber"), red: t(lang, "urgencyRed") };
  const urgWord = urgencyLabels[level] ?? urgencyLabels.green;
  const urgReason = data.urgency?.reason ? ` — ${stripContactDetails(data.urgency.reason)}` : "";
  lines.push(`${urgWord}${urgReason}`);

  if (data.deadline && (data.deadline.text || data.deadline.iso)) {
    const dlText = data.deadline.text ?? data.deadline.iso;
    const days = data.deadline.iso ? ` (${dueLabel(data.deadline.iso, lang)})` : "";
    lines.push(`${t(lang, "deadlineLabel")}: ${dlText}${days}`);
  }

  const topSteps = (data.action_plan ?? []).slice(0, 2);
  if (topSteps.length) {
    lines.push(`${t(lang, "actionPlanHeading")}:`);
    topSteps.forEach((item, i) => {
      lines.push(`${i + 1}. ${stripContactDetails(item.step)}`);
    });
  }

  lines.push(t(lang, "explainedByFaham"));
  return lines.join("\n");
}

async function shareWithFamily(data, lang) {
  const text = buildFamilyShareText(data, lang);
  const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
  const win = window.open(waUrl, "_blank", "noopener,noreferrer");
  if (win) return;

  // Fallback to copy-to-clipboard + direct link if popup blocked
  const statusEl = $("family-share-status");
  try {
    await navigator.clipboard.writeText(text);
    if (statusEl) {
      statusEl.innerHTML = `${esc(t(lang, "familyCopied"))} <a href="${esc(waUrl)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`;
      statusEl.classList.add("visible");
    }
    announceSR(t(lang, "familyCopied"));
  } catch {
    if (statusEl) {
      statusEl.innerHTML = `<a href="${esc(waUrl)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`;
      statusEl.classList.add("visible");
    }
  }
}

function renderUnreadable(data, lang) {
  const note = esc(data.notes_for_user ?? "");
  return `
    <div class="result-unreadable" role="alert" tabindex="-1">
      <div class="urgency-banner urgency-green">
        <span class="urgency-icon" aria-hidden="true">📄</span>
        <strong class="urgency-label">${esc(t(lang, "unreadableHeading"))}</strong>
      </div>
      ${note ? `<p class="result-note">${note}</p>` : ""}
      <p class="retake-tips">${esc(t(lang, "retakeTips"))}</p>
      ${renderBottomActions(lang)}
    </div>`;
}

function showResult(data, { isSavedSample = false } = {}) {
  const lang = state.lang;
  lastResultData = data;
  const panel = $("result-panel");
  panel.innerHTML = "";
  panel.classList.add("visible");

  const sampleBadge = isSavedSample
    ? `<div class="saved-sample-badge">${esc(t(lang, "savedSampleBadge"))}</div>`
    : "";

  if (!data.is_readable_document) {
    panel.innerHTML = sampleBadge + renderUnreadable(data, lang);
    bindResultActions();
    scrollToEl(panel);
    announceSR(t(lang, "unreadableHeading"));
    setTimeout(() => panel.querySelector("[role='alert']")?.focus(), prefersReducedMotion() ? 0 : 350);
    return;
  }

  // Build HTML for readable document
  const explanationParas = (data.plain_explanation ?? "")
    .split(/\n+/)
    .filter(Boolean)
    .map((p) => `<p>${esc(p)}</p>`)
    .join("");

  const runAnimationsAndFocus = () => {
    if (window.gsap && !prefersReducedMotion()) {
      window.gsap.from(".result-anim, .section-b, .ask-box", {
        opacity: 0,
        y: 14,
        duration: 0.35,
        stagger: 0.06,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }
    scrollToEl(panel);
    announceSR(t(lang, "analysisDone"));
    setTimeout(() => {
      const h = $("result-main-heading");
      if (h) h.focus();
    }, prefersReducedMotion() ? 0 : 350);
  };

  const vt = withViewTransition(() => {
    panel.innerHTML = `
      ${sampleBadge}
      ${renderUrgencyBanner(data.urgency, lang)}

      <div class="result-summary-block result-anim">
        <h2 id="result-main-heading" class="result-main-heading" tabindex="-1">${esc(data.summary_one_line ?? "")}</h2>
        ${renderDocMeta(data, lang)}
      </div>

      ${renderReadAloudBar(lang)}

      <div class="result-explanation result-anim">${explanationParas}</div>

      ${renderWhatTheyWant(data.what_they_want, lang)}
      ${renderKeyFacts(data, lang)}
      ${renderIfIgnored(data.consequence_if_ignored, lang)}
      ${renderKeyTerms(data.key_terms, lang)}
      ${renderExtractedPreview(data.extracted_text_preview, lang)}
      ${renderSectionB(data, lang)}
      ${renderAskBox(lang)}
      ${renderBottomActions(lang)}
    `;
    bindResultActions();
  });

  if (vt?.updateCallbackDone) {
    vt.updateCallbackDone.then(runAnimationsAndFocus).catch(runAnimationsAndFocus);
  } else {
    runAnimationsAndFocus();
  }
}

function renderAskBox(lang) {
  return `
    <section class="ask-box" aria-labelledby="ask-heading">
      <h2 id="ask-heading" class="ask-heading">${esc(t(lang, "askTitle"))}</h2>
      <form id="ask-form" class="ask-form">
        <input id="ask-input" class="ask-input" type="text" maxlength="400"
          aria-labelledby="ask-heading" placeholder="${esc(t(lang, "askPlaceholder"))}" />
        <button id="ask-submit-btn" class="ask-btn" type="submit">${esc(t(lang, "askBtn"))}</button>
      </form>
      <div id="ask-answer" class="ask-answer" aria-live="polite" role="status"></div>
    </section>`;
}

async function checkSenderOnline(data, lang) {
  const btn = $("verify-sender-btn");
  const box = $("verify-sender-result");
  if (!btn || !box || btn.disabled) return;

  btn.disabled = true;
  box.className = "verify-online-card visible";
  box.textContent = t(lang, "checkingSender");

  try {
    const res = await fetch("/api/verify-sender", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sender_name: data.sender?.name || "",
        claimed_contact: data.sender?.claimed_contact || "",
        doc_type: data.doc_type || "other",
        language: lang,
      }),
    });
    let json = null;
    try { json = await res.json(); } catch {}

    if (!res.ok) {
      box.className = "verify-online-card error visible";
      box.textContent = res.status === 429
        ? t(lang, "busy429")
        : (json?.error?.message || t(lang, "server5xx"));
      return;
    }

    const sourcesHtml = json?.sources?.length
      ? `<p class="verify-sources-title">${esc(t(lang, "senderSources"))}</p>
         <ul class="verify-sources-list">
           ${json.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a></li>`).join("")}
         </ul>`
      : `<p class="verify-sources-title">${esc(t(lang, "noSourcesFound"))}</p>`;

    box.className = "verify-online-card visible";
    box.innerHTML = `<p>${esc(json?.summary || "")}</p>${sourcesHtml}`;
    announceSR(json?.summary || "");
  } catch {
    box.className = "verify-online-card error visible";
    box.textContent = t(lang, "networkError");
  } finally {
    btn.disabled = false;
  }
}

async function handleAskSubmit(e) {
  e.preventDefault();
  if (!lastResultData) return;
  const lang = state.lang;
  const input = $("ask-input");
  const btn = $("ask-submit-btn");
  const ansEl = $("ask-answer");
  const question = (input?.value || "").trim();

  if (!question) {
    ansEl.textContent = t(lang, "askEmpty");
    ansEl.className = "ask-answer error visible";
    return;
  }
  if (btn.disabled) return;

  btn.disabled = true;
  ansEl.textContent = t(lang, "askLoading");
  ansEl.className = "ask-answer visible";

  try {
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question,
        result: lastResultData,
        language: lang,
        level: state.level,
      }),
    });
    let json = null;
    try { json = await res.json(); } catch {}
    if (!res.ok) {
      const msg = res.status === 429
        ? t(lang, "busy429")
        : res.status >= 500
          ? t(lang, "server5xx")
          : (json?.error?.message || t(lang, "errorPrefix"));
      ansEl.textContent = msg;
      ansEl.className = "ask-answer error visible";
    } else if (json?.answer) {
      ansEl.textContent = json.answer;
      ansEl.className = "ask-answer visible";
      announceSR(json.answer);
    } else {
      ansEl.textContent = t(lang, "server5xx");
      ansEl.className = "ask-answer error visible";
    }
  } catch {
    ansEl.textContent = t(lang, "networkError");
    ansEl.className = "ask-answer error visible";
  } finally {
    btn.disabled = false;
  }
}

function bindResultActions() {
  $("read-aloud-btn")?.addEventListener("click", () => {
    if (lastResultData) {
      startReadAloudSentences(buildReadAloudSentences(lastResultData, state.lang), state.lang, {
        readBtn: "read-aloud-btn",
        stopBtn: "stop-read-btn",
        captionsBox: "captions-box",
        captionsText: "captions-text",
        voiceNotice: "voice-notice",
      });
    }
  });

  $("stop-read-btn")?.addEventListener("click", stopReadAloud);

  $("read-aloud-b-btn")?.addEventListener("click", () => {
    if (lastResultData) {
      startReadAloudSentences(buildSectionBSentences(lastResultData, state.lang), state.lang, {
        readBtn: "read-aloud-b-btn",
        stopBtn: "stop-read-b-btn",
        captionsBox: "captions-box-b",
        captionsText: "captions-text-b",
        voiceNotice: "voice-notice-b",
      });
    }
  });

  $("stop-read-b-btn")?.addEventListener("click", stopReadAloud);

  $("add-calendar-btn")?.addEventListener("click", () => {
    if (lastResultData) downloadDeadlineIcs(lastResultData, state.lang);
  });

  $("send-family-btn")?.addEventListener("click", () => {
    if (lastResultData) shareWithFamily(lastResultData, state.lang);
  });

  $("verify-sender-btn")?.addEventListener("click", () => {
    if (lastResultData) checkSenderOnline(lastResultData, state.lang);
  });

  $("ask-form")?.addEventListener("submit", handleAskSubmit);

  document.querySelectorAll(".action-step-check").forEach((cb) => {
    cb.addEventListener("change", () => {
      if (cb.checked && window.gsap && !prefersReducedMotion()) {
        window.gsap.fromTo(cb, { scale: 0.78 }, { scale: 1, duration: 0.28, ease: "back.out(2.2)", clearProps: "transform" });
      }
    });
  });

  document.querySelector(".extracted-details")?.addEventListener("toggle", (e) => {
    if (e.target.open && window.gsap && !prefersReducedMotion()) {
      const pre = e.target.querySelector(".extracted-text");
      if (pre) window.gsap.fromTo(pre, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.25, clearProps: "transform,opacity" });
    }
  });

  $("start-over-btn")?.addEventListener("click", () => {
    hideResult();
    resetInput();
    scrollToEl($("input-section"));
    setTimeout(() => $("btn-camera")?.focus(), prefersReducedMotion() ? 0 : 350);
  });

  $("change-lang-btn")?.addEventListener("click", () => {
    hideResult();
    const langRow = document.querySelector(".lang-row");
    scrollToEl(langRow);
    setTimeout(() => document.querySelector(".lang-btn")?.focus(), prefersReducedMotion() ? 0 : 350);
  });

  // Retake link scrolls back to form
  $("retake-link")?.addEventListener("click", (e) => {
    e.preventDefault();
    hideResult();
    resetInput();
    scrollToEl($("input-section"));
    setTimeout(() => $("btn-camera")?.focus(), prefersReducedMotion() ? 0 : 350);
  });
}

/* ── File handling (up to 3 images, total JSON <= ~3.5 MB) ── */
function estimatePayloadBytes(imgs) {
  const payload = {
    images: imgs.map((im) => ({ image_base64: im.base64, mime_type: im.mimeType })),
    text: state.text.trim(),
    language: state.lang,
    level: state.level,
    today: todayISO(),
  };
  return JSON.stringify(payload).length;
}

async function ensurePayloadFits(imgs) {
  if (estimatePayloadBytes(imgs) <= MAX_JSON_BYTES) return true;
  for (const q of [0.65, 0.5, 0.38]) {
    for (const im of imgs) {
      if (im.mimeType !== "application/pdf" && im.file) {
        im.base64 = await downscaleImage(im.file, q);
      }
    }
    if (estimatePayloadBytes(imgs) <= MAX_JSON_BYTES) return true;
  }
  return false;
}

async function handleFiles(fileList) {
  clearStatus();
  const files = Array.from(fileList || []);
  for (const file of files) {
    if (state.images.length >= MAX_IMAGES) {
      showStatus(t(state.lang, "maxImagesMsg"));
      break;
    }
    const isImage = file.type.startsWith("image/");
    const isPdf = file.type === "application/pdf";
    if (!isImage && !isPdf) {
      showStatus(t(state.lang, "unsupportedType"));
      continue;
    }
    if (isPdf) {
      if (file.size > MAX_PDF_BYTES) { showStatus(t(state.lang, "pdfTooLarge")); continue; }
      try {
        const b64 = await readFileAsBase64(file);
        const candidate = [...state.images, { name: file.name, file, base64: b64, mimeType: "application/pdf", objectUrl: null }];
        if (!(await ensurePayloadFits(candidate))) { showStatus(t(state.lang, "fileTooLarge")); continue; }
        state.images = candidate;
      } catch { showStatus(t(state.lang, "fileTooLarge")); }
      continue;
    }
    try {
      const b64 = await downscaleImage(file, JPEG_Q);
      const objUrl = URL.createObjectURL(file);
      const candidate = [...state.images, { name: file.name, file, base64: b64, mimeType: "image/jpeg", objectUrl: objUrl }];
      if (!(await ensurePayloadFits(candidate))) {
        URL.revokeObjectURL(objUrl);
        showStatus(t(state.lang, "fileTooLarge"));
        continue;
      }
      state.images = candidate;
    } catch { showStatus(t(state.lang, "fileTooLarge")); }
  }
  renderFilePreviews();
  updateSubmitBtn();
}

/* ── Submit ── */
async function handleSubmit() {
  if (state.loading) return;
  clearStatus();
  hideResult();

  const text = state.text.trim();
  if (!state.images.length && !text) {
    showStatus(t(state.lang, "noInput")); return;
  }

  // Try pre-saved result for built-in samples first
  if (state.sampleId && state.images.length === 1) {
    try {
      const savedUrl = `/samples/results/${state.sampleId}-${state.lang}-${state.level}.json`;
      const savedRes = await fetch(savedUrl);
      if (savedRes.ok) {
        const savedJson = await savedRes.json();
        showResult(savedJson, { isSavedSample: true });
        return;
      }
    } catch {}
  }

  const ctrl = new AbortController();
  state.abortController = ctrl;
  setLoadingState(true);
  $("loading-text").textContent = t(state.lang, "reading");
  announceSR(t(state.lang, "reading"));

  const slowTimer = setTimeout(() => {
    if (state.loading) {
      $("loading-text").textContent = t(state.lang, "stillReading");
      announceSR(t(state.lang, "stillReading"));
    }
  }, 8_000);
  const timer = setTimeout(() => ctrl.abort("timeout"), 25_000);

  try {
    const body = { language: state.lang, level: state.level, today: todayISO() };
    if (state.images.length) {
      body.images = state.images.map((im) => ({ image_base64: im.base64, mime_type: im.mimeType }));
    }
    if (text) body.text = text;

    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });

    clearTimeout(timer);
    clearTimeout(slowTimer);

    let json = null;
    try { json = await res.json(); } catch {}

    if (!res.ok) {
      if (res.status === 429) {
        showStatus(t(state.lang, "busy429"), "error", { retryable: true });
      } else if (res.status >= 500) {
        showStatus(t(state.lang, "server5xx"), "error", { retryable: true });
      } else {
        showStatus(json?.error?.message ?? t(state.lang, "errorPrefix"), "error", { retryable: false });
      }
    } else if (json) {
      showResult(json);
    } else {
      showStatus(t(state.lang, "server5xx"), "error", { retryable: true });
    }
  } catch (err) {
    clearTimeout(timer);
    clearTimeout(slowTimer);
    if (err?.name === "AbortError" && ctrl.signal.reason !== "timeout") {
      // User clicked Cancel
    } else if (err === "timeout" || ctrl.signal.reason === "timeout") {
      showStatus(t(state.lang, "timeoutMsg"), "error", { retryable: true });
    } else {
      showStatus(t(state.lang, "networkError"), "error", { retryable: true });
    }
  } finally {
    clearTimeout(timer);
    clearTimeout(slowTimer);
    state.abortController = null;
    setLoadingState(false);
    updateSubmitBtn();
  }
}

/* ── Sample loading (loads PNG sample just like a user upload) ── */
async function loadSample(sampleId) {
  if (state.loading) return;
  clearStatus();
  hideResult();
  resetInput();
  try {
    const res = await fetch(`/samples/${sampleId}.png`);
    if (!res.ok) throw new Error("Sample not found");
    const blob = await res.blob();
    const file = new File([blob], `${sampleId}.png`, { type: "image/png" });
    await handleFiles([file]);
    state.sampleId = sampleId;
  } catch {
    showStatus(t(state.lang, "networkError"), "error", { retryable: false });
  }
}

/* ── Wire up events ── */
function init() {
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => { state.lang = btn.dataset.lang; applyLang(state.lang); });
  });

  document.querySelectorAll(".level-btn").forEach((btn) => {
    btn.addEventListener("click", () => setLevel(btn.dataset.level));
  });

  $("btn-camera").addEventListener("click", () => { state.sampleId = null; state.inputMode = "photo"; $("file-input-camera").click(); });
  $("file-input-camera").addEventListener("change", (e) => { if (e.target.files?.length) handleFiles(e.target.files); e.target.value = ""; });

  $("btn-upload").addEventListener("click", () => { state.sampleId = null; state.inputMode = "upload"; $("file-input-upload").click(); });
  $("file-input-upload").addEventListener("change", (e) => { if (e.target.files?.length) handleFiles(e.target.files); e.target.value = ""; });

  $("btn-paste").addEventListener("click", () => {
    resetInput(); state.inputMode = "paste";
    const ta = $("textarea-paste");
    ta.classList.add("visible");
    ta.focus();
  });

  $("textarea-paste").addEventListener("input", (e) => { state.sampleId = null; state.text = e.target.value; updateSubmitBtn(); });
  $("submit-btn").addEventListener("click", handleSubmit);
  $("cancel-btn").addEventListener("click", () => { if (state.abortController) state.abortController.abort(); });

  $("sample-btn-1").addEventListener("click", () => loadSample("utility-bill"));
  $("sample-btn-2").addEventListener("click", () => loadSample("fine-notice"));
  $("sample-btn-3").addEventListener("click", () => loadSample("scam-message"));

  $("about-toggle-btn")?.addEventListener("click", () => {
    const panel = $("about-panel");
    const btn = $("about-toggle-btn");
    const opening = panel.hidden;
    panel.hidden = !opening;
    btn.setAttribute("aria-expanded", String(opening));
    if (opening) {
      scrollToEl(panel);
      panel.focus();
    }
  });
  $("about-close-btn")?.addEventListener("click", () => {
    const panel = $("about-panel");
    panel.hidden = true;
    const btn = $("about-toggle-btn");
    btn.setAttribute("aria-expanded", "false");
    btn.focus();
  });
  $("about-panel")?.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      $("about-close-btn")?.click();
    }
  });
  $("replay-intro-btn")?.addEventListener("click", () => {
    $("about-close-btn")?.click();
    playIntro({ force: true });
  });

  $("toggle-large-text")?.addEventListener("click", () => {
    const next = !document.documentElement.classList.contains("large-text");
    applyLargeText(next, true);
  });
  $("toggle-high-contrast")?.addEventListener("click", () => {
    const next = !document.documentElement.classList.contains("high-contrast");
    applyHighContrast(next, true);
  });

  try {
    applyLargeText(sessionStorage.getItem(SS_LARGE_TEXT) === "1", false);
    applyHighContrast(sessionStorage.getItem(SS_HIGH_CONTRAST) === "1", false);
  } catch {}

  document.querySelectorAll("[data-icon]").forEach((el) => {
    el.innerHTML = icon(el.getAttribute("data-icon"), { size: 22 });
  });

  if ("speechSynthesis" in window) {
    window.speechSynthesis.getVoices();
  }

  applyLang(state.lang);
  setLevel(state.level);
  updateSubmitBtn();
  playIntro();
}

init();
