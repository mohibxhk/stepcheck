// Best-effort in-memory limiter. On serverless it is per instance, which is enough
// to stop one person from burning the free Gemini quota by hammering the button.
const hits = new Map();

export function allow(key, limit = 8, windowMs = 60_000) {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return true;
}

export function clientKey(req) {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
}
