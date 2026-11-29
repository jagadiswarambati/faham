# Faham — Antigravity prompt playbook (v2)

Road-To-DevFest George Town 2026 Buildathon · Build window **2:30–6:30 PM** · Form closes **7:00 PM** (event time, UTC+8)
Spec: `docs/README.md`. Setup: personal Antigravity account · GitHub (public repo) + Vercel.

---

# PART A — REQUIREMENTS CHECKLIST (finish before 2:30 PM)

**MUST** = cannot ship without it · **OPTIONAL** = helpful, skip if short of time.
Credits, billing accounts, GCP projects, Cloud Run and gcloud are **not needed** in this plan.

## A1. Accounts and tools

| ☐ | Item | Level | Notes |
|---|---|---|---|
| ☐ | Antigravity installed and logged in with your **personal Google account**; a test prompt works | **MUST** | Pick the Flash-tier model in the model picker (faster, cheaper on quota) |
| ☐ | **Gemini API key** from Google AI Studio (aistudio.google.com → Get API key) | **MUST** | Runtime key for the app. Keep out of git |
| ☐ | **Node.js 22.x** (`node -v`) and **Git** installed | **MUST** | |
| ☐ | **GitHub account** and an empty **public** repo created (no app code yet) | **MUST** | The form accepts a public repo as the project link |
| ☐ | **Vercel account** (sign in with GitHub) | **MUST for a live URL** (recommended) | Optional per the form, but judges can then try the app |
| ☐ | Google **AI Studio Build mode** opens for your account | OPTIONAL | Backup if Antigravity quota runs out; allowed by the rules |
| ☐ | Join the event **WhatsApp support group** | OPTIONAL | Quick help if something breaks |

## A2. Test and demo assets (made outside the app; no app code)

| ☐ | Item | Level | Notes |
|---|---|---|---|
| ☐ | **3 fictional letters**, each marked "SAMPLE – FICTIONAL", photographed with your phone: (1) utility-bill-style reminder, (2) fine/notice-style letter, (3) obvious scam-style "pay now or be arrested" message with an OTP request | **MUST** | Never real people's data. Photograph one at a slight angle |
| ☐ | A **4th fictional letter** kept untested, for the "fresh photo" in the video | **MUST** | Proves live reading |
| ☐ | Phone with camera + stable data/Wi-Fi | **MUST** | Mobile test + camera capture |
| ☐ | Check device voices: can it speak English, Malay, Chinese, Tamil? (device speech settings) | OPTIONAL (advised) | Decides how read-aloud looks in the video |

## A3. Submission and video

| ☐ | Item | Level | Notes |
|---|---|---|---|
| ☐ | **Screen recorder** tested at 1080p, mic and system audio checked | **MUST** | |
| ☐ | **YouTube or Google Drive** ready to host the video (Public/Unlisted or "Anyone with the link") | **MUST** | Test in incognito |
| ☐ | Submission form open: `https://forms.gle/EommrHcUs7cygiXTA` | **MUST** | Page 4 fields are pre-written in README §12 |
| ☐ | If **Student** track: Student ID image (+ 2026 portal/timetable screenshot if the ID has no expiry date) | **MUST (Student only)** | Asked on the form |
| ☐ | AI voiceover tool, or a quiet room to record | OPTIONAL | Voiceover allowed if the real app is shown |
| ☐ | Charger, power bank, headphones | OPTIONAL | |

## A4. Rules to remember

- **No app code before 2:30 PM.** Setup and these docs are fine.
- **No secrets in git** (`.env`, keys). Keys go in `.env` locally and Vercel Environment Variables online.
- **Feature freeze 5:15 PM. Submit by 6:45 PM**, not 6:59.

---

# PART B — HOW TO RUN THE PROMPTS

1. Paste **one prompt at a time**, in order. Approve the plan if shown.
2. Run each prompt's **Accept when** check yourself. If it fails, use an **Emergency prompt** (Part D).
3. Commit after every passing prompt (`git add -A && git commit -m "P4 input screen"`).
4. If the agent drifts, say: *"Build only what was requested. Re-read AGENTS.md."*
5. If chat context gets long and the agent slows down, start a new chat with: *"Read AGENTS.md and docs/README.md, then continue from the current repo state."*
6. If Antigravity quota runs out, switch to AI Studio Build mode, paste P0, and continue from the next unfinished prompt.

