'use client';

import { useRef, useState } from 'react';
import { SAMPLE_META } from '@/lib/samples';

const REPO_URL = 'https://github.com/mohibxhk/stepcheck';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// Downscale and re-encode in the browser so uploads stay small and fast,
// and phone photos (often 4 to 8 MB) fit under the serverless body limit.
async function toJpegDataUrl(src, max = 1600) {
  const img = await loadImage(src);
  const w0 = img.naturalWidth || 1200;
  const h0 = img.naturalHeight || 900;
  const scale = Math.min(1, max / Math.max(w0, h0));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w0 * scale);
  canvas.height = Math.round(h0 * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export default function Home() {
  const [inputMode, setInputMode] = useState('photo');
  const [image, setImage] = useState(null);
  const [sampleId, setSampleId] = useState(null);
  const [typed, setTyped] = useState('');
  const [question, setQuestion] = useState('');
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [runId, setRunId] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);
  const cameraRef = useRef(null);
  const resultRef = useRef(null);

  function resetResult() {
    setData(null);
    setError('');
    setStatus('idle');
  }

  async function handleFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file (JPG, PNG, HEIC from a phone camera is fine).');
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      setImage(await toJpegDataUrl(url));
      setSampleId(null);
      resetResult();
    } catch {
      setError("Couldn't read that image. Try a JPG or PNG.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function pickSample(s) {
    setInputMode('photo');
    setImage(await toJpegDataUrl(s.src));
    setSampleId(s.id);
    setQuestion('');
    resetResult();
  }

  const canCheck = status !== 'loading' && (inputMode === 'photo' ? !!image : typed.trim().length > 3);

  async function check() {
    setStatus('loading');
    setError('');
    setData(null);
    const payload = inputMode === 'photo' ? { image, question, sampleId } : { text: typed, question };
    try {
      const res = await fetch('/api/check', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Something went wrong. Try again.');
      setData(json);
      setRunId((n) => n + 1);
      setStatus('done');
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    } catch (e) {
      setError(e.message);
      setStatus('error');
    }
  }

  return (
    <main className="wrap">
      <header className="top">
        <div className="brand">
          <span className="brand-mark" aria-hidden>
            <svg width="18" height="18" viewBox="0 0 64 64"><path d="M14 34l11 11 25-26" fill="none" stroke="#f2d7dc" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
          StepCheck
        </div>
        <a href={REPO_URL} target="_blank" rel="noreferrer">Source on GitHub</a>
      </header>

      <h1>Find the step where your working went wrong.</h1>
      <p className="lede">
        Take a photo of your math or physics solution. StepCheck reads your handwriting, checks every line,
        and points to the first mistake with a hint. You fix it yourself.
      </p>

      <section className="card" aria-label="Your working">
        <div className="tabs" role="group" aria-label="Input type">
          <button aria-pressed={inputMode === 'photo'} onClick={() => { setInputMode('photo'); resetResult(); }}>Photo</button>
          <button aria-pressed={inputMode === 'type'} onClick={() => { setInputMode('type'); resetResult(); }}>Type it</button>
        </div>

        {inputMode === 'photo' ? (
          <>
            {image ? (
              <div className="preview">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image} alt="Your worked solution" />
                <button className="clear" onClick={() => { setImage(null); setSampleId(null); resetResult(); }}>Remove</button>
              </div>
            ) : (
              <div
                className={`drop${dragOver ? ' over' : ''}`}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files?.[0]); }}
              >
                <div className="pick">
                  <button className="btn" onClick={() => cameraRef.current?.click()}>Take a photo</button>
                  <button className="btn secondary" onClick={() => fileRef.current?.click()}>Choose from gallery</button>
                </div>
                <span>One problem per photo works best. Keep it flat and well lit. On a computer you can also drop an image here.</span>
              </div>
            )}
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }}
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }}
            />
            <div className="samples">
              <span>No homework handy? Try a sample:</span>
              {SAMPLE_META.map((s) => (
                <button key={s.id} className="chip" aria-pressed={sampleId === s.id} onClick={() => pickSample(s)}>
                  {s.label}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <label className="field" htmlFor="typed">Your working, one step per line</label>
            <textarea
              id="typed"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={'2(x + 3) = 14\n2x + 3 = 14\n2x = 11\nx = 5.5'}
            />
          </>
        )}

        <label className="field" htmlFor="q">The question <em>(optional, helps if it is not in the photo)</em></label>
        <input id="q" type="text" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. Solve for x" />

        <button className="btn full" disabled={!canCheck} onClick={check}>
          {status === 'loading' ? 'Checking...' : 'Check my working'}
        </button>
        {error && <div className="error" role="alert">{error}</div>}
      </section>

      <div ref={resultRef} aria-live="polite">
        {status === 'loading' && (
          <section className="card loading">
            <div className="spinner" />
            <div>
              <b>Reading your working</b>
              <div className="sub" style={{ margin: 0 }}>Transcribing each line and checking it against the one before. Usually 5 to 15 seconds.</div>
            </div>
          </section>
        )}
        {status === 'done' && data && (
          <Result key={runId} data={data} sampleId={inputMode === 'photo' ? sampleId : null} onRetry={check} />
        )}
      </div>

      {status === 'idle' && !data && (
        <section className="how" aria-label="How it works">
          <div><b>1. Snap</b>Photograph your own handwritten working, or type it.</div>
          <div><b>2. Locate</b>StepCheck finds the first line that does not follow from the one before.</div>
          <div><b>3. Fix it yourself</b>Three hints, each a bit more specific. Then check your fix.</div>
        </section>
      )}

      <footer>
        StepCheck uses the Google Gemini API to read and check work. It can make mistakes, so treat it as a second
        opinion, not a teacher. Photos are sent to the AI only to check them and are not stored by this app. Please
        don&apos;t upload anything with your name or personal details on it. Sample solutions are synthetic.
      </footer>
    </main>
  );
}

