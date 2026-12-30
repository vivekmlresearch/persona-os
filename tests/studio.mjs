// Opt-in smoke test. No saved memories, OAuth, network connectors or audit writes.
import assert from "node:assert/strict";
import { worker } from "../backend/intelligence.mjs";
import { playground } from "../backend/playground.mjs";

const status = await playground({ headers: {} }, { action: "status" });
const brain = status.models.find(
  (name) => name.startsWith("lmstudio:") && /gemma/i.test(name),
);
assert.ok(brain, "Load Gemma in LM Studio on port 1234");
const request = {
  brain,
  thread: "lm-studio-smoke-test",
  context: {},
  question: "Look up the project codename in SQLite. Return its codename only.",
  allowed: ["SQLite"],
};
let reads = 0;
const response = await worker("brain.py", request, async (source) => {
  assert.equal(source, "SQLite");
  reads++;
  return {
    source,
    results: [{ title: "Project codename", body: "Orchid42" }],
  };
});
assert.equal(reads, 1, response.error || "Expected a SQLite read");
assert.match(response.answer, /Orchid42/i);
console.log(response.model, response.trace, response.usage);
