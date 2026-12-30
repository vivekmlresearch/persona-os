# PersonaOS

A personal AI operating system for email triage, calendar planning and specialized news briefings.

Watch 48 Sec Demo:- https://vivekmlresearch.github.io/persona-os/docs/demo/persona-os-video.mp4

Github IO: https://vivekmlresearch.github.io/persona-os/

Read Newspaper Here:- https://vivekmlresearch.github.io/persona-os/showcase/sample-newspaper.pdf

**Google technology stack:** Gemini for cloud-based AI reasoning, Gemma 4 for local inference, and Google OAuth 2.0 for secure integration with Gmail, Calendar, Drive, Tasks and YouTube APIs.

**Google Cloud Platform (GCP):** Firestore for optional cloud storage, Cloud Storage for newspaper archiving, and Cloud Run for scalable deployment of the workflow sandbox.

[![Test and publish](https://github.com/vivekmlresearch/persona-os/actions/workflows/pages.yml/badge.svg)](https://github.com/vivekmlresearch/persona-os/actions/workflows/pages.yml) ![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-356635) ![Python 3.12](https://img.shields.io/badge/Python-3.12-306998) ![Local and hybrid](https://img.shields.io/badge/Inference-local%20%2B%20hybrid-00796b)

[Watch the 48-second demo](https://vivekmlresearch.github.io/persona-os/showcase/morning-edition.mp4) · [Try the demo](https://vivekmlresearch.github.io/persona-os/) · [Read The AI Review](docs/images/sample-newspaper.pdf) · [Run locally](#getting-started) · [See screenshots](#demo-and-screenshots)

## Why PersonaOS

A product manager preparing for a launch needs to know which messages need decisions, when the team meets and what changed in the market. Those answers are scattered across inboxes, calendars and research feeds. PersonaOS brings them into one workspace where you can filter email, review upcoming events and generate a briefing for engineers and executives. The goal is a personal AI operating system that helps you decide what to do next while keeping control over data access and outgoing actions.

## Key capabilities

**Plan the day**

- **Triage email.** Filter up to 15 recent inbox messages by importance, unread status or stars. Search subjects and senders without retrieving message bodies.
- **Plan focus time.** Review up to 30 upcoming primary-calendar events before choosing a time for deep work. Calendar access is read-only.
- **Keep context.** Save preferences, retrieve related facts and resume past conversations. Search local notes and authorized Google sources from one prompt.

**Turn research into decisions**

- **Prepare a research digest.** Find papers in a date range, verify the links and approve a single email to your connected account.
- **Publish a role-specific briefing.** Generate two pages of technical AI coverage and an Executive Summary linking company announcements to product decisions and pilot metrics.

**Evaluate the system**

- **Choose a model.** Compare Gemma 4 and Phi-4 Mini on the same prompt, including latency, token use and throughput.
- **Inspect agent behavior.** Trace decisions, test denied access and replay completed sample workflows across 35 specialist definitions and 15 scenarios.

## Architecture and technology stack

The Node.js server routes each request and checks permissions. The Python supervisor coordinates model calls and selected tools. Dedicated paths handle research, email approval and publishing. The browser demo runs its own deterministic workflow engine.

```mermaid
flowchart TD
  UI["Agent Playground"] --> API["Node.js loopback server"]
  API --> Router["Request routing and permissions"]
  Router --> Brain["Python and LangGraph"]
  Brain --> Local["LM Studio or Ollama"]
  Brain -. optional .-> Cloud["Gemini"]
  Brain --> Tools["In-process MCP tools and A2A messages"]
  Tools --> Notes["Files, SQLite or Firestore"]
  Tools --> Mail["Gmail metadata via OAuth"]
  Tools --> Events["Calendar events via OAuth"]
  Tools --> Google["Drive, Tasks and YouTube"]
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

## How it works

### 1. Triage the inbox before a launch review

In **Agent Playground → Run an agent**, select **Gmail Intelligence** and enter “Show important unread emails.” In the [sample inbox](docs/images/gmail.png), two of three messages match. The rollout decision and pilot scorecard surface together. Open Gmail to read the full threads or reply.

For a research follow-up, ask the main Playground to “Find three papers about AI agents published in December 2025 and email me.” Review the linked draft before approving delivery. Gmail sending requires separate consent and a one-use approval.

### 2. Choose a focus window

Select **Upcoming events** and run a blank search. The [example schedule](docs/images/calendar.png) shows meetings starting at 09:00, 11:30 and 15:00. Check durations and availability in Google Calendar before reserving a block there. Event start times alone cannot establish a free slot.

### 3. Create a briefing for two audiences

Open **AI newspaper**, enter a focus such as “agent evaluation and inference costs,” choose A4 or A3 and select **Generate newspaper**. Gemma writes technical explanations and an executive page from recent sources. Open the archived PDF to review the edition before sharing it. Each run is on demand.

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

## Technical deep dive

### Agent coordination and reliability

The [coordinator](backend/coordinator.mjs) handles dated research requests separately from general chat. The [newspaper pipeline](backend/newspaper.mjs) checks source dates and duplicate stories, treats retrieved text as untrusted input and requests structured output from Gemma. A complete edition needs eight technical stories and four company stories. Missing market or weather values appear as dashes. The renderer checks for overflow and exactly three pages before archiving.

### Local and hybrid operation

- **Local** — Use a downloaded model and local notes. Keep network tools off for private prompts. The application stores conversations and traces on this computer.
- **Hybrid** — Keep local inference while retrieving public research or authorized Google data. Configured Notes reads check Firestore first and fall back to SQLite when unavailable. Newspaper generation needs internet access for current sources.
- **Optional cloud services** — Select Gemini for hosted reasoning, create explicit Firestore memory snapshots or mirror new PDFs to Google Cloud Storage. Review the context sent to each service and any usage charges. Snapshots have no automatic restore or two-way sync.

### Security and privacy

Use a dedicated test account. Enable only the [OAuth scopes](docs/providers.md) you need. Gmail metadata can include sensitive subjects and senders. Review selected records and memory before using a hosted model. Keep credentials in the ignored local folder.

| Location | Contents |
| --- | --- |
| `.local/memory.sqlite3` | Profile, facts, vectors, chat audit, evaluations, workflow runs, traces and activity records |
| `.local/persona.sqlite3` | Locally created notes |
| `.local/notes/` | UTF-8 Markdown and plain text documents |
| `.local/newspapers/` | Dated issues and their metadata |
| Browser storage | Interface preferences and a shortcut list of up to 20 approved sample runs |
| Server memory | Temporary OAuth grants and one-use email approvals |

Local history has no automatic expiry. Browser cleanup does not erase the SQLite archive. Stop the server before copying the whole `.local/` folder for backup, or use SQLite's online backup facilities. Protect the folder and backups because they contain personal data and may include OAuth credentials. The database is unencrypted, single-user and shared by browsers on this computer. It is not a tamper-proof compliance vault. Do not expose this local server to a network or commit private files.

<details>
<summary>Testing and deployment</summary>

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

The public Playground matches keywords to one of 15 sample workflows. The dropdown shows the scenario before execution. Newspaper pages, the walkthrough and measured comparison results are read-only examples.

GitHub Pages uses [Actions](.github/workflows/pages.yml) to test and upload only public/ on main. Select GitHub Actions as the Pages source in a fork. If a run fails inspect the test job before retrying. Relative assets support repository subpaths.

For containers use `docker build -t persona-os .` then `docker run --rm -p 127.0.0.1:8791:8080 persona-os`. Use the [Cloud Run deployment script](infrastructure/deploy.sh) from the repo root with an explicit project and region. It requires gcloud authentication, enabled Cloud Run, Artifact Registry and Cloud Build services, billing and deployment permissions. Review [source deployment prerequisites](https://cloud.google.com/run/docs/deploying-source-code) and [regions](https://cloud.google.com/run/docs/locations). Run `sh infrastructure/deploy.sh PROJECT REGION` then `gcloud run services proxy persona-os --project PROJECT --region REGION --port 8791` with the local server stopped. The private service serves its own UI. Pages stays isolated. Minimum instances zero, maximum three requested, concurrency 16. Budget for build minutes, stored images, CPU, memory, requests, logging and egress using [Cloud Run pricing](https://cloud.google.com/run/pricing). Scaling limits cannot guarantee a billing cap.

The static demo, Docker image and Cloud Run target are scoped to the workflow sandbox. Local model switching, OAuth, personal storage and newspaper generation depend on the local Node and Python setup above.

</details>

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

### Connect Gmail and Calendar

1. Enable the Gmail and Calendar APIs in a Google Cloud project. For a personal test account, configure an external OAuth app in Testing and add the account as a test user.
2. Create a web client with the exact redirect URI `http://127.0.0.1:8791/connect/callback`. Save its credentials as `.local/google.json`.
3. Open **Connect Apps** and authorize each read separately. Leave Gmail sending disabled until you need the digest workflow.

[Provider guide](docs/providers.md) · [Model, memory and newspaper settings](docs/brain.md)

## Roadmap

| Horizon | Proposed work | Decision to resolve |
| --- | --- | --- |
| Near term | Measure triage precision, repeated model latency and briefing accuracy against linked evidence | Which tasks benefit enough from a larger model to justify the wait? |
| Medium term | Suggest focus blocks and preview email replies, with confirmation before writes | When is additional OAuth access worth the convenience? |
| Longer term | Scheduled briefings, encrypted archives and tested cloud recovery | How should background jobs handle expired grants and sensitive context? |

## Demo and screenshots

### The Morning Edition

[![Watch PersonaOS — The Morning Edition, a 48-second video](docs/demo/morning-edition.jpg)](https://vivekmlresearch.github.io/persona-os/showcase/morning-edition.mp4)

**[▶ Watch The Morning Edition](https://vivekmlresearch.github.io/persona-os/showcase/morning-edition.mp4)** · 48 seconds · 1080p · [MP4 on GitHub](docs/demo/morning-edition.mp4)

See how a three-page AI newspaper turns research into product decisions, then follow a sample inbox and calendar review. The closing sequence shows how Gemma runs locally and where Google Cloud services fit.

[Explore the interactive demo](https://vivekmlresearch.github.io/persona-os/) with sample workflows. Live connectors, personal memory, model comparison and newspaper generation require the local app.

### Agent Playground

The model selector and prompt share one workspace. The table beneath them shows the latest three attempts.

![Agent Playground showing a real local model comparison](docs/images/playground.png)

### Inbox and calendar

[Watch the 14-second walkthrough](https://github.com/vivekmlresearch/persona-os/raw/refs/heads/main/docs/images/playground-demo.mp4) · Silent MP4

The video and screenshots use fictional records in the real Playground interface. The calendar shows existing events.

| [Email triage](docs/images/gmail.png) | [Upcoming events](docs/images/calendar.png) |
| --- | --- |
| ![Two important unread messages](docs/images/gmail.png) | ![Upcoming calendar start times](docs/images/calendar.png) |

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

## Design Decisions

- **Separate retrieval from reasoning.** A model can explain a paper once the search provider establishes its title, link and publication date. That division makes a dated request easier to verify.
- **Measure the wait the user experiences.** In the recorded Phi run, total time exceeded model-call time by 28.5 seconds. Tracking both exposes overhead that tokens per second misses.
- **Design for different readers.** Engineers need mechanisms and test questions. Executives need a decision, a metric and a guardrail. A separate third page gives each audience space without removing technical detail.

## Contributing, licensing and contact

[Open an issue](https://github.com/vivekmlresearch/persona-os/issues) with the workflow, expected behavior and a redacted reproduction. For pull requests, include a focused test and sample-data screenshots for interface changes. Exclude account details, tokens and personal archives.

This repository currently has no standalone project license. Contact the maintainer for permission before redistributing the application. Models, dependencies and data providers have their own terms. See [License & technology](public/licenses.mjs) in the app for upstream links, including [Gemma 4](https://huggingface.co/google/gemma-4-E2B-it), [Phi-4 Mini](https://huggingface.co/microsoft/Phi-4-mini-reasoning/blob/main/LICENSE) and [Open-Meteo](https://open-meteo.com/en/terms). Review source and market data rights before sharing generated editions.

Maintained by [Vivek](https://github.com/vivekmlresearch).
