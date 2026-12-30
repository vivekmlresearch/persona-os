# PersonaOS V0.2 on a trusted local computer

## Playground home and evaluation

The local home screen selects loaded Gemma 4 before other models. Enter submits and Shift+Enter inserts a line break. A dated paper request uses live OpenAlex metadata before Gemma writes commentary. Under Sources, permissions & model settings, choose Off to prevent paper searches or Google Search to use optional Gemini grounding. Sending mail always requires approval.

Recent performance shows three completed chat or individual-agent attempts including errors. Older rows use second-resolution audit timestamps. New rows record elapsed model-call time and overall server time. Output tokens per second divides the provider's completion count by the combined model-call time, including processing and planning. It can include internal reasoning tokens. Term overlap and distinct numbered references provide review signals. Neither measures factual accuracy.

## The AI Review

Choose AI newspaper, select A4 or A3, adjust the optional focus and select Generate newspaper. Gemma 4 must be loaded in LM Studio. The generator polls Google Research, DeepMind, OpenAI, Anthropic, Microsoft, Amazon, Meta, Apple and Netflix first, with Hugging Face and OpenAlex as backups. Ranking uses recent records (maximum 14 days old), topic overlap and your local goals and preferences. Feed outages can reduce coverage. An issue requires eight distinct stories. The first two pages each include a concept explainer, a reference architecture and technical reading links. Release tags come from the projects' latest releases on GitHub. Abstracts and announcements can contain unverified claims. Check the linked sources.

