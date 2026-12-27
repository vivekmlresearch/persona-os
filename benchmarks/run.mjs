import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { agents, workflows } from "../public/agents/catalog.mjs";
import { execute, policies } from "../public/orchestration/engine.mjs";
const target = JSON.parse(
  readFileSync(new URL("./targets.json", import.meta.url)),
);
assert.equal(agents.length, 35);
const report = [];
for (const policy of policies) {
  let hits = 0,
    total = 0,
    top = 0,
    retries = 0,
    leaks = 0;
  const times = [];
  for (let i = 0; i < 525; i++) {
    const { ids } = workflows[i % 15],
      j = Math.floor(i / 15);
    const disabled = j % 2 ? [ids[j % ids.length]] : [];
    const focus = j + 1,
      fault = ids[(j + 1) % ids.length];
    const r = await execute(ids, policy, { disabled, focus, fault });
    const expected = agents.filter(
      (a) => ids.includes(a.id) && !disabled.includes(a.id),
    );
    const score = (a) => a.rank + 3 * (a.id === focus);
    const best = expected.sort((a, b) => score(b) - score(a))[0];
    hits += r.results.length;
    total += expected.length;
    top += Number(best.id === r.results[0]?.id);
    leaks += r.results.filter((a) => disabled.includes(a.id)).length;
    retries += r.events.filter((e) => e.status === "Retry").length;
    times.push(r.ms);
  }
  times.sort((a, b) => a - b);
  report.push({
    policy,
    coverage: hits / total,
    topAccuracy: top / 525,
    retries,
    leaks,
    p95ms: times[498],
  });
  assert.equal(leaks, target.deniedLeaks);
  if (policy === "Parallel") {
    assert.equal(hits / total, target.coverageParallel);
    assert.equal(top, 525);
    assert.equal(retries, 525);
  }
}
console.table(report);
await assert.rejects(execute([1], "Parallel", { signal: AbortSignal.abort() }));
assert.equal((await execute([1, 1], "Parallel")).results.length, 1);
