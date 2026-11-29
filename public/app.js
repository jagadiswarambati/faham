/* app.js — Faham frontend logic (plain JS, ES module) */
import { LANGS, t } from "./i18n.js";

/* ── State ── */
const state = {
  lang: "en",
  level: "simple",
  inputMode: null,
  file: null,
  imageBase64: null,
  mimeType: null,
  text: "",
  loading: false,
  abortController: null,
};

/* ── Helpers ── */
const $ = (id) => document.getElementById(id);
const MAX_SIDE = 1600;
const JPEG_Q = 0.85;
const MAX_BODY_BYTES = 4_300_000;
const MAX_PDF_BYTES = 3 * 1024 * 1024;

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

/* Downscale an image File to max 1600px JPEG and return base64 (no data: prefix) */
function downscaleImage(file) {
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
        JPEG_Q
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

function showStatus(msg, type = "error") {
  const el = $("status-msg");
  el.textContent = msg;
  el.className = `status-msg ${type} visible`;
  el.setAttribute("role", "alert");
}

function clearStatus() {
  const el = $("status-msg");
  el.className = "status-msg";
  el.textContent = "";
  el.removeAttribute("role");
}

function updateSubmitBtn() {
  const hasInput = state.imageBase64 || state.text.trim();
  $("submit-btn").disabled = !hasInput || state.loading;
}

function showFilePreview(name, objectUrl) {
  const preview = $("file-preview");
  const thumb = $("preview-thumb");
  $("preview-name").textContent = name;
  if (objectUrl) { thumb.src = objectUrl; thumb.classList.add("visible"); }
  else { thumb.src = ""; thumb.classList.remove("visible"); }
  preview.classList.add("visible");
}

function clearFilePreview() {
  $("file-preview").classList.remove("visible");
  const thumb = $("preview-thumb");
  if (thumb.src) URL.revokeObjectURL(thumb.src);
  thumb.src = "";
  thumb.classList.remove("visible");
}

function resetInput() {
  state.file = null;
  state.imageBase64 = null;
  state.mimeType = null;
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

function setLoadingState(loading) {
  state.loading = loading;
  $("input-section").style.display = loading ? "none" : "";
  $("loading-panel").classList.toggle("visible", loading);
  $("submit-btn").disabled = loading;
}

function hideResult() {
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
  const icons = t(lang, "urgencyIcon");
  const icon = icons[level] ?? "🟢";
  const labels = { green: t(lang, "urgencyGreen"), amber: t(lang, "urgencyAmber"), red: t(lang, "urgencyRed") };
  const label = labels[level] ?? labels.green;
  const reason = esc(urgency?.reason ?? "");
  return `
    <div class="urgency-banner urgency-${level}" role="status" aria-label="${esc(label)}">
      <span class="urgency-icon" aria-hidden="true">${icon}</span>
      <div class="urgency-text">
        <strong class="urgency-label">${esc(label)}</strong>
        ${reason ? `<span class="urgency-reason"> — ${reason}</span>` : ""}
      </div>
    </div>`;
}

function renderDocMeta(data, lang) {
  const sender = data.sender?.name ? esc(data.sender.name) : null;
  const docType = data.doc_type ? esc(data.doc_type.replace(/_/g, " ")) : null;
  if (!sender && !docType) return "";
  const parts = [];
  if (sender) parts.push(`<span class="meta-item"><span class="meta-key">${esc(t(lang, "senderLabel"))}:</span> ${sender}</span>`);
  if (docType) parts.push(`<span class="meta-item"><span class="meta-key">${esc(t(lang, "docTypeLabel"))}:</span> ${docType}</span>`);
  return `<p class="result-doc-meta">${parts.join(" &nbsp;·&nbsp; ")}</p>`;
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
  const rows = [];
  const amount = data.amount;
  if (amount && (amount.value !== null || amount.label)) {
    const val = amount.value !== null ? `${amount.currency ?? ""} ${amount.value}`.trim() : "";
    const label = amount.label ? ` (${esc(amount.label)})` : "";
    rows.push(`<div class="key-fact-row">
      <span class="key-fact-label">${esc(t(lang, "amountLabel"))}</span>
      <span class="key-fact-value amount-value">${esc(val)}${label}</span>
    </div>`);
  }
  const dl = data.deadline;
  if (dl) {
    const dateText = esc(dl.text ?? dl.iso ?? "");
    let daysHtml = "";
    if (dl.iso) {
      const css = dueCssClass(dl.iso);
      daysHtml = `<span class="days-badge ${css}">${esc(dueLabel(dl.iso, lang))}</span>`;
    }
    const ambig = dl.ambiguous
      ? `<p class="ambiguous-note">${esc(t(lang, "ambiguousDate"))}</p>` : "";
    rows.push(`<div class="key-fact-row">
      <span class="key-fact-label">${esc(t(lang, "deadlineLabel"))}</span>
      <span class="key-fact-value">${dateText} ${daysHtml}</span>
      ${ambig}
    </div>`);
  }
  if (!rows.length) return "";
  return `
    <section class="result-section result-key-facts" aria-labelledby="facts-heading">
      <h3 id="facts-heading" class="result-section-heading">${esc(t(lang, "keyFacts"))}</h3>
      ${rows.join("")}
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

function renderUnreadable(data, lang) {
  const note = esc(data.notes_for_user ?? "");
  return `
    <div class="result-unreadable" role="alert">
      <div class="urgency-banner urgency-green">
        <span class="urgency-icon" aria-hidden="true">📄</span>
        <strong class="urgency-label">${esc(t(lang, "unreadableHeading"))}</strong>
      </div>
      ${note ? `<p class="result-note">${note}</p>` : ""}
      <p class="retake-tips">${esc(t(lang, "retakeTips"))}</p>
      ${renderBottomActions(lang)}
    </div>`;
}

function showResult(data) {
  const lang = state.lang;
  const panel = $("result-panel");
  panel.innerHTML = "";
  panel.classList.add("visible");

  if (!data.is_readable_document) {
    panel.innerHTML = renderUnreadable(data, lang);
    bindResultActions();
    panel.scrollIntoView({ behavior: "smooth", block: "start" });
    panel.querySelector("[role='alert']")?.focus();
    return;
  }

  // Build HTML for readable document
  const explanationParas = (data.plain_explanation ?? "")
    .split(/\n+/)
    .filter(Boolean)
    .map((p) => `<p>${esc(p)}</p>`)
    .join("");

  panel.innerHTML = `
    ${renderUrgencyBanner(data.urgency, lang)}

    <div class="result-summary-block">
      <h2 id="result-main-heading" class="result-main-heading" tabindex="-1">${esc(data.summary_one_line ?? "")}</h2>
      ${renderDocMeta(data, lang)}
    </div>

    <div class="result-explanation">${explanationParas}</div>

    ${renderWhatTheyWant(data.what_they_want, lang)}
    ${renderKeyFacts(data, lang)}
    ${renderIfIgnored(data.consequence_if_ignored, lang)}
    ${renderKeyTerms(data.key_terms, lang)}
    ${renderExtractedPreview(data.extracted_text_preview, lang)}
    ${renderBottomActions(lang)}
  `;

  bindResultActions();

  // Scroll and move focus to heading
  panel.scrollIntoView({ behavior: "smooth", block: "start" });
  setTimeout(() => {
    const h = $("result-main-heading");
    if (h) h.focus();
  }, 350);
}

function bindResultActions() {
  $("start-over-btn")?.addEventListener("click", () => {
    hideResult();
    resetInput();
    $("input-section").scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => $("btn-camera")?.focus(), 350);
  });

  $("change-lang-btn")?.addEventListener("click", () => {
    hideResult();
    // Scroll to language selector and focus first lang button
    document.querySelector(".lang-row")?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => document.querySelector(".lang-btn")?.focus(), 350);
  });

  // Retake link scrolls back to form
  $("retake-link")?.addEventListener("click", (e) => {
    e.preventDefault();
    hideResult();
    resetInput();
    $("input-section").scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => $("btn-camera")?.focus(), 350);
  });
}

/* ── File handling ── */
async function handleFile(file) {
  clearStatus();
  const isImage = file.type.startsWith("image/");
  const isPdf = file.type === "application/pdf";

  if (!isImage && !isPdf) {
    showStatus(t(state.lang, "unsupportedType"));
    return;
  }
  if (isPdf) {
    if (file.size > MAX_PDF_BYTES) { showStatus(t(state.lang, "pdfTooLarge")); return; }
    try {
      state.imageBase64 = await readFileAsBase64(file);
      state.mimeType = "application/pdf";
      state.file = file;
      showFilePreview(file.name, null);
      updateSubmitBtn();
    } catch { showStatus(t(state.lang, "fileTooLarge")); }
    return;
  }
  try {
    const b64 = await downscaleImage(file);
    if (Math.ceil((b64.length * 3) / 4) > MAX_BODY_BYTES - 10_000) {
      showStatus(t(state.lang, "fileTooLarge")); return;
    }
    state.imageBase64 = b64;
    state.mimeType = "image/jpeg";
    state.file = file;
    showFilePreview(file.name, URL.createObjectURL(file));
    updateSubmitBtn();
  } catch { showStatus(t(state.lang, "fileTooLarge")); }
}

/* ── Submit ── */
async function handleSubmit() {
  clearStatus();
  hideResult();

  const text = state.text.trim();
  if (!state.imageBase64 && !text) {
    showStatus(t(state.lang, "noInput")); return;
  }

  const ctrl = new AbortController();
  state.abortController = ctrl;
  setLoadingState(true);
  $("loading-text").textContent = t(state.lang, "reading");

  const timer = setTimeout(() => ctrl.abort("timeout"), 25_000);
  try {
    const body = { language: state.lang, level: state.level, today: todayISO() };
    if (state.imageBase64) { body.image_base64 = state.imageBase64; body.mime_type = state.mimeType; }
    if (text) body.text = text;

    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });

    clearTimeout(timer);
    const json = await res.json();
    if (!res.ok) {
      showStatus(json?.error?.message ?? t(state.lang, "errorPrefix") + " " + res.status);
    } else {
      showResult(json);
    }
  } catch (err) {
    clearTimeout(timer);
    if (err?.name === "AbortError" || err === "timeout") {
      showStatus(t(state.lang, "timeoutMsg") + " — " + t(state.lang, "retry"));
    } else {
      showStatus(t(state.lang, "errorPrefix") + " " + (err?.message || "Network error"));
    }
  } finally {
    state.abortController = null;
    setLoadingState(false);
    updateSubmitBtn();
  }
}

/* ── Sample loading ── */
async function loadSample(filename) {
  clearStatus();
  hideResult();
  resetInput();
  try {
    const res = await fetch(`/samples-text/${filename}`);
    if (!res.ok) throw new Error("Not found");
    const text = await res.text();
    state.text = text;
    state.inputMode = "paste";
    const ta = $("textarea-paste");
    ta.value = text;
    ta.classList.add("visible");
    updateSubmitBtn();
  } catch {
    showStatus(t(state.lang, "errorPrefix") + " Could not load sample.");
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

  $("btn-camera").addEventListener("click", () => { resetInput(); state.inputMode = "photo"; $("file-input-camera").click(); });
  $("file-input-camera").addEventListener("change", (e) => { const f = e.target.files[0]; if (f) handleFile(f); });

  $("btn-upload").addEventListener("click", () => { resetInput(); state.inputMode = "upload"; $("file-input-upload").click(); });
  $("file-input-upload").addEventListener("change", (e) => { const f = e.target.files[0]; if (f) handleFile(f); });

  $("btn-paste").addEventListener("click", () => {
    resetInput(); state.inputMode = "paste";
    const ta = $("textarea-paste");
    ta.classList.add("visible");
    ta.focus();
  });

  $("textarea-paste").addEventListener("input", (e) => { state.text = e.target.value; updateSubmitBtn(); });
  $("remove-btn").addEventListener("click", () => { resetInput(); updateSubmitBtn(); });
  $("submit-btn").addEventListener("click", handleSubmit);
  $("cancel-btn").addEventListener("click", () => { if (state.abortController) state.abortController.abort(); });

  $("sample-btn-1").addEventListener("click", () => loadSample("utility-reminder.txt"));
  $("sample-btn-2").addEventListener("click", () => loadSample("fine-notice.txt"));
  $("sample-btn-3").addEventListener("click", () => loadSample("scam-threat.txt"));

  applyLang(state.lang);
  setLevel(state.level);
  updateSubmitBtn();
}

init();
