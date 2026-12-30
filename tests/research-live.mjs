// Opt-in integration check. Uses live OpenAlex and local LM Studio, isolated audit and no OAuth.
import assert from "node:assert/strict";
import { cp, readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
const tmp = await mkdtemp(join(tmpdir(), "persona-live-"));
try {
  for (const folder of ["backend", "connectors"])
    await cp(folder, join(tmp, folder), { recursive: true });
  const runtime = join(tmp, "backend/intelligence.mjs");
  const source = await readFile(runtime, "utf8");
  await writeFile(
    runtime,
    source.replaceAll(
      "../.local/brain-env/",
      pathToFileURL(resolve(".local/brain-env")).href + "/",
    ),
  );
  const { handlePlayground } = await import(
    pathToFileURL(join(tmp, "backend/playground.mjs"))
  );
  const api = (data) => handlePlayground({ headers: {} }, data);
  const r = await api({
    action: "prompt",
    brain: "lmstudio:google/gemma-4-e2b",
    provider: "openalex",
    question:
      "Pick me three best research papers about AI Agent published in Dec 2026 & send me an email",
  });
  assert.equal(r.papers?.length, 3, r.error);
  assert.ok(r.papers.every((p) => p.date.startsWith("2026-12")));
  assert.ok(r.draft.body.includes(r.papers[0].link));
  assert.equal(r.draft.approval, undefined);
  assert.ok(r.answer, r.notice);
  assert.ok(r.metrics.speed > 0);
  const { rows } = await api({ action: "memory", memory: { op: "metrics" } });
  assert.equal(rows[0].speed, r.metrics.speed);
  console.log(r.metrics);
} finally {
  await rm(tmp, { recursive: true, force: true });
}
