# PersonaOS

Run AI agents on your computer, compare local models on the same prompt and turn live research into a three-page newspaper for engineers and product leaders.

[Explore the browser demo](https://vivekmlresearch.github.io/persona-os/) · [Read the sample newspaper](docs/images/sample-newspaper.pdf) · [Set up locally](#getting-started) · [Builds](https://github.com/vivekmlresearch/persona-os/actions)

## Problem, solution and why it matters

Preparing a research brief often means switching between a paper index, notes, a model and email. By the time the draft is ready, it can be hard to tell which claims came from a source, what the model added and what left your computer.

PersonaOS brings those steps into one workspace. Choose the model and sources for a request, follow links back to the evidence and review the email before approving delivery. The local audit records make it possible to revisit a decision after a restart.

## Key capabilities

| Use case | What you can do |
| --- | --- |
| Research and communication | Find papers in a date range, inspect the source links and prepare a Gmail digest for yourself. Sending needs separate consent and approval. |
| Personal productivity | Look up inbox metadata, calendar events, Drive metadata, task lists and YouTube subscriptions with scoped Google access. |
| Knowledge management | Search notes and local files, save preferences, recall facts by meaning and export a day's conversation audit. |
| Model selection | Give Gemma 4 and Phi-4 Mini the same prompt. Compare answers, latency, token counts and throughput side by side. |
| Engineering and product strategy | Generate **The AI Review** with two technical pages and a one-page Executive Summary. |
| Agent evaluation | Run controlled workflows, deny a specialist access, inspect traces and compare 20 orchestration policies. |

**Choose your environment.** The [browser demo](https://vivekmlresearch.github.io/persona-os/) runs repeatable scenarios with sample data. The local Agent Playground adds live connectors, personal memory, inference, email approval and PDF generation.

## Architecture and technology stack

```mermaid
flowchart TD
  UI["Agent Playground"] --> API["Node.js loopback server"]
  API --> Router["Request routing and permissions"]
  Router --> Brain["Python and LangGraph"]
  Brain --> Local["LM Studio or Ollama"]
  Brain -. optional .-> Cloud["Gemini"]
  Brain --> Tools["In-process MCP tools and A2A messages"]
  Tools --> Notes["Files, SQLite or Firestore"]
  Tools --> Google["Google APIs via OAuth"]
  Router --> Search["OpenAlex or Google Search"]
  Search --> Preview["Research brief and email preview"]
  Preview -->|One-use approval| Gmail["Gmail delivery to self"]
  API --> Audit[("SQLite memory and activity log")]
  Router --> Press["News feeds, Gemma and Playwright"]
  Press --> Archive["Local PDF and JSON"]
  Archive -. optional PDF copy .-> GCS["Cloud Storage"]
  Demo["Browser demo"] --> Engine["Deterministic workflow engine"]
```

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Interface | HTML, CSS, JavaScript ES modules, Lucide | Playground, agent network, model comparisons and approvals |
| Application | Node.js HTTP server and Python workers | Local routing, process isolation and connector access |
| Orchestration | LangGraph, MCP, A2A SDK | Coordinate model requests and permitted reads within the application |
| Inference | LM Studio, Ollama, optional Gemini | Local reasoning or explicitly selected cloud inference |
| Retrieval | SQLite, sqlite-vec, Model2Vec | Persistent records and optional semantic retrieval over saved facts |
| Publishing | Playwright, Edge or Chromium | Render A4 or A3 editions, verify pagination and archive results |
| Deployment | GitHub Pages, Docker, Cloud Run | Host the workflow sandbox independently of personal integrations |

### Local and hybrid operation

- **Local** — Use a downloaded model and local notes. Keep network tools off for private prompts. The application stores conversations and traces on this computer.
- **Hybrid** — Keep local inference while retrieving public research or authorized Google data. Configured Notes reads check Firestore first and fall back to SQLite when unavailable. Newspaper generation needs internet access for current sources.
- **Optional cloud services** — Select Gemini for hosted reasoning, create explicit Firestore memory snapshots or mirror new PDFs to Google Cloud Storage. Review the context sent to each service and any usage charges. Snapshots have no automatic restore or two-way sync.

## How it works

### Research to email

1. Ask **“Find three papers about AI agents published in December 2025 and email me.”**
2. The coordinator extracts the topic and date range, queries the chosen search provider and prepares a linked brief.
3. Check the sources, recipient and message. A one-use approval authorizes delivery to your own connected Gmail account.

### Technical news to product decisions

The newspaper ranks recent AI coverage by source, technical relevance and personal focus. Gemma writes concept-led stories. The executive desk selects four recent company announcements, then proposes product decisions and pilot metrics. Playwright renders all three pages and saves a dated PDF with JSON metadata.

### Workflow experiments

Run **Morning briefing** in the Command center, disable Mail in the Agent registry and run again. Inspect the denied event in Live traces. Replay a completed workflow from Run history without calling its tools again. The [catalog](public/agents/catalog.mjs) and [engine](public/orchestration/engine.mjs) cover 35 specialist definitions and 15 scenarios.

## Impact and results

### Local model benchmarking

A recorded LM Studio comparison asked **“What is a KV cache? Answer in a single sentence.”** Both models received the same prompt with memory, search and tools disabled.

| Model | Total time | Model calls | Output tokens | Tokens/s |
| --- | ---: | ---: | ---: | ---: |
| Gemma 4 E2B | 49.36 s | 37.52 s | 295 | 7.9 |
| Phi-4 Mini Reasoning | 122.97 s | 94.47 s | 613 | 6.5 |

Gemma completed this request sooner. Phi generated more than twice as many tokens. One run cannot establish a general speed or quality ranking.

**Recent performance** lists the last three turns, including failures. Total time includes orchestration and model loading. Inference time covers the model calls. Tokens per second uses provider-reported completion tokens, which may include reasoning. Term overlap and numbered citations help identify answers to review. These measures do not establish correctness. Compare repeated runs on the same hardware and prompts before drawing conclusions.

### Orchestration benchmarking

[Targets](benchmarks/targets.json) were defined before testing. [PersonaBench](benchmarks/run.mjs) crosses 15 workflows with 35 preference settings, rotates denied agents and injects a transient failure. Each policy receives 525 cases with no artificial delay. All 20 policies yield 10,500 executions per invocation. The oracle ranks eligible fixtures independently. Coverage here divides by eligible agents. Dashboard coverage divides by all requested agents.

| Windows Node 20.9 observation | Goal | Measured |
|---|---:|---:|
| Parallel eligible coverage | 100% | 100% |
| Parallel top choice agrees with oracle | — | 100% |
| Parallel injected retries recovered | 100% | 525/525 |
| Parallel p95 engine time in expanded run | ≤50 ms | 0.123 ms |
| Disabled results across policies | 0 | 0 |
| Dashboard model spend | $0 | $0 |

In the initial eight-policy run the first-agent baseline achieved 26.17% eligible coverage and 31.24% top-choice agreement. Sequential and parallel both achieved 100% on those checks. These tests measure implementation agreement with a deterministic rubric. They establish no human productivity benefit, model quality advantage or production latency. Cases share the same 35 records. Timing varies by machine and excludes UI, network and model inference.

## Screenshots and demo

### Agent Playground

The model selector and prompt share one workspace. The table beneath them shows the latest three attempts.

![Agent Playground showing a real local model comparison](docs/images/playground.png)

### The AI Review

[Open the complete three-page PDF](docs/images/sample-newspaper.pdf) or select a page below to enlarge it.

| 01 · AI research | 02 · Engineering | 03 · Executive Summary |
| --- | --- | --- |
| [![AI research, markets and weather](docs/images/page-1.png)](docs/images/page-1.png) | [![Technical concepts and architecture](docs/images/page-2.png)](docs/images/page-2.png) | [![Executive product decisions and pilot metrics](docs/images/page-3.png)](docs/images/page-3.png) |

Page 3 is the **Executive Summary** for directors, VPs and executives. Four recent company announcements inform product decisions, pilot metrics and a rollout framework. The desk samples selected [Fortune 500](https://www.fortune.com/ranking/fortune500/) companies through official feeds from Amazon, Google, Meta, Microsoft, NVIDIA and Salesforce. It favors different companies and uses a 30-day window. Proposed actions and metrics are editorial suggestions.

The first two pages contain eight Gemma-written stories, engineering questions, a **Did you know?** explainer, architecture diagrams and links for further reading. Release headlines come from GitHub when available. Headlines feature technical concepts with source links. Google Research, DeepMind, Anthropic, OpenAI, Microsoft Research, Amazon Science, Meta, Apple and Netflix receive priority. The front page shows seven current temperatures and six index changes from the prior close via [Yahoo Finance](https://finance.yahoo.com/). Quotes may be delayed. A dash indicates unavailable data. An optional city adds a forecast in the masthead. City lookup and forecasts use [Open-Meteo](https://open-meteo.com/) with [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) data. Check service terms for commercial use.

The generator looks for recent OpenAlex records, Hugging Face Daily Papers and lab announcements. Your profile helps rank candidates locally. Each successful run creates a unique PDF and JSON file in `.local/newspapers/`. The archive preserves previous editions. The optional `PERSONA_NEWS_BUCKET` setting mirrors new PDFs to a private Google Cloud Storage bucket. News summaries require source verification.

### Agent network and Evaluation lab

| [Agent network](docs/images/network.png) | [Policy comparison](docs/images/evaluation.png) |
| --- | --- |
| ![Supervisor and specialists during a sample workflow](docs/images/network.png) | ![Evaluation lab comparing scheduling policies](docs/images/evaluation.png) |

[View the Command center](dashboard.png) · [Run the interactive demo](https://vivekmlresearch.github.io/persona-os/)

## Getting started

```sh
git clone https://github.com/vivekmlresearch/persona-os.git
cd persona-os
```

Use Node.js 22 or newer and Python 3.12. From the repository root on Windows:

```powershell
npm ci
python -m venv .local/brain-env
.\.local\brain-env\Scripts\python.exe -m pip install -r requirements-brain.txt
npm start
```

Open [PersonaOS](http://127.0.0.1:8791/). On Linux or macOS use the virtual environment's `.local/brain-env/bin/python`. Install Playwright Chromium for PDF generation and browser tests on those platforms. Windows uses Microsoft Edge. The [brain guide](docs/brain.md) covers the optional local embedding weights, model server and cloud configuration.

### Configure local inference

Install [Gemma 4 E2B](https://huggingface.co/google/gemma-4-E2B-it) and [Phi-4 Mini Reasoning](https://huggingface.co/microsoft/Phi-4-mini-reasoning) in LM Studio. The tested GGUF variants are Q4_K_M. With the LM Studio CLI available:

```powershell
lms server start --bind 127.0.0.1 --port 1234
lms load google/gemma-4-e2b --context-length 4096 --parallel 1 --gpu 0.35
```

In Playground, refresh status and select **Compare · Gemma 4 + Phi-4 Mini**. Try “What is a KV cache? Answer in a single sentence.” Both receive the same prompt without personal memory, search or tools. The results appear together. To fit a 4 GB GPU, PersonaOS runs models in sequence and attempts to restore Gemma afterward. This changes the loaded model in LM Studio. Wait for other local inference jobs to finish first.

For a first newspaper, load Gemma and open **Agent Playground → AI newspaper → Generate newspaper**. For Google integrations, follow the [OAuth and provider setup](docs/providers.md). Store credentials outside the public directory and version control.

## Technical notes and design decisions

### Persistence and privacy

| Location | Contents |
| --- | --- |
| `.local/memory.sqlite3` | Profile, facts, vectors, chat audit, evaluations, workflow runs, traces and activity records |
| `.local/persona.sqlite3` | Locally created notes |
| `.local/notes/` | UTF-8 Markdown and plain text documents |
| `.local/newspapers/` | Dated issues and their metadata |
| Browser storage | Interface preferences and a shortcut list of up to 20 approved sample runs |
| Server memory | Temporary OAuth grants and one-use email approvals |

Local history has no automatic expiry. Browser cleanup does not erase the SQLite archive. Stop the server before copying the whole `.local/` folder for backup, or use SQLite's online backup facilities. Protect the folder and backups because they contain personal data and may include OAuth credentials. The database is unencrypted, single-user and shared by browsers on this computer. It is not a tamper-proof compliance vault. Do not expose this local server to a network or commit private files.

### Verification

```powershell
npm test
node tests/newspaper.mjs
node tests/providers.mjs
node tests/google.mjs
node tests/coordinator.mjs
node tests/playground.mjs
npm run e2e
.\.local\brain-env\Scripts\python.exe -B tests/brain.py
```

Browser tests cover desktop and mobile layouts, database persistence, permission handling and replay after restarting the server. Run `node tests/studio.mjs` for the opt-in local model check. With both LM Studio models installed, `node tests/capture-home.mjs` runs a real comparison in a disposable workspace and refreshes the Playground screenshot. It can take several minutes. The public research integration test `node tests/research-live.mjs` requires network access.

### Deployment

GitHub Pages uses [Actions](.github/workflows/pages.yml) to test and upload only public/ on main. Select GitHub Actions as the Pages source in a fork. If a run fails inspect the test job before retrying. Relative assets support repository subpaths.

For containers use `docker build -t persona-os .` then `docker run --rm -p 127.0.0.1:8791:8080 persona-os`. Use the [Cloud Run deployment script](infrastructure/deploy.sh) from the repo root with an explicit project and region. It requires gcloud authentication, enabled Cloud Run, Artifact Registry and Cloud Build services, billing and deployment permissions. Review [source deployment prerequisites](https://cloud.google.com/run/docs/deploying-source-code) and [regions](https://cloud.google.com/run/docs/locations). Run `sh infrastructure/deploy.sh PROJECT REGION` then `gcloud run services proxy persona-os --project PROJECT --region REGION --port 8791` with the local server stopped. The private service serves its own UI. Pages stays isolated. Minimum instances zero, maximum three requested, concurrency 16. Budget for build minutes, stored images, CPU, memory, requests, logging and egress using [Cloud Run pricing](https://cloud.google.com/run/pricing). Scaling limits cannot guarantee a billing cap.

The static demo, Docker image and Cloud Run target are scoped to the workflow sandbox. Local model switching, OAuth, personal storage and newspaper generation depend on the local Node and Python setup above.

## Roadmap

Proposed next steps include repeated model comparisons with latency distributions, source-level checks for generated claims, encrypted local archives and tested recovery from cloud snapshots.

## Licensing

This repository currently has no standalone project license. Contact the maintainer for permission before redistributing the application. Models, dependencies and data providers have their own terms. See [License & technology](public/licenses.mjs) in the app for upstream links, including [Gemma 4](https://huggingface.co/google/gemma-4-E2B-it), [Phi-4 Mini](https://huggingface.co/microsoft/Phi-4-mini-reasoning/blob/main/LICENSE) and [Open-Meteo](https://open-meteo.com/en/terms). Review source and market data rights before sharing generated editions.
