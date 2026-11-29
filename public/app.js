/* app.js — Faham frontend logic (plain JS, ES module) */
import { LANGS, t } from "./i18n.js";

/* ── State ── */
const state = {
  lang: "en",
  level: "simple",
  inputMode: null,   // "photo" | "upload" | "paste"
  file: null,        // File object (image or PDF)
  imageBase64: null, // already-compressed base64 string (no data: prefix)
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

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) return reject(new Error("Canvas toBlob failed"));
          const reader = new FileReader();
          reader.onload = (e) => {
            const b64 = e.target.result.split(",")[1];
            resolve(b64);
          };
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

/* Read a File as base64 (no data: prefix) */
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

  // Update all data-i18n elements
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    const val = t(lang, key);
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
      el.placeholder = val;
    } else {
      el.textContent = val;
    }
  });

  // aria-labels
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    el.setAttribute("aria-label", t(lang, el.getAttribute("data-i18n-aria")));
  });

  // Lang buttons pressed state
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

  if (objectUrl) {
    thumb.src = objectUrl;
    thumb.classList.add("visible");
  } else {
    thumb.src = "";
    thumb.classList.remove("visible");
  }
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

function showResult(data) {
  $("result-panel").classList.add("visible");
  $("result-json").textContent = JSON.stringify(data, null, 2);
  $("result-heading").textContent = t(state.lang, "resultHeading");
  $("close-result-btn").textContent = t(state.lang, "close");
  $("result-panel").scrollIntoView({ behavior: "smooth", block: "start" });
}

function hideResult() {
  $("result-panel").classList.remove("visible");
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
    if (file.size > MAX_PDF_BYTES) {
      showStatus(t(state.lang, "pdfTooLarge"));
      return;
    }
    try {
      const b64 = await readFileAsBase64(file);
      state.imageBase64 = b64;
      state.mimeType = "application/pdf";
      state.file = file;
      showFilePreview(file.name, null);
      updateSubmitBtn();
    } catch {
      showStatus(t(state.lang, "fileTooLarge"));
    }
    return;
  }

  // Image: downscale to 1600px JPEG
  try {
    const b64 = await downscaleImage(file);
    // Safety check: 3/4 of base64 chars ≈ bytes
    const approxBytes = Math.ceil((b64.length * 3) / 4);
    if (approxBytes > MAX_BODY_BYTES - 10_000) {
      showStatus(t(state.lang, "fileTooLarge"));
      return;
    }
    state.imageBase64 = b64;
    state.mimeType = "image/jpeg";
    state.file = file;
    // Show thumbnail from original File (before downscale)
    showFilePreview(file.name, URL.createObjectURL(file));
    updateSubmitBtn();
  } catch {
    showStatus(t(state.lang, "fileTooLarge"));
  }
}

/* ── Submit ── */
async function handleSubmit() {
  clearStatus();
  hideResult();

  const text = state.text.trim();
  if (!state.imageBase64 && !text) {
    showStatus(t(state.lang, "noInput"));
    return;
  }

  const ctrl = new AbortController();
  state.abortController = ctrl;
  setLoadingState(true);
  $("loading-text").textContent = t(state.lang, "reading");

  const TIMEOUT_MS = 25_000;
  const timer = setTimeout(() => ctrl.abort("timeout"), TIMEOUT_MS);

  try {
    const body = {
      language: state.lang,
      level: state.level,
      today: today(),
    };
    if (state.imageBase64) {
      body.image_base64 = state.imageBase64;
      body.mime_type = state.mimeType;
    }
    if (text) {
      body.text = text;
    }

    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });

    clearTimeout(timer);
    const json = await res.json();

    if (!res.ok) {
      const msg = json?.error?.message ?? t(state.lang, "errorPrefix") + " " + res.status;
      showStatus(msg);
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
  /* Language buttons */
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.lang = btn.dataset.lang;
      applyLang(state.lang);
    });
  });

  /* Level buttons */
  document.querySelectorAll(".level-btn").forEach((btn) => {
    btn.addEventListener("click", () => setLevel(btn.dataset.level));
  });

  /* Take photo */
  $("btn-camera").addEventListener("click", () => {
    resetInput();
    state.inputMode = "photo";
    $("file-input-camera").click();
  });

  $("file-input-camera").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) handleFile(file);
  });

  /* Upload file */
  $("btn-upload").addEventListener("click", () => {
    resetInput();
    state.inputMode = "upload";
    $("file-input-upload").click();
  });

  $("file-input-upload").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) handleFile(file);
  });

  /* Paste text */
  $("btn-paste").addEventListener("click", () => {
    resetInput();
    state.inputMode = "paste";
    const ta = $("textarea-paste");
    ta.classList.add("visible");
    ta.focus();
  });

  $("textarea-paste").addEventListener("input", (e) => {
    state.text = e.target.value;
    updateSubmitBtn();
  });

  /* Remove file */
  $("remove-btn").addEventListener("click", () => {
    resetInput();
    updateSubmitBtn();
  });

  /* Submit */
  $("submit-btn").addEventListener("click", handleSubmit);

  /* Cancel */
  $("cancel-btn").addEventListener("click", () => {
    if (state.abortController) state.abortController.abort();
  });

  /* Close result */
  $("close-result-btn").addEventListener("click", () => {
    hideResult();
    // Scroll back to top of form
    $("input-section").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  /* Sample buttons */
  $("sample-btn-1").addEventListener("click", () => loadSample("utility-reminder.txt"));
  $("sample-btn-2").addEventListener("click", () => loadSample("fine-notice.txt"));
  $("sample-btn-3").addEventListener("click", () => loadSample("scam-threat.txt"));

  /* Initial render */
  applyLang(state.lang);
  setLevel(state.level);
  updateSubmitBtn();
}

init();
