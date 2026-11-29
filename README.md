# Faham

**Understand any official letter, in your own language.** (*Faham* means "understand" in Malay.)

Quick links: [Live demo](https://faham-three.vercel.app/) | [Demo video]([VIDEO_URL]) | [Try it in 60 seconds](#try-it-in-60-seconds) | [Key features](#key-features) | [For developers](#for-developers-and-agents)

**For judges:** start with [Try it in 60 seconds](#try-it-in-60-seconds) and [Key features](#key-features). **For developers and agents:** jump to [For developers and agents](#for-developers-and-agents).

## Table of contents

- [Try it in 60 seconds](#try-it-in-60-seconds)
- [The problem](#the-problem)
- [Key features](#key-features)
- [How it works](#how-it-works)
- [Accessibility](#accessibility)
- [Privacy and responsible AI](#privacy-and-responsible-ai)
- [Tech stack](#tech-stack)
- [For developers and agents](#for-developers-and-agents)
- [Known limitations](#known-limitations)
- [Roadmap](#roadmap)
- [Credits](#credits)
- [Placeholders to fill before submission](#placeholders-to-fill-before-submission)

[Back to top](#faham)

## Try it in 60 seconds

1. Open [https://faham-three.vercel.app/](https://faham-three.vercel.app/) (click **Skip intro** if you want to jump straight in).
2. Pick a language (**English**, **Bahasa Malaysia**, **中文**, or **தமிழ்**).
3. Under **Try a sample**, click **Scam message** (to see the `high_risk` verdict and quoted red flags) or **Utility bill** (to see the deadline and `.ics` calendar export), then click **Explain my letter**.
4. Review **Section A** (plain explanation, 3-tile key facts with source quotes, and **Read aloud**) and **Section B** (verdict, quoted red flags, tickable action plan, **Add deadline to calendar**, **Send to my family**, and **Ask a question**).

[Back to top](#faham)

## The problem

Official letters, bills, and notices use formal language that many people struggle to read, often in a language that is not their strongest. Missing a deadline can mean a penalty, yet scammers imitate official letters, leaving people afraid to ignore a letter and afraid to act on it.

Who it helps:
- **Seniors and the family who help them:** Plain explanations, large text, high contrast, and read-aloud reduce reading barriers.
- **Migrant workers, expats, and students:** Instant switching between English, Bahasa Malaysia, 中文, and தமிழ் with no account required.
- **Community helpers (NGOs, clinics, ward offices):** Fast triage with clear urgency ratings, quoted warning signs, and shareable summaries.

[Back to top](#faham)

## Key features

- **Key Feature 1 — Snap & Understand.** Upload or photograph any letter, bill or notice (or paste its text). Faham returns, in the chosen language (EN / BM / 中文 / தமிழ்) and reading level, a plain-language card: who sent it, what it says, what they want, amount and deadline with days left, what happens if ignored, key terms explained, and a Green / Amber / Red urgency rating. **Read aloud** speaks the result.
  - *What you will see:* Urgency banner (icon + words + reason), 3-tile key facts (amount, deadline, browser-computed days left) with `"From your letter"` source quotes, and a collapsed OCR text preview.
  - *What you will see:* Plain-language summary, `"What they want from you"` checklist, `"If you ignore it"` note, and up to 4 plain-meaning key terms.
  - *What you will see:* **Read aloud** and **Stop** controls with live sentence captions (using browser speech first, `/api/tts` Gemini audio when missing, and caption fallback if unavailable).
- **Key Feature 2 — Safe-to-Act Check & Plan.** For the same letter: an authenticity verdict with red flags quoted from the letter plus reassuring signs, a numbered action plan, how to verify through an official channel the user looks up themselves, and a one-tap **calendar reminder (.ics)** for the deadline.
  - *What you will see:* Verdict badge (`No warning signs found` / `Be careful` / `High scam risk`, never claiming `"genuine"` or `"verified"`), quoted red flags, and calm reassuring signs.
  - *What you will see:* Independent verification reminder plus an opt-in **Check the sender online** lookup (`/api/verify-sender`).
  - *What you will see:* Tickable numbered action steps, one-tap `faham-reminder.ics` download (with 2-day and 1-day alarms), **Send to my family** WhatsApp/clipboard share, and **Ask a question about this letter**.

**Supporting features:** Up to 3 pages per analysis with numbered thumbnails and reorder/remove controls; Simple / Very simple reading levels; 3 watermarked samples (`public/samples/`) with pre-saved JSON results (`22/24` saved, live fallback for missing); GSAP animated intro (`sessionStorage` once per session, replayable from **About & privacy**).

[Back to top](#faham)

## How it works

1. The browser downscales up to 3 photos (max 1400px JPEG, keeping JSON under ~3.5 MB) and sends `{ images, text, language, level, today }` to `POST /api/analyze`.
2. `api/analyze.js` validates inputs, enforces per-IP rate limits, and calls Gemini with a strict JSON response schema and ordered model fallback (`gemini-3.6-flash` -> `gemini-3.5-flash` -> `gemini-2.5-flash`).
3. `lib/schema.js` validates the model JSON (one retry on invalid output), and `api/analyze.js` downgrades `confidence` to `low` if `source_quote` cannot be verified in extracted text.
4. The frontend computes days left from `deadline.iso` vs the user's local date and builds `faham-reminder.ics` (RFC 5545) entirely in the browser.
5. Optional follow-ups (`/api/ask`, `/api/tts`, `/api/verify-sender`) run only on user click.

```text
Browser (/public) --POST /api/analyze--> Serverless (api/analyze.js) --> Gemini API
       ^                                         |
       |--- Validated JSON (schema + quotes) <---+
```

[Back to top](#faham)

## Accessibility

| Feature | Implementation |
|---|---|
| Base typography & targets | >= 18px base font (`Inter` / `Fraunces` + system CJK/Tamil fallbacks), >= 48px buttons, 360px mobile-first |
| Display toggles | **Large text** (+25% size/spacing) and **High contrast** (`#000` on `#fff`, thick borders) persisted in `sessionStorage` |
| Read aloud & captions | Web Speech API (`en`, `ms-MY`, `zh-CN`, `ta-IN`) -> `/api/tts` fallback -> live sentence captions |
| Screen readers & keyboard | Visible skip link, `aria-live` status updates, focus moved to result heading, full Tab/Escape support |
| Non-colour & motion | Icon + text on all urgency/verdict/confidence tags; `prefers-reduced-motion` disables transitions/transforms |

[Back to top](#faham)

## Privacy and responsible AI

- **Nothing stored:** Uploaded photos, PDFs, pasted text, and follow-up questions are processed in memory only and never logged or written to disk.
- **AI can make mistakes:** Every extracted sender, amount, and deadline includes a `"From your letter"` quote and a `"Please double-check this"` tag when confidence is medium or low.
- **Not legal or financial advice:** Faham explains what a letter appears to say and cannot confirm who actually sent it; users must look up official contacts themselves.

[Back to top](#faham)

## Tech stack

| Layer | Technology | Why |
|---|---|---|
| Frontend | Plain HTML, CSS, ES modules (`/public`), vendored GSAP core, Lucide inline SVGs, local woff2 fonts | Zero build step, fast load, works offline for intro/samples |
| AI & Grounding | Gemini API via `@google/genai` (multimodal JSON schema, TTS, Google Search grounding) | Structured extraction + low-latency Flash fallback chain |
| Backend | Node 22 ES-module serverless functions (`/api`), Express (`server.js` local dev only) | Single codebase for local dev and Vercel |
| Hosting | Vercel + public GitHub (`https://github.com/jagadiswarambati/faham`) | Automatic deploys with `vercel.json` `maxDuration: 30` |

[Back to top](#faham)

## For developers and agents

**Repo map:**
```text
api/           Vercel Node 22 handlers (health, analyze, tts, ask, verify-sender)
lib/           Gemini client + fallback, prompt builder, schema validator, rate limiter
public/        Static frontend (index.html, app.css, app.js, i18n.js, icons.js, ics.js, intro.js, fonts/, vendor/, samples/)
scripts/       save-samples.mjs (pre-generates sample JSONs) and test-analyze.mjs
docs/          Authoritative spec (docs/README.md) and QA screenshots (docs/qa/)
server.js      Local Express dev wrapper (never used in Vercel production)
vercel.json    Function maxDuration: 30 config; zero build step
```

**Environment variables:**

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | Yes | — | Server-side Gemini API key (never exposed to browser) |
| `GEMINI_MODEL` | No | `gemini-3.6-flash` | Primary model before fallback (`gemini-3.5-flash`, `gemini-2.5-flash`) |

**Setup & commands:**
```bash
cp .env.example .env   # add GEMINI_API_KEY
npm install            # Node 22.x
npm start              # local server at http://localhost:8080 (or npm run dev)
npm run test:analyze   # smoke-test /api/analyze
npm run save-samples   # generate public/samples/results/*.json
```
Deploy to Vercel by connecting the public GitHub repo, setting `GEMINI_API_KEY` in Production Environment Variables, and leaving Build Command empty (Output Directory `public` / root `vercel.json`).

**API reference:**
- `GET /api/health` -> `{ ok: true, model, time }`.
- `POST /api/analyze` -> Accepts `{ images: [{ image_base64, mime_type }], text, language, level, today }` (or single `image_base64`); returns validated `{ is_readable_document, doc_type, sender, summary_one_line, plain_explanation, what_they_want, amount, deadline, consequence_if_ignored, urgency, key_terms, authenticity, action_plan, extracted_text_preview, notes_for_user }`. Errors use `{ error: { code, message } }`.
- `POST /api/tts` -> `{ text, language }` returns `audio/wav`.
- `POST /api/ask` -> `{ question, result, language, level }` returns `{ answer }` (<= 3 sentences from `result`).
- `POST /api/verify-sender` -> `{ sender_name, claimed_contact, doc_type, language }` returns `{ summary, sources, grounding_used }`.

**Key conventions (`AGENTS.md`):** (1) Plain HTML/CSS/JS in `/public` and Node 22 ES modules in `/api`; (2) JSON requests only (~4 MB limit), images downscaled in browser; (3) `GEMINI_API_KEY` read only from `process.env` on server; (4) Never persist or log user uploads; (5) Model output always schema-validated server-side; (6) Never invent facts, hotlines, or URLs.

[Back to top](#faham)

## Known limitations

- **Device/API quota limits:** Free-tier Gemini keys can hit `429` rate limits during burst usage (affecting live analysis, `/api/tts`, `/api/ask`, and `/api/verify-sender`).
- **Sample cache coverage:** `22/24` saved sample JSONs are committed (`scam-message-ta-*` hit `429` during generation and fall back to live `/api/analyze`).
- **Photo quality & size:** Very blurry or shadowed photos may be marked unreadable; requests stay under ~4 MB (~3 MB for PDFs).
- **No out-of-band verification:** Faham cannot confirm who actually sent a letter; users must look up official contacts themselves.

[Back to top](#faham)

## Roadmap

- Complete the remaining 2 Tamil scam-message saved sample results once API quota resets.
- Add community-centre kiosk mode with one-tap print summary.
- Add optional WhatsApp bot front door using the same `/api/analyze` JSON pipeline.

[Back to top](#faham)

## Credits

Built for the **Road-To-DevFest George Town 2026 Buildathon** (GDG George Town) using **Google Antigravity**, **Gemini API**, and **Vercel**.

[Back to top](#faham)

## Placeholders to fill before submission

- `[VIDEO_URL]` — Add your Public/Unlisted demo video link in **Quick links** above.

[Back to top](#faham)
