# Faham — understand any official letter, in your own language

> *Faham* is Malay for "understand".
> **Road-To-DevFest George Town 2026 Buildathon — master plan, product spec and submission kit (v2).**
> Built with a personal Antigravity account · hosted on GitHub (public repo) + Vercel · checked against the official handbook and the live submission form.

**Tagline:** Snap a photo of a confusing letter, bill or notice. Get what it says, how urgent it is, whether it looks safe, and exactly what to do next, in English, Bahasa Malaysia, 中文 or தமிழ், read aloud if you want.

---

## 0. How to use these two files

1. Put both files in the repo under `docs/` (`docs/README.md`, `docs/prompts.md`). They are planning documents, not app code. **Write no application code before the 2:30 PM build window opens** (handbook: all core logic and UI must be built inside the 4-hour window).
2. Finish the short checklist at the top of `prompts.md`.
3. At 2:30 PM paste prompts **P0 → P11** into Antigravity one at a time. Each has an "Accept when" test.
4. P0 turns this document into an always-on `AGENTS.md`, so the agent builds exactly this spec.
5. P11 writes the final root `README.md` for judges. This strategy file stays in `docs/`.

Times are event time (Malaysia, UTC+8). Convert to your own time zone if you are not in Penang.

---

## 1. Winning thesis

Scoring: **Key Features 40% · Problem & Impact 30% · Uniqueness 30%.** Judges grade only the 1–2 features you declare, mainly through the demo video.

- **A problem every judge has seen:** a parent, grandparent, helper or neighbour confused by an official letter.
- **Two features, bulletproof.** Everything else is polish that serves them.
- **Accessibility you can see on screen**, because the rubric asks about disabilities: large text, high contrast, read-aloud, four languages, three-step flow.
- **Different from the handbook examples** (receipt parser, social-media kit, scam detector). Faham sits beside the scam detector but is broader and kinder: *understand → verify → act.*
- **Reliability over ambition.** A link that works every time and a video that analyses a **fresh real photo live** beat a bigger half-working app.

---

## 2. Problem, users, impact (30%)

**Problem.** Official letters, bills and notices (tax, utilities, fines, bank, hospital, council, landlord) use formal language that many people struggle to read, often in a language that isn't their strongest. Missing a deadline can mean a penalty, yet scammers imitate official letters, so people are afraid to ignore a letter and afraid to act on it.

**Stable user groups:** (1) seniors and the family who help them; (2) migrant workers, expats and students; (3) community helpers: NGOs, clinics, ward offices.

**Context:** Penang is multilingual (BM, English, Mandarin, Tamil), so per-user language switching fits naturally.

**Scale story (no hype):** no accounts, nothing stored, low-cost Flash-class model, serverless hosting → tiny marginal cost per letter. New languages and document types change prompts and UI strings, not architecture. Next: community-centre kiosks, a WhatsApp front door, a B2B mode for banks, councils and clinics that want to send clearer letters.

> **Never invent statistics.** If you want a number in the pitch, cite an official source or leave it out.

---

## 3. The two declared Key Features

**Key Feature 1 — Snap & Understand.** Upload or photograph any letter, bill or notice (or paste its text). Faham returns, in the chosen language (EN / BM / 中文 / தமிழ்) and reading level, a plain-language card: who sent it, what it says, what they want, amount and deadline with days left, what happens if ignored, key terms explained, and a Green / Amber / Red urgency rating. **Read aloud** speaks the result.

**Key Feature 2 — Safe-to-Act Check & Plan.** For the same letter: an authenticity verdict with red flags quoted from the letter plus reassuring signs, a numbered action plan, how to verify through an official channel the user looks up themselves, and a one-tap **calendar reminder (.ics)** for the deadline.

Everything else (language toggle, samples, large-text mode, About panel) exists only to make these two shine.

---

## 4. Rubric → evidence map

