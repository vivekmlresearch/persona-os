const groups = [
  [
    "Models and inference",
    [
      [
        "Gemma 4 E2B",
        "Apache 2.0",
        "Default local reasoning and newspaper generation. GGUF Q4_K_M via LM Studio.",
        "https://huggingface.co/google/gemma-4-E2B-it",
      ],
      [
        "Microsoft Phi-4 Mini Reasoning",
        "MIT",
        "Local second opinion and comparison. GGUF Q4_K_M.",
        "https://huggingface.co/microsoft/Phi-4-mini-reasoning/blob/main/LICENSE",
      ],
      [
        "Potion Base 8M",
        "MIT",
        "Local 256-dimensional text embeddings for memory retrieval.",
        "https://huggingface.co/minishlab/potion-base-8M",
      ],
      [
        "Gemini",
        "Google API terms",
        "Optional hosted generation and Google Search grounding. Usage charges may apply.",
        "https://ai.google.dev/gemini-api/terms",
      ],
      [
        "LM Studio",
        "Desktop software terms",
        "Local inference server, model manager and lms CLI. Each model has its own license.",
        "https://lmstudio.ai/terms",
      ],
      [
        "Ollama",
        "MIT · runtime",
        "Alternative local runner for Gemma. The legacy CLI supports a separately licensed Gemma 3 model.",
        "https://github.com/ollama/ollama/blob/main/LICENSE",
      ],
      [
        "Gemma 3",
        "Gemma terms",
        "Optional legacy CLI model only.",
        "https://ai.google.dev/gemma/terms",
      ],
    ],
  ],
  [
    "Agents and data",
    [
      [
        "LangGraph",
        "MIT",
        "Plans, gathers evidence and synthesizes answers.",
        "https://github.com/langchain-ai/langgraph",
      ],
      [
        "MCP Python SDK",
        "MIT",
        "In-process FastMCP tool registry.",
        "https://github.com/modelcontextprotocol/python-sdk",
      ],
      [
        "A2A Python SDK",
        "Apache 2.0",
        "Typed messages between the supervisor and specialists.",
        "https://github.com/a2aproject/a2a-python",
      ],
      [
        "Model2Vec / Model2Vec Rust",
        "MIT",
        "Computes local embedding vectors.",
        "https://github.com/MinishLab/model2vec",
      ],
      [
        "SQLite",
        "Public domain",
        "Notes, profile, long-term facts, evaluations and activity history.",
        "https://sqlite.org/copyright.html",
      ],
      [
        "sqlite-vec",
        "MIT or Apache 2.0",
        "Vector similarity in SQLite.",
        "https://github.com/asg017/sqlite-vec",
      ],
      [
        "HTTPX",
        "BSD 3-Clause",
        "Model transport for Python.",
        "https://github.com/encode/httpx",
      ],
      [
        "Google Cloud Python clients",
        "Apache 2.0 · SDKs",
        "Optional Firestore snapshots, authentication and Cloud Storage requests. Hosted services have separate terms.",
        "https://github.com/googleapis/python-firestore",
      ],
    ],
  ],
  [
    "Interface and platform",
    [
      [
        "HTML, CSS, JavaScript and SVG",
        "Web standards",
        "Native browser interface, charts, agent graph and newspaper layouts.",
        "https://developer.mozilla.org/",
      ],
      [
        "Lucide",
        "ISC and MIT notices",
        "Bundled interface icons. See the included notices.",
        "./LUCIDE-LICENSE.txt",
      ],
      [
        "Node.js",
        "MIT plus bundled notices",
        "HTTP server, OAuth, orchestration and connectors.",
        "https://github.com/nodejs/node/blob/main/LICENSE",
      ],
      [
        "Python",
        "PSF license",
        "Local model and database workers.",
        "https://docs.python.org/3/license.html",
      ],
      [
        "Playwright",
        "Apache 2.0",
        "Browser verification, screenshots and PDF printing. Browser binaries have separate terms.",
        "https://github.com/microsoft/playwright",
      ],
      [
        "Prettier",
        "MIT",
        "Development formatting.",
        "https://github.com/prettier/prettier",
      ],
    ],
  ],
  [
    "Hosted services and editorial sources",
    [
      [
        "Google APIs",
        "Google API terms",
        "OAuth, Gmail, Calendar, Drive, Tasks and YouTube. A grant controls access to user data.",
        "https://developers.google.com/terms",
      ],
      [
        "Microsoft Graph",
        "Microsoft API terms",
        "Optional Outlook and Teams metadata probes.",
        "https://learn.microsoft.com/legal/microsoft-apis/terms-of-use",
      ],
      [
        "OpenAlex",
        "CC0 metadata",
        "Publication discovery. Original articles and abstracts may be protected.",
        "https://openalex.org/",
      ],
      [
        "Crossref",
        "Source-specific rights",
        "Bibliographic metadata for the CLI.",
        "https://www.crossref.org/documentation/retrieve-metadata/",
      ],
      [
        "GitHub API",
        "GitHub terms",
        "Repository activity and release feeds.",
        "https://docs.github.com/en/site-policy/github-terms/github-terms-of-service",
      ],
      [
        "Yahoo Finance",
        "Index quotes",
        "Subject to provider terms. Check redistribution rights before sharing.",
        "https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html",
      ],
      [
        "Open-Meteo",
        "CC BY 4.0 data",
        "Optional forecast and geocoding. Check API service terms for commercial use.",
        "https://open-meteo.com/en/terms",
      ],
      [
        "Research and news feeds",
        "Publisher terms",
        "OpenAI news, Hugging Face blog and Daily Papers, arXiv and linked publications retain their respective rights.",
        "https://huggingface.co/papers",
      ],
    ],
  ],
];
export function licenses() {
  return (
    "<section><h3>About this inventory</h3><p>Includes optional integrations. A listing does not mean a model is active. Check upstream terms before distribution. No project-wide license file is included with this checkout.</p></section>" +
    groups
      .map(
        ([name, entries]) =>
          "<h2>" +
          name +
          '</h2><div class="grid">' +
          entries
            .map(
              ([title, license, role, link]) =>
                "<section><h3>" +
                title +
                "</h3><p>" +
                role +
                '</p><a style="color:var(--accent)" target="_blank" rel="noopener noreferrer" href="' +
                link +
                '">' +
                license +
                " ↗</a></section>",
            )
            .join("") +
          "</div>",
      )
      .join("")
  );
}
