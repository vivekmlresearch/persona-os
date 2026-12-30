import assert from "node:assert/strict";
import { coordinate, deliver, plan } from "../backend/coordinator.mjs";
const q =
  "Pick me three best research papers about AI Agent published in Dec 2026 & Send me an email";
assert.deepEqual(plan(q), {
  count: 3,
  period: "2026-12",
  topic: "AI Agent",
  from: "2026-12-01",
  until: "2026-12-31",
  self: true,
});
assert.equal(plan("Show unread emails").app, "Gmail");
assert.equal(plan("Search my notes for tickets").query, "tickets");
assert.ok(plan(q + " to x@example.org").error);
assert.equal(
  plan("Find 2 papers on vision in February 2024").until,
  "2024-02-29",
);
const request = globalThis.fetch;
const gmail = { token: "test", send: true, expires: Date.now() + 60000 };
let sends = 0;
const oldKey = process.env.GEMINI_API_KEY,
  oldModel = process.env.GEMINI_MODEL;
process.env.GEMINI_API_KEY = "fake";
process.env.GEMINI_MODEL = "test";
const item = {
  id: "https://openalex.org/W123",
  publication_date: "2024-02-09",
  title: "AI Agent design",
  type: "article",
};
try {
  globalThis.fetch = async (target, options) => {
    const u = new URL(target);
    if (u.hostname === "api.openalex.org") {
      assert.match(
        u.searchParams.get("filter"),
        /from_publication_date:2024-02-01/,
      );
      return Response.json({
        results: [
          item,
          item,
          {
            ...item,
            title: "Other AI agent",
            id: "https://openalex.org/W456",
            publication_date: "2023-02-09",
          },
        ],
      });
    }
    if (u.hostname === "generativelanguage.googleapis.com") {
      assert.deepEqual(JSON.parse(options.body).tools, [{ google_search: {} }]);
      return Response.json({
        candidates: [
          {
            content: { parts: [{ text: item.title }] },
            groundingMetadata: {
              webSearchQueries: ["ai agent"],
              groundingChunks: [{}],
            },
          },
        ],
      });
    }
    assert.equal(u.hostname, "gmail.googleapis.com");
    if (u.pathname.endsWith("profile"))
      return Response.json({ emailAddress: "me@example.org" });
    assert.ok(u.pathname.endsWith("/messages/send"));
    sends++;
    const raw = Buffer.from(
      JSON.parse(options.body).raw,
      "base64url",
    ).toString();
    assert.match(raw, /To: me@example.org/);
    return Response.json({ id: "123" });
  };
  const ask = q.replace("Dec 2026", "Feb 2024");
  const preview = await coordinate(ask, "google", gmail);
  assert.equal(preview.papers.length, 1);
  assert.equal(preview.papers[0].confirmed, true);
  assert.equal(sends, 0);
  const id = preview.draft.approval;
  assert.ok((await deliver({ ...gmail }, id)).error);
  assert.ok((await deliver(gmail, "wrong")).error);
  assert.equal(
    (await Promise.all([deliver(gmail, id), deliver(gmail, id)])).filter(
      (x) => x.sent,
    ).length,
    1,
  );
  assert.equal(sends, 1);
  assert.equal(
    (await coordinate(ask, "openalex", { ...gmail, send: false })).draft
      .approval,
    undefined,
  );
  console.log(
    "Routing, publication window, search grounding, authorization and replay checks passed",
  );
} finally {
  globalThis.fetch = request;
  if (oldKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = oldKey;
  if (oldModel === undefined) delete process.env.GEMINI_MODEL;
  else process.env.GEMINI_MODEL = oldModel;
}
