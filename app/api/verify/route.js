import { generateJson, AiUnavailable } from '@/lib/gemini';
import { VERIFY_SYSTEM, VERIFY_SCHEMA, verifyUserPrompt } from '@/lib/prompts';
import { SAMPLE_RESULTS, normaliseMath } from '@/lib/samples';
import { allow, clientKey } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const maxDuration = 30;

const field = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function POST(req) {
  if (!allow(clientKey(req), 20)) {
    return Response.json({ error: 'Too many tries in a minute. Take a breath and try again.' }, { status: 429 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const input = {
    problem: field(body.problem, 400),
    previousStep: field(body.previousStep, 300),
    wrongStep: field(body.wrongStep, 300),
    correctedStep: field(body.correctedStep, 300),
    attempt: field(body.attempt, 300),
  };
  if (!input.attempt || !input.wrongStep) {
    return Response.json({ error: 'Write your new version of the step first.' }, { status: 400 });
  }
  const sample = typeof body.sampleId === 'string' ? SAMPLE_RESULTS[body.sampleId] : null;

  try {
    const { json, model } = await generateJson({
      system: VERIFY_SYSTEM,
      parts: [{ text: verifyUserPrompt(input) }],
      schema: VERIFY_SCHEMA,
      timeoutMs: 25000,
    });
    return Response.json({
      mode: 'live',
      model,
      correct: json.correct === true,
      feedback: field(json.feedback, 400),
    });
  } catch (e) {
    if (!(e instanceof AiUnavailable)) throw e;
    if (sample) {
      // Offline check for the built-in samples only: compare against known good rewrites.
      const correct = sample.acceptedFixes.some((f) => normaliseMath(f) === normaliseMath(input.attempt));
      return Response.json({
        mode: 'offline',
        correct,
        feedback: correct
          ? 'That fixes it. Now carry the corrected step through the rest of your working.'
          : 'Not quite yet. Look at hint 2 again and try once more.',
      });
    }
    return Response.json({ error: 'The AI service is busy right now. Try again in a few seconds.' }, { status: 503 });
  }
}
