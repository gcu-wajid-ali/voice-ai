# Voice AI

**Voice AI agent** — speak a task, Ollama extracts intent, MCP tools run, and the answer is **spoken back**.

This is a voice-native portfolio project (STT → NLU → tools → TTS), not a chat UI with a microphone bolted on.

**Stack:** TypeScript · React · Vite · Web Speech (STT/TTS) · Express · Ollama · MCP · Zod · GitHub Actions

**Related projects**

- [Folio DS](https://github.com/gcu-wajid-ali/folio-ds) — design system + MCP tool backend  
- [Agent Bench](https://github.com/gcu-wajid-ali/agent-bench) — text prompt → LLM → MCP tools workbench  

Built as original portfolio work — **not affiliated with any employer**.

## Requirements

- Node.js **20+**
- **Chrome or Edge** (Web Speech API)
- Microphone permission
- Optional for LLM NLU: [Ollama](https://ollama.com) + `llama3.2`

Local path: `/Users/wajidali/Projects/voice-ai`

## Voice loop

```text
Speak → SpeechRecognition (STT)
     → Ollama / heuristic intent (Zod)
     → MCP tools
     → speakable answer → SpeechSynthesis (TTS)
     → trace UI
```

### Shared architecture (with Agent Bench)

Voice AI and [Agent Bench](https://github.com/gcu-wajid-ali/agent-bench) share the same tool loop (API → Ollama or heuristic → MCP → traces/evals). The UIs stay distinct: Voice AI is a dark signal voice surface; Agent Bench is a blueprint / flight-recorder lab.

![Shared architecture — Agent Bench & Voice AI](./docs/images/shared-architecture.png)

```mermaid
flowchart TB
  AB["Agent Bench UI<br/>text prompt · blueprint lab"]
  VA["Voice AI UI<br/>STT mic · dark signal"]
  API["Express API"]
  LLM["Ollama LLM"]
  HEUR["Heuristic fallback"]
  MCP["MCP host"]
  TOOLS["MCP tools<br/>built-in or Folio DS"]
  EVAL["Traces · Graders · golden evals"]

  AB --> API
  VA --> API
  API --> LLM
  API --> HEUR
  LLM --> MCP
  HEUR --> MCP
  MCP --> TOOLS
  TOOLS --> EVAL
```

### UI preview

![Voice AI — speak a task, trace intent and MCP tool calls, hear the answer](./docs/images/voice-ai-ui.png)

## Quick start

```bash
cd /Users/wajidali/Projects/voice-ai
# or: git clone https://github.com/gcu-wajid-ali/voice-ai.git && cd voice-ai

npm install
npm run build
npm test
npm run eval
```

### LLM intent (Ollama)

Voice AI needs the **Ollama server**, not Docker. (`docker compose up -d` in the RAG-Chatbot repo starts **ChromaDB** only.)

```bash
# terminal 1 — start server first
ollama serve

# terminal 2
ollama pull llama3.2
curl http://127.0.0.1:11434/api/tags

export VOICE_AI_PLANNER=llm   # auto | llm | heuristic
export OLLAMA_MODEL=llama3.2
```

Without Ollama, intent falls back to the heuristic mapper so demos and CI still work.

### API + UI

```bash
# terminal 1
npm run dev:api    # http://localhost:8788

# terminal 2
npm run dev:web    # http://localhost:5174 — allow microphone
```

- UI: [http://localhost:5174](http://localhost:5174)
- Health: [http://localhost:8788/health](http://localhost:8788/health)

## Example utterances

- “What props does the Button accept?”
- “Show me a Modal usage example”
- “What props does Accordion accept?”
- “Show me an EmptyState usage example”
- “What props does the segmented control accept?”
- “Show me a Pagination usage example”
- “List the available components”
- “Search colour tokens”
- “What props does WizardPanel accept?” → refuse

You can also paste/edit the transcript and click **Run from transcript**.

## Optional: Folio DS MCP

```bash
export FOLIO_MCP_PATH=/Users/wajidali/Projects/folio-ds/packages/mcp-server/dist/index.js
npm run dev:api
```

## Packages

| Package | Role |
| --- | --- |
| `@voice-ai/tools-mcp` | Built-in MCP design-system tools |
| `@voice-ai/mcp-host` | Stdio MCP client |
| `@voice-ai/intent` | Ollama + Zod + heuristic intent, runner, graders |
| `@voice-ai/tts-script` | Answer → short speakable line |
| `@voice-ai/api` | Express API |
| `@voice-ai/web` | Voice-first UI |

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run build` | Build all packages |
| `npm test` | Unit tests |
| `npm run eval` | Golden transcript evals |
| `npm run dev:api` | API on `:8788` |
| `npm run dev:web` | UI on `:5174` |

## License

MIT © Wajid Ali
