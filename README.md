# Faham

**Understand any official letter, in your own language.** (*Faham* means "understand" in Malay.)

Official letters, bills, and notices use formal language that many people struggle to read—often in a language that isn't their strongest. Missing a deadline can mean a penalty, yet scammers imitate official letters, leaving people afraid to ignore a letter and afraid to act on it.

## Key Features

- **Key Feature 1 — Snap & Understand.** Upload or photograph any letter, bill or notice (or paste its text). Faham returns, in the chosen language (EN / BM / 中文 / தமிழ்) and reading level, a plain-language card: who sent it, what it says, what they want, amount and deadline with days left, what happens if ignored, key terms explained, and a Green / Amber / Red urgency rating. **Read aloud** speaks the result.
- **Key Feature 2 — Safe-to-Act Check & Plan.** For the same letter: an authenticity verdict with red flags quoted from the letter plus reassuring signs, a numbered action plan, how to verify through an official channel the user looks up themselves, and a one-tap **calendar reminder (.ics)** for the deadline.

## Try it in 60 seconds

1. Open (https://faham-three.vercel.app/).
2. Pick a language (**English**, **Bahasa Malaysia**, **中文**, or **தமிழ்**).
3. Click **Utility bill**, **Fine notice**, or **Scam message** under **Try a sample**, then click **Explain my letter**.
4. Review Section A (plain explanation + **Read aloud**) and Section B (verdict, quoted red flags, action steps, and **Add deadline to calendar**).

## Who it helps & how it scales

- **Multilingual households & seniors:** Plain explanations, large text, high contrast, and read-aloud help older adults and the family members supporting them.
- **Migrant workers, expats, students & community helpers:** Instant switching between EN, BM, 中文, and தமிழ் with zero accounts or sign-up friction.
- **Low marginal cost & modular expansion:** Stateless serverless functions with Flash-tier Gemini models require no database; adding new languages or document types only updates prompts and UI strings.

## Accessibility

- Base font >= 18px, touch targets >= 48px, WCAG AA contrast, and a 360px mobile-first layout.
- **Large text** (+25% size and spacing) and **High contrast** toggles persisted for the session.
- **Read aloud** with live sentence captions (`en`, `ms-MY`, `zh-CN`, `ta-IN`) and automatic caption fallback when a device voice is unavailable.
- Full keyboard navigation, visible skip link, `aria-live` status announcements, icon + text indicators (never colour alone), and `prefers-reduced-motion` support.

## Tech & Architecture

Built with **Google Antigravity**, powered by the **Gemini API** (multimodal image/PDF/text understanding with JSON response-schema validation), and hosted on **Vercel**.

- `public/` — Zero-build plain HTML/CSS/JS frontend, i18n dictionaries, RFC 5545 `.ics` generator, and watermarked samples (`public/samples/`).
- `api/analyze.js` & `api/health.js` — Node 22 ES-module Vercel serverless endpoints (`POST /api/analyze`, `GET /api/health`).
- `lib/` — Gemini client with ordered model fallback (`gemini-3.6-flash` -> `gemini-3.5-flash` -> `gemini-2.5-flash`), schema validator, prompt builder, and per-IP rate limiter.
- `server.js` — Express local-dev wrapper serving `/public` and mounting the same `/api/*` handlers.
- `vercel.json` — Sets `maxDuration: 30` for `api/analyze.js` with zero build step.

## Privacy & Responsible AI

- **Nothing stored:** Uploaded photos, PDFs, and pasted text are processed in memory only and never logged or written to disk.
- **AI can make mistakes:** Always double-check amounts, dates, and action steps against the original paper.
- **Not legal or financial advice:** Faham explains what a letter appears to say and cannot confirm who actually sent it.

## Local Setup & Deploy

1. Copy `.env.example` to `.env` and set `GEMINI_API_KEY` (and optional `GEMINI_MODEL=gemini-3.6-flash`).
2. Run `npm install`, then `npm start` and open `http://localhost:8080`.
3. To deploy on Vercel: connect this public GitHub repo, set `GEMINI_API_KEY` in Vercel Environment Variables (Production), and deploy with no build command and output directory `public` (or root auto-detected via `vercel.json`).

## Known Limitations

- Read-aloud relies on voices installed on the user's browser/device; if a language voice is missing, Faham shows captions instead.
- Very blurry, shadowed, or heavily cropped photos may be marked unreadable and require retaking in better light.
- Request payload is capped around 4 MB (~3 MB for PDFs); images are downscaled in the browser before upload.
- Cannot verify sender identity out-of-band; users must look up official websites or phone numbers themselves.
