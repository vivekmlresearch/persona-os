# Local metadata and model experiments

## Connect Apps on Windows

1. Create a Google Cloud project named PersonaOS Test. Enable Gmail API, Google Calendar API, Google Drive API, Google Tasks API and YouTube Data API v3 in APIs & Services → Library.
2. In Google Auth Platform, set the branding and contact emails. Choose External, keep Testing status and add the exact Gmail address under Audience → Test users.
3. In Data Access, add the five Google scopes listed below. Each full scope starts with https://www.googleapis.com/auth/ followed by the listed name.
4. Under Clients, create a Web application. Register exactly http://127.0.0.1:8791/connect/callback as an authorized redirect URI. Download its JSON directly into the ignored .local folder as google.json. Keep this file private and outside public/.
5. Run .\start.ps1 and visit http://127.0.0.1:8791/connect. Select Connect & test and sign in with the test account for each app. Start with Drive and one dummy file. A missing result list may mean an empty account.

Open [Agent Playground](http://127.0.0.1:8791/#playground) for live queries. The local server keeps each app token in memory for up to one hour. Restarting the server or disconnecting removes access locally. Google may retain consent until you revoke it in your Google Account. Each connector can use a different account. Verify the account at sign-in. The CLI below uses separate credentials.

## Live Playground

Run the server only on a trusted single-user computer. Local files and database access are shared by browsers on this computer. Each Google session uses an HttpOnly browser cookie. The local-only API rejects foreign origins and is disabled in containers, Cloud Run and static demos. Dashboard permissions and sample workflows do not govern live sources. Manage those separately in Connectors. Refresh status performs live API and database reads and can consume quota.

* Gmail reads up to 15 inbox IDs and selected headers and labels. Try “show unread emails” or enter a sender. TextRank selects verbatim highlights from matching titles or note excerpts. It does not generate answers. Ollama is optional. With an installed local chat model running on port 11434, refresh status and choose it for a question over the top ten ranked records. Do not enable cloud forwarding on that server. Treat model answers as untrusted.
* For files, place UTF-8 Markdown or plain text directly under `.local/notes/`. For SQLite, install Python 3.10+ as python on Windows or python3 elsewhere. Add a local note in the Playground. The table persona_notes is created in `.local/persona.sqlite3`. Files are stored unencrypted. Protect the directory and its backups.
* For cloud-first reads, install `python -m pip install "google-auth[requests]>=2.30,<3"` in the interpreter used by the server. Configure Application Default Credentials for a read-only identity with access to a dedicated Firestore project. Set `$env:PERSONA_FIRESTORE_PROJECT="your-project-id"` before starting the server. Use the default database and collection `persona_notes` with string fields title and body and a timestamp updatedAt. The adapter uses [Firestore listDocuments](https://firebase.google.com/docs/firestore/reference/rest/v1/projects.databases.documents/list). Database reads may incur charges.
* Choose Notes for cloud-first reads. Unconfigured, failed or denied cloud access produces a visible SQLite fallback. An empty successful response stays empty. Local database explicitly reads SQLite. Saving a note always writes locally. There is no replication. Shared hosting requires separate identity, authorization, storage isolation and secret management.

## Ask PersonaOS

Open Agent Playground and choose **Try research + email**. Use a pattern like “Find three papers about AI agents published in December 2026 and email me”. For single-source searches, name Gmail, calendar, notes, Drive, files, task lists or YouTube. The supervisor uses deterministic routing and supports one topic and one optional month/year or year. It does not schedule requests.

OpenAlex supplies publication metadata. Set OPENALEX_API_KEY on the server if required. The ranking considers up to 75 candidates and uses title match, publication type and citations. Preprints are labeled. Metadata and ranking cannot establish scientific quality. For optional [Google Search grounding](https://ai.google.dev/gemini-api/docs/google-search), set GEMINI_API_KEY and GEMINI_MODEL to a search-capable model on the server, then restart. Select Google Search in the prompt form. This sends the topic and date to Gemini, can incur charges and gives extra weight to OpenAlex candidates mentioned by the grounded response. Only OpenAlex records are included in emails.

For delivery, add `https://www.googleapis.com/auth/gmail.send` under Google Auth Platform → Data Access for the testing client. **Enable Gmail sending** requests both metadata and send access for the chosen account. The Google scope permits sending to other recipients, so the backend independently restricts delivery to the account returned by Gmail's profile endpoint. Normal Connect remains read-only. Check the preview and click **Approve & send to myself** once. Approval is bound to the active Gmail grant and expires after ten minutes or on replacement. No retry is automatic. If a response is lost, inspect Sent before rerunning. Preview text is held in server memory and never saved as a Gmail draft.

## CLI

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
