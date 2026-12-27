# Local metadata and model experiments

Use Node 22. Run from the repository root. The CLI accepts a workflow number, summary provider and optional case-sensitive metadata sources. The default is deterministic and offline.

```sh
node backend/brief.mjs 1 rules GitHub Crossref
node backend/brief.mjs 2 rules Calendar Drive
node backend/brief.mjs 3 gemma
node backend/brief.mjs 1 gemini
```

Only use accounts you control and authorized short-lived access tokens obtained from your provider's OAuth client. This repository does not issue or refresh them. Supply secrets via the process environment. Never commit tokens or place them in browser code. Directory administrators may need to approve access. The CLI reads a single page and reports its count, never a total. Provider failures are isolated. No provider response enters a model prompt or browser history. An empty provider response without a result array is treated as unavailable.

| Source | Variable | Read access |
|---|---|---|
| GitHub | optional GITHUB_TOKEN | [Public repository commits](https://docs.github.com/en/rest/commits/commits) |
| Crossref | none | [Public works](https://www.crossref.org/documentation/retrieve-metadata/rest-api/) |
| Gmail | GOOGLE_ACCESS_TOKEN | [gmail.metadata](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/list) |
| Calendar | GOOGLE_ACCESS_TOKEN | [calendar.events.readonly](https://developers.google.com/workspace/calendar/api/v3/reference/events/list) |
| Drive | GOOGLE_ACCESS_TOKEN | [drive.metadata.readonly](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/list) |
| Tasks | GOOGLE_ACCESS_TOKEN | [tasks.readonly](https://developers.google.com/workspace/tasks/reference/rest/v1/tasklists/list) |
| YouTube | GOOGLE_ACCESS_TOKEN | [youtube.readonly](https://developers.google.com/youtube/v3/docs/subscriptions/list) |
| Outlook | GRAPH_ACCESS_TOKEN | [Mail.ReadBasic](https://learn.microsoft.com/en-us/graph/api/user-list-messages) |
| Teams | GRAPH_ACCESS_TOKEN | [Team.ReadBasic.All](https://learn.microsoft.com/en-us/graph/api/user-list-joinedteams) |
| OpenAlex | OPENALEX_API_KEY | [Works search](https://developers.openalex.org/) |

Google scope names use the https://www.googleapis.com/auth/ prefix. Enable each API before use. Check account eligibility, quotas and pricing with the provider. Run separate commands with narrowly scoped tokens where appropriate.

Gemma uses [Ollama generate](https://docs.ollama.com/api/generate) on loopback. Install and pull gemma3 or set GEMMA_MODEL to an installed Gemma tag. Gemini requires GEMINI_API_KEY and GEMINI_MODEL set to an available model ID for [generateContent](https://ai.google.dev/api/generate-content). Check [region eligibility](https://ai.google.dev/gemini-api/docs/available-regions) and [pricing](https://ai.google.dev/gemini-api/docs/pricing) first. Explicit Gemini invocation sends only synthetic scenario records to Google and can incur charges. Each invocation requests a maximum of 512 output tokens. Model output is printed for human review. No output is executed.