---

# PART C — THE PROMPTS

## P0 — Rules file (paste at 2:30 PM)

```text
You are my senior full-stack engineer for a 4-hour solo buildathon. We must ship a working app, public on GitHub and live on Vercel, in under 4 hours.

First, create AGENTS.md at the repository root containing exactly the rules below. Then reply with a 5-line confirmation. Do not build anything else yet.

=== AGENTS.md CONTENT ===
# Project: Faham ("understand" in Malay)
A web app where a person uploads/photographs/pastes an official letter, bill or notice and gets: (Feature 1) a plain-language explanation in their chosen language (en, ms, zh, ta) with an urgency rating and a read-aloud button; (Feature 2) an authenticity check with quoted red flags plus a step-by-step action plan with a deadline calendar (.ics) download. Full spec: docs/README.md (sections 3, 6, 7, 8, 9 are authoritative; if anything conflicts, docs/README.md wins).

## Hard rules
1. Build ONLY what the current prompt asks. No extra features, pages, accounts, databases, analytics, or dependencies beyond what is necessary.
2. Stack: plain HTML/CSS/JS frontend in /public (no bundler, no framework); Node 22 serverless functions in /api (Vercel format, ES modules: export default async function handler(req, res)); shared code in /lib; @google/genai SDK; server.js is LOCAL DEV ONLY (Express wrapper that mounts the same handlers for npm start). Deployment target: Vercel from a public GitHub repo.
3. Requests are JSON (not multipart): { image_base64, mime_type, text, language, level, today }. Body limit ~4 MB. Images are downscaled in the browser before upload.
4. GEMINI_API_KEY is read only from process.env on the server. Never expose it to the browser, never log it, never commit .env.
5. Model from process.env.GEMINI_MODEL, default "gemini-3.6-flash", with ordered fallbacks ["gemini-3.5-flash","gemini-2.5-flash"] used if the API says the model is not found/unavailable. Do not hardcode other model names.
6. Never persist user uploads. Process in memory only. Never log file contents or extracted text.
7. Model output is requested as JSON with a response schema and validated on the server. Never render raw model text. One retry on invalid output, then a friendly error.
8. Never invent facts. If the letter does not state something, use null or "not stated". Never invent phone numbers, hotlines, websites, or agency names anywhere in code or UI.
9. Accessibility is a feature: base font >= 18px, buttons >= 48px, WCAG AA contrast, visible focus, keyboard operable, aria-live for status, html lang follows the selected language, colour is never the only signal (icon + text), respect prefers-reduced-motion.
10. Mobile-first; must work at 360px width.
11. UI copy: plain, kind, short sentences. Not legal or financial advice; cannot confirm who sent a letter.
12. Keep files small and readable. Brief comments only where non-obvious. No dead code.
13. After each task: (a) run it, (b) fix errors yourself, (c) reply in at most 6 lines: what changed, how to test, what I must do manually. Never leave the app broken.
14. Do not ask me questions unless truly blocked; make the most reasonable assumption and state it in one line.
15. Be token-efficient: do not re-read the whole repo; read only the files you need.
=== END ===
```

**Accept when:** `AGENTS.md` exists in the repo root with that content.

---

## P1 — Scaffold and walking skeleton

```text
Scaffold the project per AGENTS.md.

Create:
- package.json ("type": "module"), scripts: "start": "node server.js", "dev": "node --watch server.js". Dependencies: @google/genai, express (local dev only), dotenv. Nothing else unless required.
- api/health.js: GET returns { ok: true, model: <currently configured model>, time: <ISO> }.
- api/analyze.js: placeholder handler that returns 501 for now.
- server.js: local dev wrapper. Loads .env, uses express.json({ limit: "5mb" }), serves /public, mounts api/health.js and api/analyze.js at /api/health and /api/analyze, listens on process.env.PORT || 8080.
- public/index.html: minimal page titled "Faham" with the heading "Faham" and one line "Understand any official letter in your own language." (real UI later).
- vercel.json: set maxDuration 30 for api/analyze.js (functions config). If that setting is invalid for the Vercel runtime, use the closest valid configuration and tell me.
- .gitignore (node_modules, .env, .vercel, *.log, .DS_Store), .env.example (GEMINI_API_KEY=, GEMINI_MODEL=gemini-3.6-flash).
- git init if needed and make the first commit.

Run locally and confirm /api/health responds. No other features.
```

