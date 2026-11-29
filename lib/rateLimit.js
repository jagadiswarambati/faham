const WINDOW_MS = 60_000;
const MAX_REQUESTS = 20;
const MAX_TRACKED_IPS = 1000;

const buckets = new Map();

function extractClientIp(req) {
  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return String(forwarded[0]).split(",")[0].trim();
  }
  return req.socket?.remoteAddress || req.ip || "unknown";
}

function pruneExpired(now) {
  for (const [ip, entry] of buckets.entries()) {
    if (entry.resetAt <= now) {
      buckets.delete(ip);
    }
  }
}

export function checkRateLimit(req) {
  const now = Date.now();
  if (buckets.size > MAX_TRACKED_IPS) {
    pruneExpired(now);
  }

  const ip = extractClientIp(req);
  const current = buckets.get(ip);

  if (!current || current.resetAt <= now) {
    buckets.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true };
  }

  if (current.count >= MAX_REQUESTS) {
    const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  current.count += 1;
  return { allowed: true };
}
