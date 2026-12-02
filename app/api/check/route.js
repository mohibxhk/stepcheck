import { generateJson, AiUnavailable } from '@/lib/gemini';
import { CHECK_SYSTEM, CHECK_SCHEMA, checkUserPrompt, cleanResult } from '@/lib/prompts';
import { SAMPLE_RESULTS } from '@/lib/samples';
import { allow, clientKey } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const maxDuration = 60;

const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const MAX_BASE64 = 5_500_000; // about 4 MB of image, under Vercel's 4.5 MB body limit

export async function POST(req) {
  if (!allow(clientKey(req))) {
    return Response.json({ error: 'Too many checks in a minute. Wait a moment and try again.' }, { status: 429 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const question = typeof body.question === 'string' ? body.question.trim().slice(0, 500) : '';
  const text = typeof body.text === 'string' ? body.text.trim().slice(0, 4000) : '';
  const sampleId = typeof body.sampleId === 'string' && SAMPLE_RESULTS[body.sampleId] ? body.sampleId : null;

  const parts = [];
  if (body.image) {
    const m = typeof body.image === 'string' && body.image.match(DATA_URL);
    if (!m) return Response.json({ error: 'Please upload a JPG, PNG or WebP image.' }, { status: 400 });
    if (m[2].length > MAX_BASE64) return Response.json({ error: 'That image is too large. Try a smaller photo.' }, { status: 413 });
    parts.push({ inlineData: { mimeType: m[1], data: m[2] } });
  } else if (!text) {
    return Response.json({ error: 'Add a photo of your working, or type your steps.' }, { status: 400 });
  }
  parts.push({ text: checkUserPrompt({ question, text: body.image ? '' : text }) });

  try {
    const { json, model } = await generateJson({ system: CHECK_SYSTEM, parts, schema: CHECK_SCHEMA });
    return Response.json({ mode: 'live', model, result: cleanResult(json) });
  } catch (e) {
    if (!(e instanceof AiUnavailable)) throw e;
    console.warn('[check] AI unavailable:', e.message);
    if (sampleId) {
      return Response.json({
        mode: 'offline',
        reason: e.status === 0 ? 'not_configured' : 'unavailable',
        result: cleanResult(SAMPLE_RESULTS[sampleId].result),
      });
    }
    const error = e.status === 0 || [400, 401, 403].includes(e.status)
      ? 'The AI is not set up correctly on this server right now. You can still try the three sample solutions.'
      : 'The AI service is busy right now (free tier limit). Wait 30 seconds and try again, or try a sample.';
    return Response.json({ error }, { status: 503 });
  }
}
