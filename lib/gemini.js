// Minimal Gemini REST client. Runs on the server only, so the API key never reaches the browser.
const API = 'https://generativelanguage.googleapis.com/v1beta/models';

export class AiUnavailable extends Error {
  constructor(message, status = 0) {
    super(message);
    this.status = status; // 0 = not configured, otherwise HTTP-ish status
  }
}

const RETRYABLE = [404, 429, 500, 502, 503, 504];
let discoveredModel = null;

function modelChain() {
  const primary = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const fallbacks = (process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.6-flash')
    .split(',').map((m) => m.trim());
  return [primary, ...fallbacks, discoveredModel].filter((m, i, a) => m && a.indexOf(m) === i);
}

async function callModel(model, key, { system, parts, schema, temperature, timeoutMs }) {
  let res;
  try {
    res = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts }],
        generationConfig: { temperature, responseMimeType: 'application/json', responseSchema: schema },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    throw new AiUnavailable(`${model}: network or timeout (${e.name})`, 504);
  }
  if (!res.ok) {
    // Log the status only. Never log headers (they hold the key).
    let reason = '';
    try {
      const body = await res.json();
      reason = [body.error?.status, body.error?.message].filter(Boolean).join(': ').slice(0, 300);
    } catch {}
    console.warn(`[gemini] ${model} responded ${res.status} ${reason}`);
    throw new AiUnavailable(`${model}: HTTP ${res.status} ${reason}`, res.status);
  }
  const data = await res.json();
  const text = (data.candidates?.[0]?.content?.parts || [])
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('');
  if (!text) throw new AiUnavailable(`${model}: empty response (${data.candidates?.[0]?.finishReason || 'unknown'})`, 502);
  try {
    return { json: JSON.parse(text), model };
  } catch {
    throw new AiUnavailable(`${model}: response was not valid JSON`, 502);
  }
}

// Model names get retired over time. If all configured names 404, ask the API which Flash models exist.
async function discoverFlashModel(key) {
  try {
    const res = await fetch(`${API}?pageSize=200`, { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const { models = [] } = await res.json();
    const names = models
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''))
      .filter((n) => /flash/.test(n) && !/(image|tts|live|audio|embedding|preview|exp|omni|transcribe|robotics)/.test(n));
    names.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    return names[0] || null;
  } catch {
    return null;
  }
}

/**
 * Ask Gemini for structured JSON. Tries the primary model, then a lighter
 * fallback model if the first one is rate limited, overloaded or retired.
 */
export async function generateJson({ system, parts, schema, temperature = 0.2, timeoutMs = 45000 }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiUnavailable('GEMINI_API_KEY is not set', 0);
  const opts = { system, parts, schema, temperature, timeoutMs };

  let lastError = new AiUnavailable('No model available', 503);
  let all404 = true;
  // Stay inside the serverless time limit across all attempts.
  const deadline = Date.now() + Math.min(timeoutMs, 52000);
  for (const model of modelChain()) {
    const left = deadline - Date.now();
    if (left < 4000) break;
    try {
      return await callModel(model, key, { ...opts, timeoutMs: left });
    } catch (e) {
      lastError = e;
      if (e.status !== 404) all404 = false;
      if (!RETRYABLE.includes(e.status)) throw e; // 400/401/403: bad key or request, fallback would fail too
    }
  }
  if (all404 && !discoveredModel) {
    discoveredModel = await discoverFlashModel(key);
    if (discoveredModel) {
      console.warn(`[gemini] configured models not found, using ${discoveredModel}`);
      const left = deadline - Date.now();
      if (left >= 4000) return callModel(discoveredModel, key, { ...opts, timeoutMs: left });
    }
  }
  throw lastError;
}