**Accept when:** `npm start` runs; `http://localhost:8080/api/health` returns `ok: true`; `.env` is git-ignored.
**You do:** copy `.env.example` → `.env` and paste your Gemini API key.

---

## P2 — Analyze function (the brain)

```text
Implement POST /api/analyze (api/analyze.js) per docs/README.md sections 7 and 8.

Input JSON: optional image_base64 + mime_type (image/jpeg, image/png, image/webp; application/pdf only if small), optional text, language (en|ms|zh|ta), level (simple|very_simple), today (YYYY-MM-DD from the client). Require an image or text. Reject other types, empty input, and bodies over ~4 MB with a friendly 4xx JSON error (the error JSON must be { error: { code, message } } with a plain-language message).

Create /lib modules: gemini.js (client + model fallback), schema.js (response schema + server-side validator), prompt.js (system instruction builder), rateLimit.js (simple best-effort in-memory per-IP limiter, no new dependency).

Gemini call: @google/genai with the image as inline data or the pasted text, JSON response mime type, and the response schema below. One call, concise output. If the SDK exposes a low thinking-effort setting for the chosen model, use it; never pass parameters the model rejects. On 404/model-not-found/unavailable, move to the next fallback model and remember the working one for this instance. On 429/503, retry up to 2 times with short backoff. On invalid JSON or failed validation, retry once, then return a friendly error.

Response fields (all in the schema; null where not stated):
- is_readable_document (boolean; false if the image is not a letter/bill/notice or is unreadable)
- doc_type (utility_bill, tax, fine_or_summons, court_or_legal, bank_or_finance, government_notice, healthcare, housing_or_landlord, employment, school, message_or_sms, other)
- sender { name (string|null), claimed_contact (string|null) }
- summary_one_line
- plain_explanation (max ~110 words)
- what_they_want (array of short strings)
- amount { value (number|null), currency (string|null), label (string|null) } or null
- deadline { iso (YYYY-MM-DD|null), text (string|null), ambiguous (boolean) } or null
- consequence_if_ignored (string|null)
- urgency { level (green|amber|red), reason }
- key_terms (max 4) [{ term, meaning }]
- authenticity { verdict (looks_consistent|verify_first|high_risk), red_flags [{ flag, why, quote }], reassuring_signs (array), how_to_verify (string) }
- action_plan (3 to 6) [{ step, detail }]
- extracted_text_preview (first ~400 characters of what was read)
- notes_for_user (string|null)

System instruction rules (in prompt.js):
- You help ordinary people understand official letters. Write all user-facing fields in the requested language (en English, ms Bahasa Malaysia, zh Simplified Chinese, ta Tamil) at the requested reading level (simple = short plain sentences; very_simple = for a 10-year-old, very short sentences, no jargon). Keep enum values and the ISO date in ASCII English.
- Malaysian dates are usually DD/MM/YYYY. Return deadline.iso as YYYY-MM-DD; set ambiguous=true if day/month order is genuinely unclear. Use "today" only for context; do NOT compute days left.
- Use only what is in the document. If something is not stated, use null/"not stated". Never invent amounts, dates, phone numbers, websites or agency names.
- Authenticity: you cannot verify the sender and must never say the letter is genuine. Choose looks_consistent only when there are no red flags in the text. Check: threats or extreme urgency; payment to personal accounts, e-wallets, crypto, gift cards, shortened links or QR codes; requests for OTP/TAC, passwords, full card or IC numbers; sender name vs contact channel mismatch (free email, personal messaging number); generic greeting plus odd wording; inconsistent amounts/reference numbers; instructions to keep it secret or not to call the official line. Each red flag includes the exact short quote from the document.
- how_to_verify: tell the user to find the organisation's official website or phone number themselves (from a bill, card or their own search) and NOT use contact details printed on the suspicious document. Do not name specific hotlines or portals.
- action_plan: concrete, ordered, safe steps; include "do not pay or share codes until verified" when the verdict is verify_first or high_risk.
- Not legal or financial advice. Calm and kind. If is_readable_document is false, explain gently in notes_for_user and fill the rest with safe empty values.

Also add npm script "test:analyze" that posts three built-in fictional text samples (folder /samples-text, each marked "SAMPLE - FICTIONAL": utility reminder, fine notice, scam-style threat) to the local endpoint and prints a compact summary. Run it in English and Tamil and fix failures.
```

