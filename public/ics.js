/* ics.js — RFC 5545 browser-side .ics calendar generator */

const encoder = new TextEncoder();

export function escapeIcsText(str) {
  return String(str ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

export function foldIcsLine(line) {
  const maxBytes = 75;
  if (encoder.encode(line).length <= maxBytes) return line;

  const chunks = [];
  let current = "";
  let currentBytes = 0;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    const limit = chunks.length === 0 ? maxBytes : maxBytes - 1; // leading space on continuation
    if (currentBytes + chBytes > limit && current.length > 0) {
      chunks.push(current);
      current = ch;
      currentBytes = chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current.length > 0) chunks.push(current);
  return chunks.join("\r\n ");
}

function nextDayCompact(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return (
    String(dt.getUTCFullYear()).padStart(4, "0") +
    String(dt.getUTCMonth() + 1).padStart(2, "0") +
    String(dt.getUTCDate()).padStart(2, "0")
  );
}

function formatUtcStamp(date) {
  return (
    String(date.getUTCFullYear()).padStart(4, "0") +
    String(date.getUTCMonth() + 1).padStart(2, "0") +
    String(date.getUTCDate()).padStart(2, "0") +
    "T" +
    String(date.getUTCHours()).padStart(2, "0") +
    String(date.getUTCMinutes()).padStart(2, "0") +
    String(date.getUTCSeconds()).padStart(2, "0") +
    "Z"
  );
}

export function buildIcsContent({
  summary,
  deadlineIso,
  whatTheyWant = [],
  verifyReminder = "",
  ambiguous = false,
  ambiguousNote = "",
  now = new Date(),
}) {
  const dtStart = deadlineIso.replace(/-/g, "");
  const dtEnd = nextDayCompact(deadlineIso);
  const dtStamp = formatUtcStamp(now);
  const uid = `faham-${dtStart}-${now.getTime()}-${Math.random().toString(36).slice(2, 8)}@faham`;

  const descParts = [];
  if (whatTheyWant.length) {
    descParts.push(whatTheyWant.map((item) => `- ${item}`).join("\n"));
  }
  if (ambiguous && ambiguousNote) {
    descParts.push(ambiguousNote);
  }
  if (verifyReminder) {
    descParts.push(verifyReminder);
  }

  const shortSummary = `Faham: ${String(summary || "Letter deadline").trim()}`;
  const rawLines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Faham//Deadline Reminder//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;VALUE=DATE:${dtStart}`,
    `DTEND;VALUE=DATE:${dtEnd}`,
    `SUMMARY:${escapeIcsText(shortSummary)}`,
    `DESCRIPTION:${escapeIcsText(descParts.join("\n\n"))}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(`${shortSummary} (2 days left)`)}`,
    "TRIGGER:-P2D",
    "END:VALARM",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(`${shortSummary} (1 day left)`)}`,
    "TRIGGER:-P1D",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return rawLines.map(foldIcsLine).join("\r\n") + "\r\n";
}
