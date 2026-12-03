# StepCheck

Find the step where your working went wrong.

StepCheck is a web app for high-school and first-year university students. You take a photo of your handwritten math or physics solution. StepCheck reads it, checks each line against the lines before it, and marks the first step that went wrong. You then get up to three hints, each more specific than the last, and StepCheck checks your corrected step. It only shows the answer if you ask for it.

- Live demo: https://stepcheck-nu.vercel.app
- Demo video: https://youtu.be/XXXXXXXX _(replace with your video link)_
- Hackathon: STEM2Connect AI Hackathon, Education track

## The problem

When a student gets a homework problem wrong, all they usually have is the final answer in the back of the book. It tells them the answer is wrong, but it can't show which line caused it. Most mistakes are one small slip, like a sign, a missing square or a wrong derivative, in an otherwise good solution. Finding that slip alone late at night is slow and discouraging, so a lot of students copy a worked solution instead and learn nothing from the problem.

A tutor would look at the page and say "check line 3". Many students don't have a tutor, and a teacher can't read every line of every student's homework. StepCheck is meant to give students that same pointer.

## How it works

1. Take a photo of your working, or type it with one step per line.
2. The AI transcribes each line, checks it against the lines before it, and marks the first incorrect step. Steps after that are greyed out as "builds on the mistake" rather than also marked wrong.
3. You can open three hints in order: a guiding question, then the rule that applies, then a hint that nearly gives the fix. The corrected step and the final answer sit behind a separate button.
4. You rewrite the step yourself and StepCheck checks it. Any equivalent form counts as correct.

## Features

- Photo upload, or camera capture on phones; drag and drop on desktop
- Typed input for students without a camera
- Line-by-line transcription, with each line marked correct, first mistake, or not checked
- An error category for the mistake (sign error, arithmetic slip, wrong formula, units, missed step and others)
- Three hints of increasing detail, then an optional reveal of the corrected step and final answer
- A "Check my fix" step that verifies the student's own rewrite
- A warning when the handwriting was hard to read
- Three synthetic sample solutions (algebra, kinematics, chain rule) for anyone to try
- If the AI is rate-limited or not configured, the samples show a saved result labelled as offline, so the demo still works
- Designed for phone screens first, and works in any phone browser

## How AI is used

The app has no checking logic of its own. Gemini does the reading and the judging.

| Where | What the AI does |
|---|---|
| `POST /api/check` | Google Gemini (multimodal, default `gemini-3.5-flash-lite`) gets the photo and a system prompt. It transcribes the handwriting, judges each step against the previous ones, finds the first error and names its type. It then writes three hints, the corrected step and the final answer. The response has to match a JSON schema (`responseSchema`), so the UI always gets the same shape. |
| `POST /api/verify` | Gemini decides whether the student's rewritten step follows correctly from the previous step. If it doesn't, the feedback gives a nudge without the answer. |

Design choices:

- After the model replies, `lib/prompts.js#cleanResult` makes the statuses consistent: every step before the first error is correct, and every step after it is "not checked", even when the model labels them differently.
- If the primary model is rate-limited (HTTP 429) or overloaded, the server retries with `gemini-3.6-flash`. If both model names have been retired, it asks the API for a current Flash model.
- When Gemini is unavailable, the three built-in samples return a saved analysis and the UI labels it "Offline demo result". A student's own photo never gets a saved result. It gets a message saying the AI is busy and to try again.
- The Gemini key lives only in a server environment variable. The browser calls this app's own API routes and never talks to Google directly.
- The browser resizes images to a 1600 px JPEG before upload, and each IP address can run 8 checks per minute. This keeps requests small and protects the free quota.

## Tech stack