**Accept when:** all three samples return valid JSON; scam-style → `high_risk` with quoted flags; utility sample has a sensible deadline; Tamil output is Tamil; `/api/health` shows a working model.

---

## P3 — First deploy (target 3:20 PM; de-risk early)

```text
Prepare the repo for a first deploy to GitHub and Vercel. Do these things:
1. Verify .gitignore excludes .env, node_modules and .vercel. Verify no key is in any tracked file (grep for "AIza" and for GEMINI_API_KEY= followed by a value). Fix anything found.
2. Check that vercel.json, the /api functions and /public are structured so Vercel serves public/ statically and api/*.js as serverless functions with zero build step. Fix any problem you can find by reading the config (do not add a framework).
3. Create a concise root .md of manual steps for me (in your reply, not a new file) to: push to my PUBLIC GitHub repo; import it in the Vercel dashboard (Add New > Project); set Environment Variables GEMINI_API_KEY and GEMINI_MODEL (Production + Preview); deploy; then test <live-url>/api/health and one analyze call. Keep it to 8 lines.
4. Commit everything.
```

**Accept when:** the live Vercel `…/api/health` returns `ok: true` with a model; an analyze call works on the live URL.
**You do:** push to your **public** GitHub repo, import in Vercel, set `GEMINI_API_KEY` there. Save `[LIVE_URL]` and `[GITHUB_URL]` in a text file.

---

## P4 — Input screen

```text
Build the real frontend input screen in /public (index.html, app.css, app.js, i18n.js) per docs/README.md section 6. Mobile-first, plain HTML/CSS/JS.

Include:
- Header "Faham" with a one-line promise. A language selector (English, Bahasa Malaysia, 中文, தமிழ்) as large segmented buttons; changing it re-renders all UI labels from i18n.js (write simple, good translations for all four; short strings) and sets the html lang attribute.
- Three large input buttons: "Take photo" (file input accept="image/*" capture="environment"), "Upload file" (images; PDF only if small), "Paste text" (reveals a large textarea). Show a thumbnail/filename after selecting, with a Remove button.
- Reading level toggle: Simple / Very simple.
- Big primary button "Explain my letter" (disabled until there is an input).
- A "Try a sample" row (3 placeholder buttons, wired later).
- Client-side image downscale to max 1600px on the longest side, JPEG quality ~0.85, then send as base64 in the JSON body. Reject files that are still too large with a friendly message.
- Footer safety line: "Faham helps you understand a letter. It is not legal or financial advice and cannot confirm who sent it." and an "About & privacy" link (placeholder).
- Accessible: labelled controls, 48px+ targets, visible focus, 18px+ base font, AA contrast, keyboard operable.
- Design: off-white background, deep teal primary, system font stack with good CJK and Tamil fallbacks, no clutter.

On submit call POST /api/analyze with { image_base64, mime_type, text, language, level, today (user's local date YYYY-MM-DD) } and show a "Reading your letter..." state with an aria-live message and a Cancel button; time out after 25 s with a friendly retry. For now render the JSON response as plain readable text; the real result UI comes next. Test at 360px and with keyboard only.
```

**Accept when:** you can pick a phone photo, choose a language, submit, and see a response; switching language updates all labels.

---

## P5 — Result screen: Feature 1 "Snap & Understand"