function Result({ data, sampleId, onRetry }) {
  const r = data.result;
  const [hintsShown, setHintsShown] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [attempt, setAttempt] = useState('');
  const [verify, setVerify] = useState(null);

  const badge = (
    <div className={`badge${data.mode === 'offline' ? ' offline' : ''}`}>
      <span className="dot" />
      {data.mode === 'live'
        ? `Checked live by Google Gemini (${data.model})`
        : 'Offline demo result. The AI service was unavailable, so the saved analysis for this sample is shown.'}
    </div>
  );

  if (!r.isSolution) {
    return (
      <section className="card">
        {badge}
        <p className="verdict">That doesn&apos;t look like worked math I can read.</p>
        <p>{r.message || 'Try a clearer, closer photo of one problem.'}</p>
        <button className="btn secondary small" onClick={onRetry}>Try again</button>
      </section>
    );
  }

  const err = r.firstErrorStep;
  const wrong = r.steps[err - 1];
  const previous = err > 1 ? r.steps[err - 2] : null;

  async function checkFix() {
    setVerify({ loading: true });
    try {
      const res = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          problem: r.problem,
          previousStep: previous?.text || '',
          wrongStep: wrong.text,
          correctedStep: r.correctedStep,
          attempt,
          sampleId,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not check that. Try again.');
      setVerify(json);
    } catch (e) {
      setVerify({ error: e.message });
    }
  }

  return (
    <>
      <section className={`card${err === 0 ? ' success' : ''}`}>
        {badge}
        {r.confidence === 'low' && (
          <div className="warn">Some of the handwriting was hard to read. Check the transcription below matches what you wrote.</div>
        )}
        {err === 0 ? (
          <>
            <p className="verdict">Every step checks out.</p>
            <p className="sub">Nice work. Each line follows from the one before it.{r.correctAnswer ? ` Final answer: ${r.correctAnswer}.` : ''}</p>
          </>
        ) : (
          <>
            <p className="verdict">Step {err} is where it goes wrong.</p>
            {r.errorType && r.errorType !== 'none' && <span className="tag">{r.errorType}</span>}
          </>
        )}
      </section>

      <section className="card">
        <h2>Your working, line by line</h2>
        {r.problem && <p className="problem"><b>Problem:</b> {r.problem}</p>}
        <ol className="steps">
          {r.steps.map((s) => (
            <li key={s.index} className={`step ${s.status}`}>
              <span className="n">{s.index}</span>
              <span className="t">
                {s.text}
                {s.status === 'incorrect' && <span className="note">First mistake</span>}
                {s.status === 'after_error' && <span className="note">Not checked: builds on step {err}</span>}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {err > 0 && (
        <section className="card">
          <h2>Hints</h2>
          <p className="sub">Each hint is a little more specific. Try to fix the step after each one.</p>
          <div className="hints">
            {r.hints.slice(0, hintsShown).map((h, i) => (
              <div key={i} className="hint"><b>Hint {i + 1}</b>{h}</div>
            ))}
          </div>
          <div className="row">
            {hintsShown < r.hints.length && (
              <button className="btn accent small" onClick={() => setHintsShown((n) => n + 1)}>
                {hintsShown === 0 ? 'Show a hint' : `Show hint ${hintsShown + 1}`}
              </button>
            )}
            {!revealed && (
              <button className="btn secondary small" onClick={() => setRevealed(true)}>
                Show the corrected step
              </button>
            )}
          </div>

          <div className="fix">
            <label className="field" htmlFor="attempt" style={{ marginTop: 0 }}>Rewrite step {err} yourself</label>
            <div className="row">
              <input
                id="attempt"
                type="text"
                value={attempt}
                onChange={(e) => { setAttempt(e.target.value); setVerify(null); }}
                onKeyDown={(e) => e.key === 'Enter' && attempt.trim() && checkFix()}
                placeholder={wrong?.text}
                autoComplete="off"
              />
              <button className="btn small" disabled={!attempt.trim() || verify?.loading} onClick={checkFix}>
                {verify?.loading ? 'Checking...' : 'Check my fix'}
              </button>
            </div>
            {verify?.error && <div className="feedback bad">{verify.error}</div>}
            {verify && !verify.loading && !verify.error && (
              <div className={`feedback ${verify.correct ? 'good' : 'bad'}`}>
                <b>{verify.correct ? 'Yes, that works. ' : 'Not quite. '}</b>{verify.feedback}
              </div>
            )}
          </div>

          {revealed && (
            <div className="reveal">
              <p><b>Corrected step {err}:</b> <code>{r.correctedStep}</code></p>
              {r.whyWrong && <p>{r.whyWrong}</p>}
              {r.correctAnswer && <p><b>Correct final answer:</b> <code>{r.correctAnswer}</code></p>}
            </div>
          )}
        </section>
      )}
    </>
  );
}
