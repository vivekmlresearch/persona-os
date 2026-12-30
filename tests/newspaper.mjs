import assert from "node:assert/strict";
import { selectExecutive } from "../backend/newspaper.mjs";
import { pageHTML } from "../backend/print.mjs";
const now = Date.parse("2026-12-30");
const row = (source, host, id, days = 1) => ({
  source,
  title: "AI adoption " + id,
  summary:
    "Customer demand for AI automation in the product workflow requires enterprise controls and pilot testing.",
  link: "https://" + host + "/" + id,
  date: new Date(now - days * 86400000).toISOString(),
});
const a = row("Google", "blog.google", "first");
const chosen = selectExecutive(
  [
    a,
    a,
    row("Google", "blog.google", "second"),
    row("Google", "blog.google", "future", -1),
    row("Meta", "about.fb.com", "expired", 31),
    row("Google", "blog.google.invalid", "invalid"),
    row("Salesforce", "www.salesforce.com", "pilot", 5),
    row("Microsoft", "blogs.microsoft.com", "release", 8),
  ],
  now,
);
assert.deepEqual(
  chosen.map((x) => x.title),
  [
    "AI adoption first",
    "AI adoption pilot",
    "AI adoption release",
    "AI adoption second",
  ],
);
const page = {
  articles: chosen.map((x) => ({
    ...x,
    concept: x.title,
    analysis: "<test>",
    test: "measure",
    explain: "product concept",
  })),
  metrics: {},
};
const html = pageHTML({ pages: [page, page, page], releases: [], extras: [] });
assert.equal(html.match(/<section/g).length, 3);
const last = html.split("<section").at(-1);
assert.match(last, /Executive Summary/);
assert.equal(last.match(/Pilot metric/g).length, 4);
assert.doesNotMatch(last, /Bench test|Architecture desk|<test>|011 /);
console.log("Executive feed selection and three-page rendering passed");

const { compose } = await import("../backend/newspaper.mjs");
const original = globalThis.fetch;
try {
  globalThis.fetch = async (url) => {
    if (String(url).startsWith("http://127.0.0.1:1234")) {
      const story = {
        analysis: a.summary,
        concept: "Product discovery",
        test: "Pilot",
        explain: "Test assumptions",
      };
      return Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({ first: story, second: story }),
            },
          },
        ],
        usage: { prompt_tokens: 80, completion_tokens: 180 },
      });
    }
    const host = new URL(url).hostname;
    if (["blog.google", "openai.com"].includes(host))
      return new Response(
        Array.from(
          { length: 12 },
          (_, i) =>
            "<item><title>AI training " +
            i +
            "</title><link>https://" +
            host +
            "/" +
            i +
            "</link><pubDate>" +
            new Date().toUTCString() +
            "</pubDate><description>" +
            a.summary +
            "</description></item>",
        ).join(""),
      );
    return Response.json({});
  };
  const issue = await compose("test", "AI");
  assert.deepEqual(
    issue.pages.map((p) => p.articles.length),
    [4, 4, 4],
  );
  assert.equal(issue.conditions.length, 7);
  assert.equal(issue.markets.length, 6);
  assert.equal(issue.pages[2].articles[0].source, "Google");
} finally {
  globalThis.fetch = original;
}
