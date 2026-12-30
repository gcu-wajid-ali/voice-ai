import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { getSpeechRecognition, speakText, stopSpeaking } from './speech';
import type { EvalSummary, VoicePhase, VoiceTaskRun } from './types';

const EXAMPLES = [
  'What props does the Button accept?',
  'Show me a Modal usage example',
  'What props does Accordion accept?',
  'Show me an EmptyState usage example',
  'What props does the segmented control accept?',
  'Show me a Pagination usage example',
  'List the available components',
  'Search colour tokens',
  'What props does WizardPanel accept?',
];

const apiBase = import.meta.env.VITE_API_URL ?? '/api';

async function postJson<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    method: 'POST',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(
      typeof data.error === 'string'
        ? data.error
        : data.error?.formErrors?.[0] ?? 'Request failed',
    );
  }
  return data as T;
}

export function App() {
  const [transcript, setTranscript] = useState(EXAMPLES[0]);
  const [interim, setInterim] = useState('');
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const [run, setRun] = useState<VoiceTaskRun | null>(null);
  const [evalSummary, setEvalSummary] = useState<EvalSummary | null>(null);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(true);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const finalSpeechRef = useRef('');
  const interimSpeechRef = useRef('');
  const shouldAutoRunRef = useRef(true);

  useEffect(() => {
    setSpeechSupported(Boolean(window.SpeechRecognition || window.webkitSpeechRecognition));
    return () => {
      shouldAutoRunRef.current = false;
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  const phaseLabel = useMemo(() => {
    if (phase === 'listening') return 'Listening';
    if (phase === 'processing') return 'Understanding';
    if (phase === 'speaking') return 'Speaking';
    return 'On air';
  }, [phase]);

  async function runTranscript(text: string) {
    const cleaned = text.trim();
    if (!cleaned) return;
    setError(null);
    setPhase('processing');
    stopSpeaking();
    try {
      const next = await postJson<VoiceTaskRun>('/v1/voice-tasks', { transcript: cleaned });
      setRun(next);
      if (!muted && next.speakable) {
        setPhase('speaking');
        speakText(next.speakable, () => setPhase('idle'));
      } else {
        setPhase('idle');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setPhase('idle');
    }
  }

  function finishListeningAndRun() {
    const text = `${finalSpeechRef.current} ${interimSpeechRef.current}`.replace(/\s+/g, ' ').trim();
    setInterim('');
    interimSpeechRef.current = '';
    if (text) {
      setTranscript(text);
      void runTranscript(text);
      return;
    }
    setPhase('idle');
    setError('No speech captured. Try again, or type in the transcript box.');
  }

  function startListening() {
    setError(null);
    stopSpeaking();
    const recognition = getSpeechRecognition();
    if (!recognition) {
      setSpeechSupported(false);
      setError('Speech recognition needs Chrome or Edge.');
      return;
    }
    recognitionRef.current = recognition;
    finalSpeechRef.current = '';
    interimSpeechRef.current = '';
    shouldAutoRunRef.current = true;
    setInterim('');
    setPhase('listening');

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimText = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const piece = result[0]?.transcript ?? '';
        if (result.isFinal) finalChunk += piece;
        else interimText += piece;
      }
      if (finalChunk) {
        finalSpeechRef.current = `${finalSpeechRef.current} ${finalChunk}`.replace(/\s+/g, ' ').trim();
        setTranscript(finalSpeechRef.current);
        interimSpeechRef.current = '';
        setInterim('');
      } else {
        interimSpeechRef.current = interimText;
        setInterim(interimText);
      }
    };

    recognition.onerror = (event) => {
      // "no-speech" / "aborted" still end via onend; only hard-fail other errors.
      if (event.error && event.error !== 'no-speech' && event.error !== 'aborted') {
        shouldAutoRunRef.current = false;
        setPhase('idle');
        setError(`Mic error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      if (!shouldAutoRunRef.current) {
        setPhase((current) => (current === 'listening' ? 'idle' : current));
        return;
      }
      // SpeechRecognition ends when you pause — auto-run the captured transcript.
      finishListeningAndRun();
    };

    recognition.start();
  }

  function stopListeningAndRun() {
    const recognition = recognitionRef.current;
    shouldAutoRunRef.current = true;
    if (!recognition) {
      finishListeningAndRun();
      return;
    }
    recognition.stop();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void runTranscript(transcript);
  }

  async function onEval() {
    setError(null);
    setPhase('processing');
    try {
      const summary = await postJson<EvalSummary>('/v1/eval');
      setEvalSummary(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPhase('idle');
    }
  }

  return (
    <div className="page">
      <section className="stage" aria-label="Voice stage">
        <header className="hero">
          <div className="brand-row">
            <span className="brand-mark" aria-hidden="true" />
            <p className="brand">Voice AI</p>
          </div>
          <h1>Signal stage for spoken tasks.</h1>
          <p className="lede">
            Local voice loop: speech in, Ollama intent, MCP tools, grounded reply out loud. Use
            Chrome or Edge and allow the microphone.
          </p>
        </header>

        <div className="orb-wrap">
          <div className={`orb phase-${phase}`} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>
        <p className="phase">{phaseLabel}</p>

        <div className="stage-controls">
          <div className="mic-row">
            {phase === 'listening' ? (
              <button type="button" className="mic stop" onClick={stopListeningAndRun}>
                Stop &amp; run
              </button>
            ) : (
              <button
                type="button"
                className="mic"
                onClick={startListening}
                disabled={!speechSupported || phase === 'processing' || phase === 'speaking'}
              >
                Open mic
              </button>
            )}
            <button
              type="button"
              className="ghost"
              onClick={() => {
                setMuted((value) => !value);
                stopSpeaking();
                setPhase('idle');
              }}
            >
              {muted ? 'Unmute TTS' : 'Mute TTS'}
            </button>
          </div>
          {!speechSupported ? (
            <p className="error">Speech recognition is unavailable in this browser.</p>
          ) : null}
        </div>
      </section>

      <main className="layout">
        <section className="panel transcript-panel">
          <h2>Input</h2>
          <form onSubmit={onSubmit} className="transcript-form">
            <label htmlFor="transcript">Transcript</label>
            <textarea
              id="transcript"
              value={interim ? `${transcript} ${interim}`.trim() : transcript}
              onChange={(event) => setTranscript(event.target.value)}
              rows={4}
            />
            <div className="examples">
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  className="chip"
                  onClick={() => setTranscript(example)}
                >
                  {example}
                </button>
              ))}
            </div>
            <div className="actions">
              <button type="submit" disabled={phase === 'processing'}>
                {phase === 'processing' ? 'Running…' : 'Run from transcript'}
              </button>
              <button type="button" className="secondary" onClick={onEval} disabled={phase === 'processing'}>
                Run golden eval
              </button>
              {run?.speakable ? (
                <button
                  type="button"
                  className="ghost"
                  onClick={() => {
                    setPhase('speaking');
                    speakText(run.speakable, () => setPhase('idle'));
                  }}
                >
                  Speak again
                </button>
              ) : null}
            </div>
          </form>
          {error ? <p className="error">{error}</p> : null}
        </section>

        <section className="panel trace">
          <div className="trace-head">
            <h2>Trace</h2>
            <span className={`status status-${run?.status ?? 'idle'}`}>
              {run ? run.status : 'Idle'}
            </span>
          </div>
          {!run ? (
            <p className="empty">
              Open the mic or run a transcript to see listen → intent → tool → speak.
            </p>
          ) : (
            <>
              <p className="meta">
                {run.durationMs} ms · planner: {run.planner} · tools:{' '}
                {run.toolsUsed.join(', ') || 'none'}
              </p>
              <ol className="steps">
                {run.steps.map((step) => (
                  <li key={step.id} className={step.ok ? undefined : 'bad'}>
                    <div className="step-top">
                      <strong>{step.label}</strong>
                      <span>{step.durationMs} ms</span>
                    </div>
                    {step.toolName ? (
                      <code>
                        {step.toolName}
                        {step.args ? `(${JSON.stringify(step.args)})` : ''}
                      </code>
                    ) : null}
                    {step.resultPreview ? <p>{step.resultPreview}</p> : null}
                    {step.detail && !step.resultPreview ? <p>{step.detail}</p> : null}
                  </li>
                ))}
              </ol>
              <div className="answer">
                <h3>Answer</h3>
                <pre>{run.answer}</pre>
                <h3>Speakable</h3>
                <p className="speakable">{run.speakable}</p>
              </div>
            </>
          )}
        </section>

        {evalSummary ? (
          <section className="panel eval">
            <h2>Golden eval</h2>
            <p className="meta">
              {evalSummary.passed}/{evalSummary.total} passed · score{' '}
              {(evalSummary.score * 100).toFixed(0)}%
            </p>
            <ul>
              {evalSummary.results.map((result) => (
                <li key={result.taskId} className={result.passed ? 'pass' : 'fail'}>
                  <strong>{result.passed ? 'PASS' : 'FAIL'}</strong> {result.taskId}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>
    </div>
  );
}