# StepCheck

**Find the step where your working went wrong.**

StepCheck is a web app for high-school and first-year university students. You photograph your own handwritten math or physics solution, and StepCheck reads it, checks every line against the line before it, and points to the **first step that went wrong**. Then it gives you three hints, each a bit more specific, and checks your corrected step. It does not hand you the answer unless you ask for it.

- **Live demo:** https://stepcheck-nu.vercel.app
- **Demo video:** https://youtu.be/XXXXXXXX _(replace with your video link)_
- **Hackathon:** STEM2Connect AI Hackathon, Education track

---

## The problem

When a student gets a homework problem wrong, they usually have only the final answer from the back of the book. That tells them *that* they are wrong, not *where*. Most mistakes are one small slip (a sign, a missing square, a wrong derivative) buried in an otherwise good solution. Finding it on your own late at night is slow and discouraging, and the easy way out is to copy a worked solution, which means the student learns nothing.

A teacher or tutor would look at the working and say "check line 3". Many students don't have a tutor, and teachers can't look at every line of every student's homework. StepCheck gives every student that "check line 3" moment.

## The solution

1. **Snap.** Take a photo of your working (or type it, one step per line).
2. **Locate.** The AI transcribes each line, checks it only against the lines before it, and marks the first incorrect step. Later steps are greyed out as "builds on the mistake" instead of being marked wrong too.
3. **Hint, don't tell.** Three escalating hints: a guiding question, then the rule that applies, then a near-fix. The corrected step and final answer stay hidden behind a button.
4. **Fix it yourself.** Rewrite the step and StepCheck checks your new attempt, accepting any equivalent form.

## Features

- Photo upload or camera capture on phones, with drag and drop on desktop
- Typed input mode for students without a camera
- Line-by-line transcription with correct / first mistake / not-checked states
- Error category (sign error, arithmetic slip, wrong formula, units, missed step...)
- Three escalating hints, then an optional reveal of the corrected step and final answer
- "Check my fix" loop that verifies the student's own rewrite
- Low-confidence warning when handwriting was hard to read
- Three synthetic sample solutions (algebra, kinematics, chain rule) so anyone can try it
- Graceful degradation: if the AI is rate-limited or not configured, the samples fall back to a clearly labelled saved result, so the demo never breaks
- Mobile-first, works on any phone browser

## How AI is used

StepCheck's core feature is AI. Without it the app does nothing.

| Where | What the AI does |
|---|---|
| `POST /api/check` | **Google Gemini** (multimodal, default `gemini-3.5-flash-lite`) receives the photo and a system prompt. It transcribes the handwriting, judges each step against the previous ones, finds the first error, classifies it, and writes three escalating hints, the corrected step and the final answer. The response is forced into a JSON schema (`responseSchema`) so the UI can render it reliably. |
| `POST /api/verify` | Gemini judges whether the student's rewritten step is a correct continuation from the previous step, without revealing the answer if it is not. |

Design choices:

- **Structured output, then server-side cleanup.** `lib/prompts.js#cleanResult` makes the statuses internally consistent (everything before the first error is correct, everything after is "not checked") even if the model is sloppy.
- **Model fallback chain.** If the primary model is rate-limited (HTTP 429) or overloaded, the server retries with `gemini-3.6-flash`. If both model names are retired, it asks the API for a current Flash model.
- **Offline mode for the demo samples.** If Gemini is unavailable, the three built-in samples return a saved analysis, and the UI says so ("Offline demo result"). Custom photos never get a fake result: they get an honest "AI is busy, try again" message.
- **Key safety.** The Gemini key only lives in a server environment variable. The browser talks to our own API routes, never to Google directly.
- **Cost and abuse control.** Images are resized in the browser to 1600 px JPEG before upload, and each IP is limited to 8 checks per minute.

## Tech stack

- [Next.js 16](https://nextjs.org/) (App Router) + React 19, plain JavaScript
- Google Gemini API (free tier) via REST, no SDK
- Plain CSS, system fonts
- Hosted on [Vercel](https://vercel.com/) (free tier)

## Run it locally

Requires Node.js 20 or newer and a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/mohibxhk/stepcheck.git
cd stepcheck
npm install
cp .env.example .env.local    # then paste your key after GEMINI_API_KEY=
npm run dev                    # opens on http://localhost:3610
```

Without a key the app still runs: the three samples show their offline results, and custom photos show a "not configured" message.

Production build: `npm run build && npm start`.

### Deploy to Vercel

1. Import the GitHub repo at https://vercel.com/new (framework preset: Next.js).
2. Add the environment variable `GEMINI_API_KEY` (Production and Preview).
3. Deploy. No other settings are needed.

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

- No real student data is used anywhere. The three samples were written for this project, with deliberate mistakes.
- Uploaded photos are sent to the Gemini API to be checked and are not stored by StepCheck. Google's [Gemini API terms](https://ai.google.dev/gemini-api/terms) apply. Note that on the free tier Google may use inputs to improve its products, so the app asks users not to upload anything with personal details on it.
- No accounts, no cookies, no analytics.

## AI assistance disclosure

I built this project with help from **Claude (Anthropic), using Claude Code**, as a coding assistant.

- **What Claude contributed:** it helped turn the idea into a scope that fit the deadline, scaffolded the Next.js app, drafted the Gemini client, prompts and JSON schema, the UI components and CSS, the synthetic sample images, and first drafts of this README and the Devpost text.
- **What I did myself:** picked StepCheck out of three scoped ideas, set the product rules (hints before answers, first error only, never show a fake result for a student's own photo), set up the Gemini API key on Vercel, reviewed the code and text, and tested the live app end to end on desktop and phone before submitting.
- **What I learned from it:** an AI assistant makes building fast, but the decisions that make the product good (what to hide, what to refuse, how it fails) still had to come from me, and every claim it made had to be checked in the running app.

Gemini (Google) is the AI model *inside* the product; Claude was used only as a development assistant and is not called by the app.

## What I learned

- Getting reliable structured output from a multimodal model: a JSON schema plus a server-side consistency pass is far more robust than parsing free text.
- Prompting for *pedagogy*, not just correctness: making the model locate the first error and hold back the answer took more iteration than making it solve the problem.
- Designing for failure: free-tier APIs rate-limit, so fallback models and an honest offline mode are part of the product, not an afterthought.
- Handling phone photos in the browser (resizing and re-encoding before upload) to stay within serverless body limits.

**What I'd do differently:** test with a wider range of real handwriting earlier, and add an "edit the transcription" step so students can correct a misread symbol before the check runs.

## Next steps

- Let students edit the transcribed lines before checking, to fix misread handwriting
- A teacher view that groups a class's most common first mistakes
- Support for chemistry (balancing equations, stoichiometry) and multi-part problems
- Offline-first PWA, and more languages for the hints (Italian, Urdu, Arabic)
- Evaluate accuracy on a labelled set of synthetic worked solutions

## Credits and licenses

- [Next.js](https://github.com/vercel/next.js) (MIT), [React](https://github.com/facebook/react) (MIT)
- [Google Gemini API](https://ai.google.dev/), used under the Gemini API Terms of Service
- Sample solutions: original synthetic content created for this project
- No third-party code, datasets, images or fonts are bundled. The sample images use the device's own handwriting-style system font.

StepCheck is released under the [MIT License](LICENSE).
