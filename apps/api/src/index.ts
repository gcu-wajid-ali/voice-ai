import cors from 'cors';
import express from 'express';
import { z } from 'zod';
import {
  getOllamaConfig,
  getPlannerSetting,
  isOllamaAvailable,
  runVoiceTask,
} from '@voice-ai/intent';
import { runGoldenEval } from './eval.js';
import { store } from './store.js';

const app = express();
const port = Number(process.env.PORT ?? 8788);

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', async (_req, res) => {
  const ollama = getOllamaConfig();
  const ollamaUp = await isOllamaAvailable(ollama);
  res.json({
    ok: true,
    service: 'voice-ai-api',
    plannerSetting: getPlannerSetting(),
    ollama: { host: ollama.host, model: ollama.model, up: ollamaUp },
  });
});

app.get('/v1/voice-tasks', (_req, res) => {
  res.json({ items: store.listRuns() });
});

app.get('/v1/voice-tasks/:id', (req, res) => {
  const run = store.getRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: 'Voice task not found' });
    return;
  }
  res.json(run);
});

app.post('/v1/voice-tasks', async (req, res) => {
  const parsed = z
    .object({
      transcript: z.string().min(2).max(2000),
      locale: z.string().optional(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const run = await runVoiceTask({ transcript: parsed.data.transcript });
    store.saveRun(run);
    res.status(201).json(run);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    res.status(500).json({ error: message });
  }
});

app.get('/v1/eval', (_req, res) => {
  res.json({ summary: store.getEval() });
});

app.post('/v1/eval', async (_req, res) => {
  try {
    const summary = await runGoldenEval();
    store.saveEval(summary);
    res.json(summary);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    res.status(500).json({ error: message });
  }
});

app.listen(port, () => {
  console.log(`voice-ai api listening on http://localhost:${port}`);
});
