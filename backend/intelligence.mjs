import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline";
import { randomUUID } from "node:crypto";
import { plan } from "./coordinator.mjs";
import { evaluate } from "./evaluate.mjs";
const path = (s) => fileURLToPath(new URL(s, import.meta.url));
const win = process.platform === "win32";
const venv = path(
  "../.local/brain-env/" + (win ? "Scripts/python.exe" : "bin/python"),
);
const python = existsSync(venv) ? venv : win ? "python" : "python3";
export const brainReady = existsSync(venv);
const sources = [
  "Gmail",
  "Calendar",
  "Tasks",
  "YouTube",
  "Drive",
  "Notes",
  "Folder",
  "SQLite",
];
const publicOps = [
  "view",
  "remember",
  "forget",
  "profile",
  "recall",
  "backup",
  "metrics",
];
const send = (proc, data) => proc.stdin.write(JSON.stringify(data) + "\n");
export async function worker(script, data, read) {
  const proc = spawn(python, ["-I", "-X", "utf8", "-u", path(script)], {
    windowsHide: true,
    stdio: ["pipe", "pipe", "ignore"],
    env: {
      ...process.env,
      LANGSMITH_TRACING: "false",
      LANGCHAIN_TRACING_V2: "false",
      HF_HUB_OFFLINE: "1",
    },
  });
  const limit = setTimeout(
    () => proc.kill(),
    script === "brain.py" ? 275000 : 35000,
  );
  let error;
  proc.on("error", (e) => (error = e));
  proc.stdin.on("error", () => {});
  try {
    const lines = createInterface({ input: proc.stdout });
    send(proc, data);
    if (!read) proc.stdin.end();
    let count = 0;
    for await (const line of lines) {
      const item = JSON.parse(line);
      if (!Object.hasOwn(item, "read")) return item;
      if (
        !read ||
        ++count > 3 ||
        !data.allowed.includes(item.read) ||
        typeof item.query !== "string" ||
        item.query.length > 180
      )
        throw Error();
      let records;
      try {
        const result = await read(item.read, item.query);
        records = result.error
          ? { error: result.error }
          : {
              source: result.source,
              detail: result.detail,
              items: result.results
                .slice(0, 4)
                .map((r, i) => [
                  i + 1,
                  r.title?.slice(0, 200),
                  r.body?.slice(0, 500),
                ]),
            };
      } catch {
        records = { error: "Source unavailable" };
      }
      send(proc, records);
    }
    throw error || Error("Worker stopped");
  } finally {
    clearTimeout(limit);
    proc.kill();
  }
}
const memory = (data) => worker("memory.py", data);
export async function manage(data) {
  if (
    !publicOps.includes(data?.op) ||
    (data.op === "backup" && data.confirm !== true)
  )
    throw Error();
  return memory(data);
}
function auditAnswer(r) {
  if (r.error) return r.error;
  return (
    [
      r.answer,
      r.detail,
      r.draft?.body || r.papers?.map((x) => x.title + " " + x.link).join("\n"),
      !r.answer &&
        r.results?.map((x) => [x.title, x.body].join(" · ")).join("\n"),
      r.trace?.join(" → "),
      r.usage && JSON.stringify(r.usage),
      r.sent ? "Gmail accepted the approved message." : "",
    ]
      .filter(Boolean)
      .join("\n\n") || "No records found."
  );
}
export async function audited(data, run, read, models) {
  const started = performance.now();
  const thread = /^[a-z0-9-]{10,64}$/i.test(data.thread || "")
    ? data.thread
    : randomUUID();
  const turn = randomUUID();
  const question =
    data.action === "deliver"
      ? "Approve delivery of reviewed Gmail digest"
      : data.question || "";
  const brain = data.action === "prompt" ? data.brain || "rules" : "rules";
  if (
    typeof question !== "string" ||
    question.length > 2000 ||
    typeof brain !== "string" ||
    brain.length > 100
  )
    throw Error();
  const event = (kind, text, metrics) =>
    memory({
      op: "event",
      thread,
      turn,
      kind,
      metrics,
      model: brain === "rules" ? data.model || data.app || brain : brain,
      text,
    });
  await event("user", question || "Browse " + data.app);
  let result;
  try {
    if (data.action !== "prompt") result = await run();
    else if (
      (data.research === false || data.provider === "off") &&
      plan(question).topic
    )
      result = {
        error:
          "Paper search is off. Enable OpenAlex or Google Search in settings for dated results.",
      };
    else if (
      brain === "rules" ||
      /^(remember\s*:|recall\b)/i.test(question.trim())
    ) {
      const q = question.trim();
      if (/^remember\s*:/i.test(q)) {
        const text = q.replace(/^remember\s*:\s*/i, "");
        if (!text || text.length > 1000) throw Error();
        await memory({ op: "remember", text });
        result = {
          answer: "Saved to long-term memory.",
          trace: ["SQLite · saved"],
        };
      } else if (
        /^(?:recall\b|what (?:do you (?:know|remember) about me|is my (?:name|profile))|who am i\b|show my (?:profile|memories))/i.test(
          q,
        )
      ) {
        const context = await memory({
          op: "context",
          text: q.replace(/^recall\s*:?\s*/i, ""),
          thread,
        });
        result = {
          answer:
            [
              ...Object.entries(context.profile)
                .filter(([, v]) => v)
                .map(([k, v]) => k + ": " + v),
              ...context.facts,
            ].join("\n") || "No matching saved information.",
          trace: ["Local memory", context.method],
        };
      } else result = await run();
    } else {
      const allowed = [
        ...new Set((data.allowed || []).filter((s) => sources.includes(s))),
      ];
      if (!brainReady)
        result = { error: "Install the V0.2 brain dependencies first." };
      else if (
        brain === "gemini" &&
        (!process.env.GEMINI_API_KEY ||
          !process.env.GEMINI_MODEL ||
          data.consent !== true)
      )
        result = {
          error:
            "Gemini requires server configuration and explicit cloud consent.",
        };
      else if (
        brain !== "gemini" &&
        (!/^(?:gemma4(:[-a-z0-9_.]+)?|lmstudio:[-a-z0-9_.:/]+)$/i.test(brain) ||
          !(await models()).includes(brain))
      )
        result = {
          error:
            "Local model unavailable. Refresh status after loading it. Nothing was sent to a cloud model.",
        };
      else {
        const context =
          data.context === true
            ? await memory({ op: "context", thread, text: question })
            : {};
        let research;
        if (plan(question).topic && data.research !== false) {
          research = await run();
          if (research.error) return await finish(research);
          if (!research.papers?.length) return await finish(research);
        }
        const output = await worker(
          "brain.py",
          {
            brain,
            thread,
            question,
            allowed: research ? [] : allowed,
            consent: data.consent === true,
            context,
            evidence: research
              ? [{ source: "OpenAlex", records: research.papers }]
              : [],
          },
          read,
        ).catch(() => ({ error: "Model unavailable." }));
        if (
          research &&
          (output.error ||
            /cannot fulfill|unable to fulfill|knowledge cutoff|training cutoff|do not have access/i.test(
              output.answer,
            ))
        ) {
          return await finish({
            ...research,
            usage: output.usage,
            notice:
              "Model commentary unavailable. Showing verified publication records and any prepared preview.",
          });
        }
        result = {
          ...research,
          ...output,
          trace: [
            ...(research?.trace || []),
            ...(output.trace || []),
            context.method || "Memory off",
          ],
        };
      }
    }
  } catch {
    result = {
      error:
        "The request could not complete. Check the source and brain settings. No automatic retry.",
    };
  }
  return finish(result);
  async function finish(value) {
    try {
      if (data.action !== "deliver") {
        value.metrics = evaluate(
          question || "Browse " + data.app,
          value,
          brain === "rules" ? data.model || "Local tools" : brain,
          performance.now() - started,
        );
      }
      await event(
        value.error ? "error" : "assistant",
        auditAnswer(value),
        value.metrics,
      );
    } catch {
      return {
        ...value,
        auditWarning:
          "Audit write failed. Check delivery status before retrying.",
      };
    }
    return value;
  }
}