| Criterion | Weight | What we build | What the judge sees |
|---|---|---|---|
| Problem & Impact | 30% | Named user groups, multilingual context, scale story, nothing stored | 25-second opening in the video; "Who it's for" on the About panel |
| Key Features | 40% | Two features only, schema-validated output, retry + model fallback, tested on fresh photos | Live upload of a **new** photo in the video; live link that works in incognito; no dead buttons |
| UX / disability (inside 40%) | | 3-step flow, 18px+ text, Large-text and High-contrast toggles, keyboard + screen-reader labels, read-aloud, colour never the only signal | Toggles shown on screen; read-aloud with captions |
| Uniqueness | 30% | Understand → Verify → Act in one flow; Tamil + Chinese + BM + EN; deadline-to-calendar; honest "can't verify, here's how" stance | 20-second "why it's different" beat |

---

## 5. Scope control

**MUST (by 5:15 PM):** photo/text input → analysis → Feature 1 card → Feature 2 (verdict, flags, plan, .ics) → 4 languages → public GitHub repo.
**SHOULD (by 5:45 PM):** Vercel live URL, read-aloud, Large-text/High-contrast toggles, 3 samples with saved real results, friendly error states, About/privacy panel.
**STRETCH (only if all green):** Gemini TTS voices; "Send to family" WhatsApp link; follow-up question box.
**NEVER:** accounts, databases, history, admin pages, payments, native app, extra features.

---

## 6. UX and accessibility spec

**One page, three states:**
1. **Add your letter:** big buttons Take photo · Upload file · Paste text; language buttons; reading level (Simple / Very simple); "Try a sample" row.
2. **Reading…:** calm status ("Reading your letter…"), Cancel, friendly retry after timeout.
3. **Result**, two sections matching the two features:
   - **A · Understand:** urgency banner (icon + word + colour), one-line summary, plain explanation, "What they want from you", amount/deadline/days-left, "If you ignore it", up to 4 key terms, collapsible "What I read from your letter", **Read aloud**.
   - **B · Is it safe? What to do:** verdict badge, quoted red flags, reassuring signs, "How to check it's real", numbered action steps (tickable), **Add deadline to calendar**.

**Accessibility (must be demonstrable):** base font ≥ 18px; buttons ≥ 48px; WCAG AA contrast; **Large text** and **High contrast** toggles; icon + text + colour for urgency and verdict; real `<button>`/`<label>`; `aria-live` status; visible focus; full keyboard use; `lang` follows chosen language; respects `prefers-reduced-motion`; mobile-first (360px); no login.

**Look:** calm and trustworthy. Off-white background, deep teal primary, amber/red only for warnings, system font stack with good CJK and Tamil fallbacks. No decorative clutter.

---

## 7. Architecture (built for Vercel from the start)

**Stack:** plain HTML/CSS/JS frontend (no bundler) + Node 22 serverless functions + `@google/genai`. One repo, deployable from GitHub to Vercel with no build step.

```
repo/
  AGENTS.md              ← created by P0
  docs/README.md  docs/prompts.md
  api/health.js          ← GET  { ok, model, time }
  api/analyze.js         ← POST JSON → analysis JSON
  lib/                   ← gemini client + fallback, schema + validator, prompt, rateLimit
  public/                ← index.html, app.css, app.js, i18n.js, samples/ (images + saved results)
  server.js              ← local dev only: runs the same handlers with Express (npm start)
  vercel.json  package.json  .gitignore  .env.example
```

**Request (JSON, not multipart, because serverless body limits are small):**
`POST /api/analyze` `{ image_base64?, mime_type?, text?, language: en|ms|zh|ta, level: simple|very_simple, today: YYYY-MM-DD }`.
The browser downscales photos to ≤ 1600px JPEG (~0.85) before upload. Allowed: JPEG/PNG/WebP images, or pasted text. PDF only if small (≤ 3 MB) — otherwise ask the user to photograph or paste. Server rejects bodies over ~4 MB with a friendly message.

**Gemini usage**
- Runtime model from `GEMINI_MODEL`, default **`gemini-3.6-flash`** (listed stable on ai.google.dev on Nov 29, 2026) with fallbacks `gemini-3.5-flash`, then `gemini-2.5-flash`. On "model not found" it moves to the next; `/api/health` reports the live one.
- JSON mime type + response schema, validated server-side; one retry on invalid output; never show raw model text.
- One call per letter, short output; low thinking effort if the SDK exposes it (never pass parameters the model rejects).
- Malaysian dates are usually DD/MM/YYYY. The model returns ISO date + an `ambiguous` flag. **Days-left is computed in browser code, never by the model.**

