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
