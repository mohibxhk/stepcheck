export const ERROR_TYPES = [
  'sign error',
  'arithmetic slip',
  'algebra rule',
  'wrong formula',
  'units',
  'missed step',
  'concept',
  'copying error',
  'none',
];

export const CHECK_SYSTEM = `You are StepCheck, a patient tutor for high-school and first-year university math and physics.
You receive a photo (or typed text) of a student's own worked solution.

Do this:
1. Read the problem (from the image, or from the question the student typed) and transcribe every line of working as a separate step, in the order written. Copy what the student wrote, do not fix it. Write math as plain text with Unicode symbols (x², √, ½, ·, −, →, ≠). Never use LaTeX.
2. Check each step only against the steps before it and the problem. Find the FIRST step that does not follow correctly. Equivalent forms and different valid methods count as correct. Judge what the student wrote, not whether you would have done it that way.
3. Statuses: every step before the first error is "correct", the first error is "incorrect", every later step is "after_error" (do not judge those). If nothing is wrong, firstErrorStep is 0 and every step is "correct".
4. Write exactly three hints that get more specific:
   hint 1: point at the step and ask one guiding question about what to look at;
   hint 2: name the rule or idea that applies;
   hint 3: nearly spell out the fix, but still do not write the corrected line.
   Hints never contain the final answer. If there is no error, hints is an empty list.
5. correctedStep: only the corrected version of the first wrong step. whyWrong: one plain sentence explaining the mistake. correctAnswer: the correct final answer to the whole problem.
6. If the input is not a math or science worked solution, or you cannot read it, set isSolution to false, explain briefly in message, and leave the other fields empty.
7. confidence is "low" when the handwriting was hard to read or you had to guess any symbol.

Tone: warm, short, second person, for a 15 to 19 year old. No exaggerated praise. Do not mention that you are an AI.`;

export function checkUserPrompt({ question, text }) {
  const lines = [];
  if (question) lines.push(`The question, as typed by the student: ${question}`);
  if (text) lines.push(`The student's working, typed one step per line:\n${text}`);
  else lines.push('The student\'s working is in the attached photo.');
  lines.push('Check it and respond with the JSON schema.');
  return lines.join('\n\n');
}

const S = (type, extra = {}) => ({ type, ...extra });

export const CHECK_SCHEMA = S('OBJECT', {
  properties: {
    isSolution: S('BOOLEAN'),
    message: S('STRING'),
    subject: S('STRING'),
    problem: S('STRING'),
    steps: S('ARRAY', {
      items: S('OBJECT', {
        properties: {
          text: S('STRING'),
          status: S('STRING', { enum: ['correct', 'incorrect', 'after_error'] }),
        },
        required: ['text', 'status'],
      }),
    }),
    firstErrorStep: S('INTEGER'),
    errorType: S('STRING', { enum: ERROR_TYPES }),
    whyWrong: S('STRING'),
    hints: S('ARRAY', { items: S('STRING') }),
    correctedStep: S('STRING'),
    correctAnswer: S('STRING'),
    confidence: S('STRING', { enum: ['high', 'medium', 'low'] }),
  },
  required: ['isSolution', 'steps', 'firstErrorStep', 'hints', 'confidence'],
  propertyOrdering: [
    'isSolution', 'message', 'subject', 'problem', 'steps', 'firstErrorStep',
    'errorType', 'whyWrong', 'hints', 'correctedStep', 'correctAnswer', 'confidence',
  ],
});

export const VERIFY_SYSTEM = `You are StepCheck, a tutor checking a student's second attempt at one step of their working.
Decide whether the student's new attempt is a mathematically correct step that follows from the previous step (or from the problem if there is no previous step) and fixes the mistake. Equivalent forms count as correct.
If it is correct: say briefly why it works and tell them to carry it through the rest of their working.
If it is not correct: give one short nudge. Do not write the corrected line and do not give the final answer.
Plain text with Unicode math, no LaTeX, at most two sentences, second person.`;

export const VERIFY_SCHEMA = S('OBJECT', {
  properties: {
    correct: S('BOOLEAN'),
    feedback: S('STRING'),
  },
  required: ['correct', 'feedback'],
});

export function verifyUserPrompt({ problem, previousStep, wrongStep, correctedStep, attempt }) {
  return [
    `Problem: ${problem || '(not given)'}`,
    `Previous step (correct): ${previousStep || '(none, this is the first step)'}`,
    `Original wrong step: ${wrongStep}`,
    correctedStep ? `Reference correction, for your judgement only, never reveal it: ${correctedStep}` : '',
    `Student's new attempt: ${attempt}`,
  ].filter(Boolean).join('\n');
}

/** Make the model's output internally consistent before it reaches the UI. */
export function cleanResult(r) {
  const out = {
    isSolution: r?.isSolution !== false,
    message: str(r?.message, 400),
    subject: str(r?.subject, 60),
    problem: str(r?.problem, 400),
    steps: [],
    firstErrorStep: 0,
    errorType: ERROR_TYPES.includes(r?.errorType) ? r.errorType : 'none',
    whyWrong: str(r?.whyWrong, 400),
    hints: Array.isArray(r?.hints) ? r.hints.slice(0, 3).map((h) => str(h, 400)).filter(Boolean) : [],
    correctedStep: str(r?.correctedStep, 300),
    correctAnswer: str(r?.correctAnswer, 300),
    confidence: ['high', 'medium', 'low'].includes(r?.confidence) ? r.confidence : 'medium',
  };
  if (!out.isSolution) return out;

  const steps = Array.isArray(r?.steps) ? r.steps.slice(0, 30) : [];
  out.steps = steps.map((s, i) => ({ index: i + 1, text: str(s?.text, 300), status: s?.status }));

  let fe = Number.isInteger(r?.firstErrorStep) ? r.firstErrorStep : 0;
  if (fe < 1 || fe > out.steps.length) {
    const idx = out.steps.findIndex((s) => s.status === 'incorrect');
    fe = idx >= 0 ? idx + 1 : 0;
  }
  out.firstErrorStep = fe;
  out.steps.forEach((s) => {
    s.status = fe === 0 || s.index < fe ? 'correct' : s.index === fe ? 'incorrect' : 'after_error';
  });
  if (fe === 0) {
    out.hints = [];
    out.errorType = 'none';
  }
  return out;
}

function str(v, max) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}
