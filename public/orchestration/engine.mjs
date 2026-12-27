import { agents } from "../agents/catalog.mjs";
export const policies = [
  "Single",
  "Sequential",
  "Parallel",
  "Pairs",
  "Priority first",
  "Top three",
  "Urgent only",
  "Source groups",
  "Preference first",
  "Deadline tiers",
  "Leader then team",
  "Team then reviewer",
  "Urgency split",
  "Adaptive width",
  "Fastest first",
  "Longest first",
  "Balanced pairs",
  "One per source",
  "Latency budget",
  "Priority quorum",
];
export const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const weight = (a) => 1 + (a.id % 4) / 5;
export function plan(ids, policy, focus = 0) {
  const list = [...new Set(ids)].map((id) => agents[id - 1]).filter(Boolean);
  const sorted = [...list].sort((a, b) => b.rank - a.rank);
  const fast = [...list].sort((a, b) => weight(a) - weight(b));
  const tiers = (key) =>
    [...new Set(sorted.map(key))].map((k) =>
      sorted.filter((a) => key(a) === k),
    );
  switch (policy) {
    case "Preference first":
      return [
        list.filter((a) => a.id === focus),
        list.filter((a) => a.id !== focus),
      ];
    case "Deadline tiers":
      return tiers((a) => a.rank);
    case "Leader then team":
      return [list.slice(0, 1), list.slice(1)];
    case "Team then reviewer":
      return [list.slice(0, -1), list.slice(-1)];
    case "Urgency split":
      return tiers((a) => a.rank >= 8);
    case "Adaptive width": {
      const groups = [],
        remaining = [...sorted];
      while (remaining.length)
        groups.push(remaining.splice(0, remaining[0].rank >= 8 ? 3 : 2));
      return groups;
    }
    case "Fastest first":
      return fast.map((a) => [a]);
    case "Longest first":
      return fast.reverse().map((a) => [a]);
    case "Balanced pairs": {
      const groups = [];
      while (fast.length) groups.push([fast.pop(), ...fast.splice(0, 1)]);
      return groups;
    }
    case "One per source":
      return [
        sorted.filter(
          (a, i) => sorted.findIndex((b) => b.source === a.source) === i,
        ),
      ];
    case "Latency budget": {
      let units = 3;
      return [fast.filter((a) => (units -= weight(a)) >= 0)];
    }
    case "Priority quorum":
      return [sorted.slice(0, Math.floor(list.length / 2) + 1)];
    case "Single":
      return [list.slice(0, 1)];
    case "Sequential":
      return list.map((a) => [a]);
    case "Pairs":
      return list.reduce((groups, a, i) => {
        (groups[i >> 1] ??= []).push(a);
        return groups;
      }, []);
    case "Priority first":
      return sorted.map((a) => [a]);
    case "Top three":
      return [sorted.slice(0, 3)];
    case "Urgent only":
      return [sorted.filter((a) => a.rank >= 8)];
    case "Source groups":
      return [...new Set(list.map((a) => a.source))].map((s) =>
        list.filter((a) => a.source === s),
      );
    default:
      return [list];
  }
}
export async function execute(
  ids,
  policy,
  {
    disabled = [],
    focus = 0,
    delay = 0,
    signal,
    emit = () => {},
    fault = 0,
  } = {},
) {
  const start = performance.now(),
    events = [],
    results = [],
    run = crypto.randomUUID();
  let parents = ["Supervisor"];
  function record(agent, status, extra = {}) {
    const event = {
      run,
      agent: agent.name,
      source: agent.source,
      status,
      parents,
      ms: +(performance.now() - start).toFixed(2),
      ...extra,
    };
    events.push(event);
    emit(event);
  }
  for (const group of plan(ids, policy, focus)) {
    if (!group.length) continue;
    await Promise.all(
      group.map(async (a) => {
        signal?.throwIfAborted();
        if (disabled.includes(a.id)) return record(a, "Denied");
        const t = performance.now();
        for (let attempt = 0; attempt <= a.retries; attempt++) {
          record(a, "Reading", { tool: "fixture.read(" + a.id + ")", attempt });
          if (delay) await pause(delay * weight(a));
          signal?.throwIfAborted();
          if (performance.now() - t > a.timeout) return record(a, "Timeout");
          if (fault === a.id && !attempt) {
            record(a, "Retry");
            continue;
          }
          const result = {
            ...a,
            score: a.rank + (focus === a.id ? 3 : 0),
            duration: +(performance.now() - t).toFixed(2),
          };
          results.push(result);
          record(a, "Done", {
            output: result.finding,
            duration: result.duration,
          });
          break;
        }
      }),
    );
    parents = group.map((a) => a.name);
  }
  results.sort((a, b) => b.score - a.score || a.id - b.id);
  record({ name: "Synthesis" }, "Complete", { output: results[0]?.action });
  return {
    run,
    policy,
    results,
    events,
    ids,
    focus,
    ms: performance.now() - start,
    time: Date.now(),
    coverage: results.length / ids.length,
  };
}