- [Next.js 16](https://nextjs.org/) (App Router) + React 19, plain JavaScript
- Google Gemini API (free tier) via REST, no SDK
- Plain CSS, system fonts
- Hosted on [Vercel](https://vercel.com/) (free tier)

## Run it locally

You need Node.js 20 or newer and a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/mohibxhk/stepcheck.git
cd stepcheck
npm install
cp .env.example .env.local    # then paste your key after GEMINI_API_KEY=
npm run dev                    # opens on http://localhost:3610
```

The app also runs without a key. The three samples show their offline results, and your own photos get a "not configured" message.

Production build: `npm run build && npm start`.

### Deploy to Vercel

1. Import the GitHub repo at https://vercel.com/new (framework preset: Next.js).
2. Add the environment variable `GEMINI_API_KEY` (Production and Preview).
3. Deploy. Nothing else needs setting.

### Environment variables

| Name | Required | Default | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | yes, for live AI | none | Google AI Studio key, server-side only |
| `GEMINI_MODEL` | no | `gemini-3.5-flash-lite` | Primary model |
| `GEMINI_FALLBACK_MODEL` | no | `gemini-3.6-flash` | Comma-separated fallbacks, tried in order when the primary is rate-limited or retired |

## Project structure

```
app/page.js            UI: input, results, hints, fix check
app/api/check/route.js Photo or text -> Gemini -> structured step analysis
app/api/verify/route.js Checks the student's rewritten step
lib/gemini.js          Gemini REST client with model fallback
lib/prompts.js         System prompts, JSON schemas, result cleanup
lib/samples.js         Synthetic samples and their offline results
lib/ratelimit.js       Per-IP rate limit
public/samples/        Synthetic handwritten-style sample solutions (SVG)
```

## Data and privacy

- The project uses no real student data. I wrote the three samples for it, with mistakes added on purpose.
- Uploaded photos go to the Gemini API for checking, and StepCheck does not store them. Google's [Gemini API terms](https://ai.google.dev/gemini-api/terms) apply. On the free tier Google may use inputs to improve its products, so the app asks users not to upload anything with personal details on it.
- There are no accounts, cookies or analytics.

## AI assistance disclosure

I used Claude (Anthropic), through Claude Code, as a coding assistant on this project.

Claude helped cut the idea down to something I could finish before the deadline. It scaffolded the Next.js app and drafted the Gemini client, the prompts and JSON schema, the UI components and CSS, and the synthetic sample images. It also wrote first drafts of this README and the Devpost text.

I picked StepCheck from three scoped ideas and set the product rules: hints come before answers, only the first error is judged, and a student's own photo never gets a made-up result. I set up the Gemini API key on Vercel, reviewed the code and text, and tested the live app on desktop and phone before submitting.

The assistant made building fast. Deciding what the app hides, what it refuses to do and what happens when it fails was still up to me, and I had to check everything it wrote in the running app.

Gemini (Google) is the model inside the product. Claude was only a development assistant, and the app never calls it.

## What I learned

- A JSON schema plus a consistency check on the server gave me much steadier output from a multimodal model than parsing free text did.
- Getting the model to find the first error and keep the answer back took more prompt work than getting it to solve the problem.
- Free-tier APIs hit rate limits and retire model names. I had to plan fallback models and an honest offline mode from the start.
- Phone photos are too big for serverless request limits, so the browser resizes and re-encodes them before upload.

If I did it again, I'd test with a wider range of real handwriting earlier. I'd also add a step where students can correct a misread symbol in the transcription before the check runs.

## Next steps

- Let students edit the transcribed lines before checking, to fix misread handwriting
- A teacher view that groups a class's most common first mistakes
- Chemistry support (balancing equations, stoichiometry) and multi-part problems
- An offline-first PWA, and hints in more languages (Italian, Urdu, Arabic)
- Measure accuracy on a labelled set of synthetic worked solutions

## Credits and licenses

- [Next.js](https://github.com/vercel/next.js) (MIT), [React](https://github.com/facebook/react) (MIT)
- [Google Gemini API](https://ai.google.dev/), used under the Gemini API Terms of Service
- Sample solutions: original synthetic content made for this project
- The repo bundles no third-party code, datasets, images or fonts. The sample images use the device's own handwriting-style system font.

StepCheck is released under the [MIT License](LICENSE).
