import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { join } from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";
import { worker, audited } from "./intelligence.mjs";
const command = promisify(execFile);
const gemma = "google/gemma-4-e2b",
  phi = "microsoft/phi-4-mini-reasoning";
const cli = join(
  homedir(),
  ".lmstudio",
  "bin",
  process.platform === "win32" ? "lms.exe" : "lms",
);
const lms = async (...args) =>
  (
    await command(cli, args, {
      windowsHide: true,
      timeout: args[0] === "load" ? 240000 : 45000,
      maxBuffer: 4 * 1024 * 1024,
    })
  ).stdout;
const running = async () => JSON.parse(await lms("ps", "--json"));
export async function canCompare() {
  try {
    const { models } = await (
      await fetch("http://127.0.0.1:1234/api/v1/models", {
        redirect: "error",
        signal: AbortSignal.timeout(1800),
      })
    ).json();
    return [gemma, phi].every((key) =>
      models.some((m) => m.key === key && m.format === "gguf"),
    );
  } catch {
    return false;
  }
}
let active = false;
export async function exclusive(task) {
  if (active)
    return {
      error: "The local model is busy. Wait for the current request to finish.",
    };
  active = true;
  try {
    return await task();
  } finally {
    active = false;
  }
}
async function activate(key) {
  if (![gemma, phi].includes(key)) throw Error();
  const current = await running();
  if (current.some((m) => m.identifier === key)) return;
  const other = current.find(
    (m) => m.identifier === (key === gemma ? phi : gemma),
  );
  if (other) {
    if (other.status !== "idle" || other.queued) throw Error("busy");
    await lms("unload", other.identifier);
  }
  await lms(
    "load",
    key,
    "--context-length",
    "4096",
    "--parallel",
    "1",
    "--gpu",
    "0.35",
    "-y",
  );
}
export async function localTrial(data, execute) {
  if (
    typeof data.question !== "string" ||
    !data.question.trim() ||
    data.question.length > 2000 ||
    !(await canCompare())
  )
    return { error: "Enter a prompt and check both models in LM Studio." };
  const results = [];
  const pair = randomUUID();
  let warning;
  try {
    for (const id of data.brain === "compare" ? [gemma, phi] : [phi]) {
      const model = "lmstudio:" + id;
      const run = async () => {
        await activate(id);
        return worker(
          "brain.py",
          {
            thread: pair,
            brain: model,
            question: data.question,
            allowed: [],
            context: {},
            comparison: true,
          },
          async () => {
            throw Error();
          },
        );
      };
      const value = await execute(
        {
          action: "run",
          thread: data.thread,
          app: "Comparison",
          model,
          question: data.question,
        },
        run,
      );
      results.push({ ...value, model });
    }
  } catch {
    warning = "The model switch failed. Check LM Studio and available memory.";
  } finally {
    try {
      await activate(gemma);
    } catch {
      warning = "Could not restore Gemma automatically. Check LM Studio.";
    }
  }
  return results.length
    ? { comparison: results, warning, pair }
    : { error: warning || "No results" };
}
export function compare(data) {
  return localTrial(data, audited);
}