**Response fields:** `is_readable_document`, `doc_type`, `sender{name, claimed_contact}`, `summary_one_line`, `plain_explanation`, `what_they_want[]`, `amount{value,currency,label}|null`, `deadline{iso,text,ambiguous}|null`, `consequence_if_ignored`, `urgency{level: green|amber|red, reason}`, `key_terms[≤4]{term,meaning}`, `authenticity{verdict: looks_consistent|verify_first|high_risk, red_flags[]{flag,why,quote}, reassuring_signs[], how_to_verify}`, `action_plan[3–6]{step,detail}`, `extracted_text_preview`, `notes_for_user`. Anything not in the letter is `null` or "not stated".

**Serverless realities (handled in prompts):**
- Set `maxDuration` for `api/analyze.js` in `vercel.json` (try 30 s; if Vercel rejects it for your plan, lower it and use the lowest thinking effort).
- In-memory rate limiting is best-effort only on serverless; keep it simple and rely on body-size limits.
- **Sample results are saved JSON files** in `public/samples/results/` (real outputs captured once), not an in-memory cache, because serverless memory doesn't persist.

**Secrets:** `GEMINI_API_KEY` only in local `.env` and Vercel Environment Variables. Never in git. If a key ever lands in git history, rotate it immediately.

---

## 8. Authenticity check design (Feature 2) — honest by construction

The model cannot truly verify a sender, so Faham **never says "genuine"**. Verdicts:
- **Looks consistent:** no red flags found *in the text*; still verify through an official channel.
- **Verify first:** one or more warning signs.
- **High scam risk:** several strong signs. Do not pay, click or share codes.

**Signals (each flag quotes evidence):** threats or extreme urgency; payment to personal accounts, e-wallets, crypto, gift cards, shortened links or QR codes; requests for OTP/TAC, passwords, full card or IC numbers; sender-name vs contact-channel mismatch; generic greeting with odd wording; inconsistent amounts or references; instructions to keep it secret or not to call the official line.

**Always-on copy:** "Faham helps you understand a letter. It is not legal or financial advice and cannot confirm who sent it. Check using a website or phone number you look up yourself."

> **Do not put any hotline or portal name in the UI unless you have verified it yourself on an official government site.** The agent must never invent phone numbers.

---

## 9. Privacy and ethics (say it in the video)

No accounts, no database, no analytics. Uploads are processed in memory, not stored or logged. Sample letters are **clearly fictional** and watermarked "SAMPLE – FICTIONAL", with no real agency logos. No real people's letters in the demo. The About panel discloses that it is AI and can be wrong.

---

## 10. Four-hour battle plan (window 2:30–6:30 PM; form closes 7:00 PM)

| Clock | Goal | Prompt |
|---|---|---|
| Before 2:30 | Short checklist done, Gemini API key ready, Antigravity logged in, fictional test letters photographed | checklist |
| 2:30–2:50 | Rules file + scaffold running locally | P0, P1 |
| 2:50–3:20 | Analyze function working (text, then image) | P2 |
| 3:20–3:40 | **First deploy:** public GitHub repo + Vercel live (de-risk early) | P3 |
| 3:40–4:20 | Input screen + Feature 1 result UI | P4, P5 |
| 4:20–4:50 | Feature 2: verdict, flags, plan, .ics | P7 |
| 4:50–5:10 | Read-aloud, accessibility toggles, samples, error states | P6, P8 |
| 5:10–5:30 | QA pass, fix top bugs. **Feature freeze 5:15** | P9 |
| 5:30–5:45 | Final deploy; test incognito + phone | P10 |
| 5:45–6:15 | Record demo (≤ 5 min), upload, test link in incognito | video |
| 6:15–6:30 | Root README, fill the form | P11 |
| 6:30–6:50 | Submit. **Target 6:45 PM.** | form |

---

## 11. Demo video script (max 5:00, aim 3:45)

Record the real app. AI voiceover is allowed if the app visibly works.

