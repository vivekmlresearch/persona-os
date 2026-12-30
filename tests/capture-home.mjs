// Opt-in. Switches LM Studio models and captures a disposable workspace.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { cp, readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const dir = await mkdtemp(join(tmpdir(), "persona-screenshot-"));
let browser, proc;
try {
  for (const name of ["backend", "connectors", "public"])
    await cp(name, join(dir, name), { recursive: true });
  const runtime = join(dir, "backend/intelligence.mjs");
  const source = await readFile(runtime, "utf8");
  await writeFile(
    runtime,
    source.replaceAll(
      "../.local/brain-env/",
      pathToFileURL(resolve(".local/brain-env")).href + "/",
    ),
  );
  proc = spawn(process.execPath, ["backend/server.mjs"], {
    cwd: dir,
    env: {
      ...process.env,
      PORT: "8479",
      PERSONA_FIRESTORE_PROJECT: "",
      PERSONA_MEMORY_PROJECT: "",
      GEMINI_API_KEY: "",
      PERSONA_NEWS_BUCKET: "",
    },
    stdio: "inherit",
  });
  browser = await chromium.launch(
    process.platform === "win32" ? { channel: "msedge" } : {},
  );
  const page = await browser.newPage({
    viewport: { width: 1520, height: 1120 },
  });
  page.setDefaultTimeout(55000);
  page.on("pageerror", (error) => console.log(error.message));
  page.on("response", (r) => {
    if (!r.ok()) console.log(r.status(), r.url());
  });
  await page.goto("http://127.0.0.1:8479/");
  await page.getByText(/Checked at/).waitFor();
  assert.equal(proc.exitCode, null);
  await page.screenshot({ path: "docs/images/playground.png" });
  await page.selectOption("#brain", "compare");
  await page.fill(
    "#route textarea",
    "What is a KV cache? Answer in a single sentence.",
  );
  await page.click("#route button[type=submit]");
  await page.locator("#outcome .grid").waitFor({ timeout: 820000 });
  assert.equal(await page.locator("#outcome section").count(), 2);
  await page.locator("#metricsTable tbody tr").nth(1).waitFor();
  const results = await page
    .locator("#metricsTable tbody tr")
    .allTextContents();
  console.log(results);
  assert.ok(results.every((x) => x.includes("Complete")));
  await page.reload();
  await page.getByText(/Checked at/).waitFor();
  await page.locator("#metricsTable tbody tr").nth(1).waitFor();
  assert.equal(await page.inputValue("#brain"), "lmstudio:google/gemma-4-e2b");
  await page.screenshot({ path: "docs/images/playground.png" });
} finally {
  await browser?.close();
  if (proc && proc.exitCode === null)
    await new Promise((r) => {
      proc.once("exit", r);
      proc.kill();
    });
  await rm(dir, { recursive: true, force: true });
}
