import { read, profiles } from "../connectors/providers.mjs";
import { execute } from "../public/orchestration/engine.mjs";
import { workflows } from "../public/agents/catalog.mjs";
const [scenario = "1", provider = "rules", ...sources] = process.argv.slice(2);
const flow = workflows[Number(scenario) - 1];
if (
  !flow ||
  !["rules", "gemma", "gemini"].includes(provider) ||
  sources.some((s) => !Object.hasOwn(profiles, s))
)
  throw Error(
    "Expected workflow 1–15, rules/gemma/gemini, optional provider names",
  );
const r = await execute(flow.ids, "Parallel");
console.log(flow.name, "· synthetic findings");
const evidence = r.results.map((a) => [a.source, a.finding, a.action]);
console.table(evidence);
for (const source of new Set(sources)) {
  try {
    console.log("Live metadata", await read(source));
  } catch {
    console.error(
      source,
      "unavailable. Check credentials, scopes and connectivity.",
    );
    process.exitCode = 1;
  }
}
if (provider !== "rules") {
  const local = provider === "gemma";
  const model = local
    ? process.env.GEMMA_MODEL || "gemma3"
    : process.env.GEMINI_MODEL;
  if (
    !model ||
    !/^[-a-zA-Z0-9.:_]+$/.test(model) ||
    (!local && !process.env.GEMINI_API_KEY)
  )
    throw Error("Configure model and provider credentials");
  const prompt =
    "Write a short prioritized action brief citing each source. Use only this synthetic evidence: " +
    JSON.stringify(evidence);
  const url = local
    ? "http://127.0.0.1:11434/api/generate"
    : "https://generativelanguage.googleapis.com/v1beta/models/" +
      model +
      ":generateContent";
  const body = local
    ? { model, prompt, stream: false, options: { num_predict: 512 } }
    : {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 512 },
      };
  const response = await fetch(url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(90000),
    headers: {
      "Content-Type": "application/json",
      ...(!local ? { "x-goog-api-key": process.env.GEMINI_API_KEY } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error("Model HTTP " + response.status);
  const answer = await response.json();
  const summary = local
    ? answer.response
    : answer.candidates?.[0]?.content?.parts?.map((p) => p.text).join(" ");
  if (!summary) throw Error("No model output");
  console.log(model, JSON.stringify(summary));
}
