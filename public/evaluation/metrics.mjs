import { agents } from "../agents/catalog.mjs";
export function metrics(run) {
  const { events, ids, results, focus, ms } = run;
  const count = (s) => events.filter((e) => e.status === s).length;
  const read = events.filter((e) => e.status === "Reading");
  const unique = new Set(read.map((e) => e.agent)).size;
  const durations = results.map((r) => r.duration).sort((a, b) => a - b);
  const scores = results.map((r) => r.score);
  const mean = (xs) =>
    xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  const parity = results.filter((r) => r.finding === agents[r.id - 1].finding);
  const denied = events
    .filter((e) => e.status === "Denied")
    .map((e) => e.agent);
  const first = events.find((e) => e.status === "Done");
  return {
    requested: ids.length,
    activated: unique,
    returned: results.length,
    coverage: run.coverage,
    skipped: ids.length - unique - denied.length,
    denied: denied.length,
    unauthorizedReads: read.filter((e) => denied.includes(e.agent)).length,
    toolCalls: read.length,
    retries: count("Retry"),
    timeouts: count("Timeout"),
    completionRate: unique ? results.length / unique : null,
    duplicateOutputs: results.length - new Set(results.map((r) => r.id)).size,
    uniqueSources: new Set(results.map((r) => r.source)).size,
    citationCount: results.filter((r) => r.source).length,
    fixtureMatches: parity.length,
    preferenceHits: results.filter((r) => r.id === focus).length,
    meanPriority: mean(scores),
    topPriority: scores[0] ?? null,
    priorityTies: scores.filter((x) => x === scores[0]).length,
    events: events.length,
    dependencyEdges: events
      .filter((e) => e.status === "Reading" && !e.attempt)
      .reduce((n, e) => n + e.parents.length, 0),
    elapsedMs: ms,
    firstResultMs: first?.ms ?? null,
    minToolMs: durations[0] ?? null,
    maxToolMs: durations.at(-1) ?? null,
    meanToolMs: mean(durations),
    medianToolMs: durations[Math.floor(durations.length / 2)] ?? null,
    totalToolMs: durations.reduce((a, b) => a + b, 0),
    modelTokens: 0,
    modelCostUSD: 0,
    externalWrites: 0,
  };
}