```text
Replace the placeholder with the real result screen, Section A "Understand" (Feature 1), per docs/README.md section 6. All content comes from the /api/analyze JSON (already in the user's language) plus UI labels from i18n.js.

In order:
1. Urgency banner: icon + word (Green "No rush" / Amber "Act soon" / Red "Act now", translated) + urgency.reason. Never colour alone.
2. summary_one_line as a large heading; sender name and document type as a small label.
3. plain_explanation in readable paragraphs.
4. "What they want from you": checklist-style list.
5. Key facts card: amount (with currency), deadline text, and DAYS LEFT computed in browser JS from deadline.iso vs today's local date ("Due in 5 days", "Due today", "Overdue by 3 days"). If deadline.ambiguous, show a gentle note to double-check the date.
6. "If you ignore it": consequence_if_ignored when present.
7. "Words explained": key_terms as term/meaning pairs.
8. Collapsed "What I read from your letter" showing extracted_text_preview, with a "Something looks wrong? Retake the photo" link back to the input screen.
9. Buttons "Start over" and "Change language" (re-run analysis in another language without re-selecting the file; keep the file/text in browser memory only).

Handle is_readable_document === false with a kind message and retake tips (good light, flat paper, fill the frame). On arrival scroll to the result and move focus to its heading. Calm, uncluttered, large readable type.
```

**Accept when:** a photographed letter produces a clean card with urgency, deadline + days-left and key terms; "Change language" re-renders without re-uploading.

---

## P6 — Read aloud + accessibility controls

```text
Add accessibility features:
1. "Read aloud" and "Stop" buttons in Section A, speaking in order: urgency, summary, explanation, what they want, amount/deadline/days-left. Use the browser Web Speech API (speechSynthesis) with a voice matching the selected language (en, ms-MY, zh-CN, ta-IN as available). Show the sentence being read as captions. If no matching voice exists, show a short friendly message and keep the captions; never fail silently. Expose speak(text, lang) as a single hook so a better voice can be plugged in later.
2. "Large text" toggle (about +25% size and spacing) and "High contrast" toggle (dark text on white, stronger borders and focus). Both persist for the session (sessionStorage), keyboard reachable, announced.
3. Verify: accessible names on all controls; aria-live announces status (reading, done, error); the result heading receives focus after analysis; no information depends on colour alone; prefers-reduced-motion disables transitions.
4. Add a visible skip link and make tab order match visual order.
Run a quick self-audit, fix the top issues, and report remaining gaps in one line.
```

**Accept when:** read-aloud works in English plus one other language on your demo device (or shows the fallback message with captions); both toggles work; full keyboard flow works.

---

## P7 — Feature 2: "Safe-to-Act Check & Plan"

```text
Implement Section B "Is it safe? What to do" (Feature 2) beneath Section A, per docs/README.md sections 6 and 8.

1. Authenticity verdict badge with icon + words (never colour alone), translated:
   - looks_consistent -> "No warning signs found in the text. Still, check it is real."
   - verify_first -> "Be careful. Check before you act."
   - high_risk -> "High scam risk. Do not pay, click, or share codes."
   Never write that a letter is "genuine" or "verified".
2. Red flags: each shows the flag, why it matters, and the exact quoted phrase in a quote style. Reassuring signs listed separately and calmly.
3. "How to check it is real": authenticity.how_to_verify plus a fixed translated reminder: look up the official website or phone number yourself; do not use contact details printed on the letter; real organisations do not ask for OTP/TAC or passwords.
4. Action plan: numbered steps from action_plan, large and readable, each with a tickable checkbox (session only).
5. "Add deadline to calendar" (only when deadline.iso exists): build a valid .ics entirely in the browser (VCALENDAR/VEVENT, all-day event on the deadline date, VALARMs 2 days and 1 day before, UID, DTSTAMP, SUMMARY "Faham: <short summary>", DESCRIPTION with what they want plus the verification reminder), escape text and fold lines to spec, download as faham-reminder.ics. If the date is ambiguous, say so in the description.
6. A Read aloud control for Section B reusing the speak() hook.
7. Do not name or invent any hotline, portal or phone number anywhere.

Test with the scam-style sample (expect high_risk with quoted flags) and the utility sample (expect an .ics that imports correctly into a calendar app).
```

**Accept when:** scam sample shows "High scam risk" with exact quotes; utility sample downloads a valid `.ics` with the right date and reminders.