| Time | Beat | On screen |
|---|---|---|
| 0:00–0:25 | **Hook:** "My grandmother gets a letter. She can't tell if it's a bill, a fine or a scam." | Fictional letter photo → Faham |
| 0:25–1:45 | **Feature 1:** upload a *fresh, slightly messy* photo → result in English → switch to Tamil or BM → Read aloud (with captions) | Uncut full flow; days-left visible |
| 1:45–3:00 | **Feature 2:** scam-style letter → "High scam risk" with quoted flags → "How to check it's real" → bill-style letter → "Looks consistent, still verify" → Add to calendar | Show the .ics opening in a calendar |
| 3:00–3:30 | **Accessibility:** Large text, High contrast, keyboard, mobile view | Quick toggles |
| 3:30–4:00 | **Impact + tech + next:** who it helps, nothing stored, built with Antigravity + Gemini, what's next | About panel |
| 4:00–4:15 | Close with the live URL / repo on screen | URL |

Tips: 1080p; capture system audio *or* rely on captions for read-aloud; rehearse once; keep a backup recording; host as Public/Unlisted YouTube or Drive "Anyone with the link"; **open the link in incognito** before submitting.

---

## 12. Submission kit — the form (page 4 of 4), ready to paste

*Form notes: Q1 video and Q3–Q6 are required. Q2 (link) is marked **optional** on the form. The form's text says "6-hour sprint" but the handbook says 4 hours; follow the handbook. Make the GitHub repo and any link **Public** and test in incognito.*

**Q1 · Demonstration Video:** `[VIDEO_URL]` (Public/Unlisted YouTube, or Drive "Anyone with the link can view")

**Q2 · Project link:** `[LIVE_URL]` (Vercel) · repo: `[GITHUB_URL]` (public)

**Q3 · Problem Statement**

> Official letters, bills and notices (tax, utilities, fines, bank, hospital, council, landlord) are written in formal language that many people struggle to read, often in a language that is not their strongest. In multilingual places like Penang, seniors, migrant workers, expats and students regularly face documents they cannot confidently understand. Missing a deadline can mean penalties, but acting on the wrong message can be worse, because scammers imitate official letters with threats and urgent payment demands. People end up paralysed: afraid to ignore a letter and afraid to act on it.
>
> Most help today means asking a relative, neighbour or community helper, who may not be available. Our users are seniors and the family members who help them, migrant workers and expats, and community helpers such as NGOs, clinics and ward offices who answer these questions all day. Faham gives them an instant, private, multilingual first answer: what the letter says, how urgent it is, whether it shows warning signs, and what to do next.

**Q4 · Solution & 1–2 Key Features**

> Faham ("understand" in Malay) is a web app. The user photographs, uploads or pastes a letter, picks a language (English, Bahasa Malaysia, 中文, தமிழ்) and a reading level, and gets a result in seconds. It uses the Gemini API's multimodal understanding with structured JSON output validated on the server, so the interface never shows raw model text. The API key stays on the server and nothing is stored: files are processed in memory only. Built with Google Antigravity; code on GitHub, hosted on Vercel.
>
> **Key Feature 1 — Snap & Understand.** Upload or photograph any letter, bill or notice. Faham returns a plain-language card: who sent it, what it says, what they want, amount and deadline with days left, what happens if ignored, key terms explained, and a Green/Amber/Red urgency rating. A Read aloud button speaks the result, and a collapsible "what I read from your letter" panel lets users check the AI read it correctly.
>
> **Key Feature 2 — Safe-to-Act Check & Plan.** For the same letter, Faham gives an authenticity verdict (looks consistent / verify first / high scam risk) with red flags quoted from the letter and reassuring signs. It never claims a letter is "genuine" and tells users to verify through an official channel they look up themselves. It also gives a numbered action plan and a one-tap calendar reminder (.ics) for the deadline.
>
> **Test in 60 seconds:** open the link, tap a built-in sample (or upload your own photo), pick a language, read the result, scroll to "Is it safe? What to do", and tap "Add deadline to calendar". Try the scam-style sample to see the high-risk verdict with quoted red flags.

**Q5 · Uniqueness**