Page 3 is the **Executive Summary** for directors, VPs and executives. Four recent company announcements inform product decisions, pilot metrics and a rollout framework. The desk samples selected [Fortune 500](https://www.fortune.com/ranking/fortune500/) companies through official feeds from Amazon, Google, Meta, Microsoft, NVIDIA and Salesforce. It favors different companies and uses a 30-day window. Proposed actions and metrics are editorial suggestions.

Seven city temperatures from Open-Meteo and six index changes from Yahoo Finance appear on the front page. Missing data displays as a dash. If you enter a city, its name is sent to Open-Meteo for geocoding and a forecast. The forecast is labeled with the resolved place and date. With no weather data the masthead shows inference throughput. See [Open-Meteo terms and attribution](https://open-meteo.com/en/terms).

Each successful run writes a new PDF and JSON metadata under `.local/newspapers/`. Open the archive to view earlier issues. The optional server environment variable `PERSONA_NEWS_BUCKET` enables a private Google Cloud Storage PDF copy under `newspapers/`. Use Application Default Credentials with object creation access to a dedicated private bucket. PDFs include the focus line, which may come from profile goals. Only enable mirroring if this information may be shared with the bucket. No overwrite is allowed. Upload failure leaves a local issue with a warning. The index is local and there is no automatic cloud restore. Storage and API charges can apply.

Start the local server with `./start.ps1`. Open [Memory](http://127.0.0.1:8791/#memory) to edit your profile, add durable facts, search or forget them, and review a day of conversation history. Open [Agent Playground](http://127.0.0.1:8791/#playground) to run a request. Local tools support `Remember: I prefer short summaries` and `Recall: response style` without an LLM.

## Reproduce the Windows setup

The following commands are for a fresh checkout. Python 3.12 and Node are required. The virtual environment and embedding weights stay under the ignored .local directory.

```powershell
python -m venv .local/brain-env
.\.local\brain-env\Scripts\python.exe -m pip install -r requirements-brain.txt
.\.local\brain-env\Scripts\python.exe -c "from model2vec import StaticModel; StaticModel.from_pretrained('minishlab/potion-base-8M').save_pretrained('.local/embeddings')"
.\.local\brain-env\Scripts\python.exe -B tests/brain.py
node tests/playground.mjs
```

The local [Model2Vec embedding model](https://huggingface.co/minishlab/potion-base-8M) produces 256-dimensional vectors. SQLite Vec ranks saved facts by cosine similarity. Recall uses keyword matching if the model or extension is unavailable. Do not substitute a different embedding model without rebuilding the stored vectors.

## Select a model

With both LM Studio models installed, select **Compare · Gemma 4 + Phi-4 Mini** to run a prompt twice, or **Microsoft Phi-4 Mini Reasoning** to run a standalone local question. Comparison disables all tools and context, uses the same 800-token generation limit for both models, records each result and attempts to restore Gemma. It can unload an idle model, so avoid concurrent work in LM Studio. Switching uses the standard LM Studio CLI path in the home directory. Keep the local server on port 1234. Allow several minutes for model switching on laptops.

### LM Studio

Load a Google Gemma 4 or Microsoft Phi-4 GGUF model in LM Studio. Start the local server on 127.0.0.1 port 1234. The following PowerShell commands use the LM Studio CLI and assume the model has already been downloaded.

```powershell
lms server start --bind 127.0.0.1 --port 1234
lms load google/gemma-4-e2b --context-length 4096 --parallel 1 --gpu 0.35
node tests/studio.mjs
```

Choose **Refresh status** in Agent Playground. Choose the loaded LM Studio model in **Brain** for general chat or **Analysis** to summarize records from one connector. Each request uses the loaded instance ID from the local API. If you unload or switch models, refresh status again. On a 4 GB GPU, use one model at a time. The server binds to loopback and does not require a cloud key. No fallback to cloud inference occurs. The 4,096-token context includes input and output. For lengthy notes or history, narrow the search or start a new conversation.

### Other options

* Local tools is the default and runs without generative inference. For offline use, avoid online connectors, cloud-first Notes and paper search. Select SQLite or Folder for strictly local records.
* For [Gemma 4](https://ollama.com/library/gemma4/tags), install Ollama on a machine with sufficient free disk and RAM, then run `ollama pull gemma4:e2b`. PersonaOS checks the loopback Ollama server on port 11434. Refresh status after loading a local model. Avoid cloud forwarding. Local model failures never switch to Gemini automatically.
* For Gemini, configure GEMINI_API_KEY and GEMINI_MODEL in the server process environment and restart. Use an available Gemini model ID that supports generateContent and JSON output. Keep the API key separate from Google OAuth credentials, outside public files and chat. Choosing Gemini requires consent per request. It can incur charges. Tokens shown are provider-reported counts, not a cost cap.
* Enable context to include the profile, up to five semantically related facts and up to four recent completed turns in this conversation. A new conversation changes the thread ID. Resume a prior thread from Memory. Check the selected context before sending confidential data to a cloud service. Past turns may still contain information removed from saved facts.
* The LangGraph planner can choose up to three explicitly enabled read sources. Specialist calls use A2A SDK messages and a local FastMCP tool registry inside the same process. There is no public A2A endpoint or remote MCP discovery. The Node host independently restricts reads. Paper research uses the existing coordinator when enabled. Sending a digest requires separate Gmail consent and a one-use approval. A model cannot approve delivery.

## Data boundaries

The local Run history and Live traces tabs read a paginated activity log in `.local/memory.sqlite3`. Workflow records include inputs, timing, results and events. Stopped workflows preserve the partial trace if the server processes cancellation. Playground responses, dashboard decisions, policy evaluations and newspaper creation events share the archive. Only completed workflow records can be replayed. The browser's approved-run list is a separate convenience cache. Clearing it does not erase the database. Existing chat records from before the activity log remain in Memory. Back up the entire local directory with the server stopped. Daily JSON exports and Firestore snapshots are not full system backups.

The local API assumes one trusted OS user. Other browsers and programs on this computer can access the same memory. OAuth sessions are browser-specific, but the memory database is shared. Do not use this server for multiple users. Local storage is unencrypted. Protect the computer and backups.

The SQLite database at `.local/memory.sqlite3` records new Playground prompts, response text or summaries, failures, timestamps, conversation IDs and model identifiers. Audit days use the server computer's local time. SQL triggers block ordinary edits and deletion of audit rows. This is not tamper-proof storage. There is no automatic retention limit. Forget removes a fact from active retrieval. Conversation exports and backups remain separate. Exported JSON contains personal data.

The memory database stays local independently of the Notes connector. For optional Firestore snapshots set PERSONA_MEMORY_PROJECT to a dedicated project and configure Application Default Credentials with appropriate data permissions. Restart and confirm a backup in Memory. This writes the profile, saved facts and selected day's audit into a new persona_memory document with facts and audit subcollections. Only snapshots with status complete are usable. An interrupted backup may leave an incomplete document. Firestore can charge for writes and storage. Automatic synchronization and remote restore are not implemented.