---

## P8 — Samples, resilience, error states

```text
Make the app demo-proof.

1. Samples: create 3 fictional sample letters as images in public/samples (render from simple HTML or SVG to PNG; each watermarked "SAMPLE - FICTIONAL"; no real agency logos): (a) utility-bill-style reminder with a deadline and amount, (b) fine/notice-style letter, (c) scam-style message demanding urgent payment to a personal e-wallet via a shortened link, with an OTP request. Wire the "Try a sample" buttons to load them exactly like a user upload.
2. Saved sample results (serverless memory does not persist, so no in-memory cache): write a small script "npm run save-samples" that runs each sample through the real /api/analyze for each language (en, ms, zh, ta) and level and saves the real JSON outputs to public/samples/results/<sample>-<lang>-<level>.json. The frontend uses a saved result for built-in samples instantly with a small "Sample (saved result)" label, and falls back to a live call if the file is missing. Real user uploads are never saved. Run the script once now.
3. Errors: friendly, translated messages and a Retry button for network failure, timeout (25 s), invalid file type or too large, 429 busy ("Many people are using Faham, please try again in a moment"), 5xx, and unreadable document. No stack traces or raw model text in the UI.
4. Double-submit protection and a disabled state while loading. After 8 s show "Still reading, long letters take a little longer."
5. Server: confirm nothing uploaded is logged or written to disk and that GEMINI_API_KEY never appears in responses or logs.
6. "About & privacy" panel (in-page, translated, short and kind): what Faham does and who it is for, that nothing is stored, that it is AI and can make mistakes, not legal or financial advice, and that it cannot confirm who sent a letter.
```

**Accept when:** all three samples show instantly in all four languages; going offline shows a friendly retry; About panel exists.

---

## P9 — QA pass with the agent's browser (target 5:10 PM)

```text
Run a QA pass of the running app using the browser, at 360px mobile width and desktop.

1. Full flow in English with each of the 3 samples, then Bahasa Malaysia, Chinese and Tamil: correct output language, no layout breaks or truncation, Chinese/Tamil render properly.
2. Upload an angled and a low-contrast photo from public/samples; confirm graceful handling.
3. Keyboard-only run through the whole flow including Read aloud and the .ics download.
4. Large text and High contrast on every screen.
5. Empty submit, wrong file type, oversized file, pasted text only, changing language after a result.
6. Console: no errors. Network: no secret in any response.
7. Accessibility check (Lighthouse-style); fix issues rated serious.

Fix the top issues, prioritising anything that breaks Feature 1 or Feature 2 on the demo path. Do NOT add features. Reply with a table: issue, severity, fixed yes/no. Save 2-3 screenshots of the final result screen in docs/qa/.
```

**Accept when:** the demo path (sample + fresh photo + language switch + read-aloud + .ics) works with zero console errors.

---

## P10 — Final deploy (target 5:30 PM)

```text
Prepare the final deploy. Confirm: (1) .gitignore excludes .env; no key in tracked files or git history (grep for "AIza" and non-empty GEMINI_API_KEY=); (2) vercel.json and the /api functions are valid; (3) public/samples/results is committed; (4) the repo builds with zero build step. Commit everything with a clear message and tell me the exact push command. After I push, Vercel redeploys automatically. Then give me a 4-line live check: open /api/health, run a sample, run one fresh photo, test in an incognito window on my phone.
```

**Accept when:** the live URL in **incognito on your phone** runs a sample and a fresh photo successfully.
**You do:** push; confirm the GitHub repo is **Public**; confirm Vercel env vars are set for Production.

---

## P11 — Product README for judges (6:15 PM)

```text
Create the root README.md for the repository (do not overwrite docs/README.md). Short, professional, judge-friendly, under ~120 lines:
- Faham: name, tagline, one-paragraph problem.
- The two Key Features, worded exactly as in docs/README.md section 3.
- "Try it in 60 seconds": live URL placeholder [LIVE_URL] and steps using a built-in sample.
- Who it helps and how it scales (3 bullets, no invented statistics).
- Accessibility features list.
- Tech: Google Antigravity (built with), Gemini API (multimodal understanding + structured output), Vercel hosting; architecture in 5 lines.
- Privacy and responsible-AI notes (nothing stored, AI can be wrong, not legal/financial advice, cannot verify senders).
- Local setup: env vars, npm install, npm start; deploy notes.
- Known limitations (3-4 honest bullets).
No secrets, no fake badges.
```