> Faham is not a chatbot or a template. It follows one flow: understand, then verify, then act. It covers four languages, including Tamil and Chinese, with a "very simple" reading level for people who need the plainest wording. Accessibility is built in from the start: large text and high contrast toggles, read-aloud with captions, keyboard and screen-reader support, and a three-step mobile-first flow with no login. It is honest about its limits: it cannot confirm who sent a letter, so it shows evidence-based red flags and tells people how to verify safely. Days-left and the calendar file are computed in code, not by the AI, which keeps deadlines reliable.

**Q6 · Technologies (tick only what you truly used):** ☑ Google Antigravity · ☑ Gemini API · ☐ Google AI Studio (tick only if you created your API key or built/published there) · ☐ Google Cloud Platform (leave unticked on Vercel) · ☐ Firebase · ☐ others.
Also tick **"Send me a copy of my responses."**

*Edit Q3–Q5 to match what actually ships. If you cut a feature, cut its sentence. Judges grade what they can test.*

---

## 13. Risk register and fallbacks

| Risk | Mitigation |
|---|---|
| Personal Antigravity quota runs out | Keep prompts short; "read only files you need" is in the rules; use the Flash-tier model; **fallback:** continue the same prompts in Google AI Studio Build mode (allowed by the rules) |
| Gemini free-tier rate limit / 429 | Backoff + retry; model fallback chain; saved sample results for the demo; space out takes; optional second API key |
| Model name 404 | Fallback list; `/api/health` shows the live model; E3 prompt |
| Vercel function timeout | `maxDuration` in `vercel.json`; downscale images; low thinking effort; E4 prompt |
| Request too large on Vercel | Client-side downscale to ≤ 1600px; server rejects > ~4 MB politely |
| Read-aloud voice missing for Tamil/BM on the demo device | Test at 4:50 PM; captions always shown; stretch S1 |
| Messy photo fails | Retake hints; downscale + contrast tolerance; use the sample results as backup in the video only *after* showing a live success |
| Secrets leaked in git | `.gitignore`, grep check in P10, rotate key if leaked |
| Scope creep | Feature freeze 5:15 PM; NEVER list |
| "Pre-built code" concern | No app code before 2:30 PM; commit early and often |

---

## 14. Handbook and form cross-check

**Confirmed:** solo only, 1 submission · Open Topic · built with AI Studio and/or Antigravity · core logic and UI built inside the 4-hour window · judged on 1–2 declared features · demo ≤ 5 min, public/unlisted, AI voiceover allowed if the real app is shown · submission closes **7:00 PM Nov 29** · results by Dec 19 at the latest · prize is a Google AI Pro 3-month voucher.

**Where the handbook is inconsistent, and what this plan does:**
1. **Deployment.** One page says a Cloud Run URL is mandatory; the FAQ and the actual form say a link is optional and accept "live deployed URL, AI Studio link, or public GitHub repo". → Public GitHub repo is the baseline; Vercel is the recommended extra. If a judge wanted Cloud Run specifically, the form's own wording is your defence.
2. **Credits.** Not required by the rules; they only protect your personal quota. You are using your personal account, so the credit, billing and Cloud steps are dropped from this plan.
3. **Model names** differ between handbook pages. Use whatever Flash-tier option your Antigravity model picker shows. The *runtime* model your app calls is separate (§7).
4. **"6-hour sprint"** appears on the form; the handbook says 4 hours.

**Student track:** choose your real role on the earlier form pages; Student requires Student ID upload (and a 2026 portal/timetable screenshot if the ID has no expiry date).

---

## 15. Sources checked (Nov 29, 2026)

- Road-To-DevFest George Town 2026 Buildathon Handbook (uploaded PDF) and the project submission form (page 4).
- Gemini API model list: https://ai.google.dev/gemini-api/docs/models (`gemini-3.6-flash`, `gemini-3.5-flash`, `gemini-2.5-flash`, TTS previews).
- Google AI Studio Build mode: https://ai.google.dev/gemini-api/docs/aistudio-build-mode.
- Antigravity rules: https://antigravity.google/docs/rules.md (`AGENTS.md` at repo root is always-on).

*Vercel plan limits (function duration, body size) and Antigravity labels change. If the screen disagrees with this file, trust the screen.*
#   f a h a m  
 