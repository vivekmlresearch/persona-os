# PersonaOS

Github Pages: https://vivekmlresearch.github.io/persona-os/

[Launch the public demo](https://vivekmlresearch.github.io/persona-os/) · [CI and deployments](https://github.com/vivekmlresearch/persona-os/actions) · [Integration guide](docs/providers.md)

An executable research sandbox for comparing how a supervisor selects and schedules specialists. The browser and Node server share one deterministic engine. All dashboard evidence is synthetic. No sign-in, external writes or model charges are required.

![PersonaOS running a morning briefing in Edge](dashboard.png)

## Try it

1. Run **Morning briefing**. Click an agent or trace to inspect the input source, dependency list, timing and output.
2. Disable Mail in Permissions. Rerun and inspect the denied event. Change the priority in Memory to see how ranking changes.
3. Select **Review local save**, approve it and replay from Run history. Settings and the most recent 20 approved runs stay in this browser profile. Clear them in Settings.
4. Open Evaluation lab. Compare the same workflow under 20 scheduling and selection policies. Try building a new workflow with up to eight specialists.

## Run locally

Use Node 22 or newer. No runtime packages are required. From the repository root run `npm start`, `.\start.ps1` on Windows or `sh start.sh` on Linux/macOS. Open http://127.0.0.1:8791 and look for **Local**. Override PORT if busy. Stop with Ctrl+C. The browser-only fallback is labeled Browser demo.

For a command-line briefing run `node backend/brief.mjs 1 rules GitHub Crossref`. This reads two public APIs and prints sample counts separately from the synthetic recommendations. See the [guide](docs/providers.md) for model and OAuth settings.

## Design

```mermaid
flowchart LR
  UI[Browser] -->|Pages| Engine
  UI -->|Local or Cloud Run POST| API[Node gateway]
  API --> Engine[Policy planner]
  Engine --> B[Bounded groups]
  B --> P[Permission check]
  P --> F[Fixture reader]
  F --> R[Rank and cite]
  R --> T[Events and metrics]
  T --> UI
  UI -->|Save approval| H[Browser history]
  CLI --> M[Optional model summary]
  CLI --> C[Read-only metadata probes]
```

Native ES modules keep the Pages artifact self-contained. One execution engine makes policies testable without a network. The tradeoff is a single-process supervisor without distributed task durability. Each run has at most eight distinct agents, finite groups and one retry for injected test failures. Independent requests share no user state. Server capacity is limited to 24 concurrent streams per instance. Client disconnect cancels remaining work. A running timer can finish before cancellation takes effect.

- [Agent definitions and workflows](public/agents/catalog.mjs) include version, role, synthetic source, priority, action and limits. Specialists read curated records. They do not independently reason over mail or documents.
- [Engine](public/orchestration/engine.mjs) ranks by fixture priority plus three for a remembered specialist. Lower ID breaks ties. Edges show scheduling dependencies. The browser simulates waiting for I/O. Replay preserves the original timestamps with compressed playback.
- [Diagnostics](public/evaluation/metrics.mjs) count outcomes, provenance, retries, scheduling, preferences and timing. Zero tokens and spend reflect the absence of dashboard model calls. Hosting costs are separate.
- [Server](backend/server.mjs) exposes GET /api/health and POST /api/run. Send application/json such as `{"ids":[1,3],"policy":"Parallel","disabled":[],"focus":0}`. Each newline-delimited JSON object contains an event or final result. Invalid requests yield 400, oversized payloads 413, unsupported content types 403 and saturation 429. Only synthetic identifiers are accepted. Disabled-agent checks are scenario controls. They are unsuitable for authorizing real accounts.

## Tests and findings

Run `npm ci`, `npm test`, `node tests/providers.mjs` and `npm run e2e`. Install Chromium with `npx playwright install --with-deps chromium` on Linux. Windows tests use installed Edge. Regenerate the checked-in icon subset with `node icons.cjs`.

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

## Deployment

GitHub Pages uses [Actions](.github/workflows/pages.yml) to test and upload only public/ on main. Select GitHub Actions as the Pages source in a fork. If a run fails inspect the test job before retrying. Relative assets support repository subpaths.

For containers use `docker build -t persona-os .` then `docker run --rm -p 127.0.0.1:8791:8080 persona-os`. Use the [Cloud Run deployment script](infrastructure/deploy.sh) from the repo root with an explicit project and region. It requires gcloud authentication, enabled Cloud Run, Artifact Registry and Cloud Build services, billing and deployment permissions. Review [source deployment prerequisites](https://cloud.google.com/run/docs/deploying-source-code) and [regions](https://cloud.google.com/run/docs/locations). Run `sh infrastructure/deploy.sh PROJECT REGION` then `gcloud run services proxy persona-os --project PROJECT --region REGION --port 8791` with the local server stopped. The private service serves its own UI. Pages stays isolated. Minimum instances zero, maximum three requested, concurrency 16. Budget for build minutes, stored images, CPU, memory, requests, logging and egress using [Cloud Run pricing](https://cloud.google.com/run/pricing). Scaling limits cannot guarantee a billing cap.

## Implementation status

| Area | Status |
|---|---|
| Pages, Node streaming, permissions, cancellation, history and replay | Tested in a browser |
| 35 specialist definitions, 15 scenarios, scheduler, comparison lab and metrics | Working with synthetic inputs |
| 20 policy variants | Tested. Includes batching, priority, source grouping, selection and simulated latency budgets. Debate, negotiation and decentralized protocols remain pending |
| Provider metadata | GitHub and Crossref live reads verified. Eight other adapters tested with fixtures |
| Gemma and Gemini CLI | Optional, unverified inference. Requires local model or authorized key |
| Docker and private Cloud Run | Deployment files prepared. Container engine and cloud deployment unverified |
| Production platform | Pending distributed A2A/MCP, ADK, A2UI, Angular/Flutter, additional UI modules, OAuth lifecycle, webhooks, external writes, durable tenant memory, immutable audit, enforced spending budgets and statistical model evaluation |

Never put private data or credentials in public/. Browser storage is readable by anyone sharing your browser profile. Keep personal integrations outside this demo until identity, tenant isolation, secret rotation, retention and approval controls have been reviewed.