**Accept when:** the root README exists; paste the real live URL into it and push; same URL in your submission text file.

---

## STRETCH prompts (only if everything above is green and it's before 5:15 PM)

### S1 — Better voices with Gemini TTS

```text
Add api/tts.js: POST { text, language } using a Gemini text-to-speech model (try "gemini-3.1-flash-tts-preview", fall back to "gemini-2.5-flash-preview-tts") and return playable audio (wrap raw PCM into WAV if needed). Update speak(text, lang) to use it only when the browser has no voice for the language. Do not store or log text. Keep a graceful fallback to captions so Read aloud never fails.
```

### S2 — Send to family

```text
Add a "Send to my family" button that opens a WhatsApp share link (wa.me with URL-encoded text) containing the one-line summary, deadline, urgency and the first two action steps in the selected language, plus "Explained by Faham". Include no contact details from the letter. Fall back to copy-to-clipboard.
```

### S3 — Ask a follow-up

```text
Add a small "Ask a question about this letter" box under the result. POST /api/ask with the question, the already-extracted result JSON (no re-upload), language and level. Answer in at most 3 short sentences using only information in the result; if unknown, say it is not stated in the letter. Same safety rules and friendly errors.
```

---

# PART D — EMERGENCY PROMPTS

### E1 — Bug fix

```text
Bug: <what I did> -> <what happened> -> <what I expected>. Console/network error: <paste>. Find the root cause in the smallest set of files, fix it without touching unrelated code, rerun the relevant flow, reply in at most 5 lines.
```

### E2 — Cut scope (use at 5:15 PM if behind)

```text
We are behind. Freeze all new features. Keep ONLY: photo/text input, analysis, Section A (Understand), Section B (verdict, red flags, action plan, .ics), four languages, error states. Remove or hide everything else. Make sure the demo path works end to end and the repo is push-ready.
```

### E3 — Model not found / quota / 429

```text
Analyze calls fail with <paste error>. Check which models exist for my API key by listing models from the API, update the fallback chain to available models only, add exponential backoff with jitter on 429/503, and make /api/health report the model actually used. Change nothing else.
```

### E4 — Vercel deploy or runtime failure

```text
Vercel deploy or runtime failed with: <paste error/log>. Diagnose (function format and ES module exports, vercel.json validity, maxDuration allowed for my plan, request body size, env vars set for Production, public/ served statically). Fix the cause with the smallest change and tell me exactly what to push or set in the dashboard. If maxDuration is the issue, lower it and reduce latency (smaller image, lowest thinking effort).
```

### E5 — Agent slow, looping or burning quota

```text
Stop. Summarise in 5 lines what is done and what is left. Then do only the single next smallest step, without re-reading the whole repo and without new dependencies.
```

---

# PART E — FINAL SUBMISSION CHECKLIST (6:15–6:50 PM)

| ☐ | Item | Level |
|---|---|---|
| ☐ | Live Vercel URL opens in **incognito on phone and laptop**; sample + fresh photo work | **MUST** (if you deploy) |
| ☐ | GitHub repo is **Public**; no `.env`/keys in files or history | **MUST** |
| ☐ | Demo video ≤ 5:00: fresh photo live, both key features, language switch, accessibility, URL at the end | **MUST** |
| ☐ | Video link set to Public/Unlisted/"Anyone with the link"; **tested in incognito** | **MUST** |
| ☐ | Form page 4 filled from README §12: video, link(s), Q3, Q4, Q5, technologies; tick "Send me a copy" | **MUST** |
| ☐ | Earlier form pages: track and Student ID if Student | **MUST** |
| ☐ | Root README has the live URL | OPTIONAL (recommended) |
| ☐ | Submitted by **6:45 PM** (form closes 7:00 PM) and confirmation email/screenshot saved | **MUST** |

**Ship it calm, not clever.**
