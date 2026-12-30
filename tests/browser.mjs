import { chromium } from "playwright";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = await mkdtemp(join(tmpdir(), "persona-browser-"));
for (const name of ["public", "backend", "connectors"])
  await cp(name, join(dir, name), { recursive: true });
const launch = () =>
  spawn(process.execPath, ["backend/server.mjs"], {
    cwd: dir,
    env: { ...process.env, PORT: "8197" },
    stdio: "inherit",
  });
let server = launch();
async function stop() {
  if (server.exitCode === null && server.signalCode === null)
    await new Promise((resolve) => {
      server.once("exit", resolve);
      server.kill();
    });
}
let browser;
try {
  browser = await chromium.launch(
    process.platform === "win32" ? { channel: "msedge" } : {},
  );
  const page = await browser.newPage({
    viewport: { width: 1440, height: 950 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
  page.setDefaultTimeout(8000);
  const url = "http://127.0.0.1:8197/";
  const click = (cmd) =>
    page
      .locator('[data-cmd="' + cmd + '"]')
      .first()
      .click();
  for (const offline of [false, true]) {
    if (offline) await page.route("**/api/**", (r) => r.abort());
    await page.goto(url);
    if (!offline) {
      await page.locator("#brain").waitFor();
      await click("page:13");
      await page.getByText("Gemma 4 E2B", { exact: true }).waitFor();
      await click("page:0");
    }
    await page
      .getByText(offline ? "Browser demo · Synthetic" : "Local · Synthetic", {
        exact: false,
      })
      .waitFor();
    if (offline) {
      await page.locator("#demoQuestion").fill("prepare for a meeting");
      assert.equal(
        await page.locator("#scenarioPicker").inputValue(),
        "Meeting preparation",
      );
      await page.locator('[data-example="0"]').click();
      await page.locator("#route button.primary").click();
    } else await click("run");
    await page.getByText("Priority brief").waitFor();
    if (!offline && process.env.CAPTURE)
      await page.screenshot({ path: "dashboard.png" });
    await click("review");
    await click("approve");
    await click("replay:0");
    await click("stop");
    await page.locator('[data-cmd="run"]').waitFor();
    await click("page:7");
    await click("compare");
    await page.locator("progress").nth(19).waitFor({ timeout: 20000 });
    await page.locator("header .danger").waitFor({ state: "hidden" });
    await click("page:5");
    await click("toggle:1");
    await click("page:0");
    await click("run");
    await page.getByText("Priority brief").waitFor();
    await click("page:3");
    await page.getByText("Mail · Denied").waitFor();
    await page.evaluate(() => localStorage.clear());
  }
  await stop();
  server = launch();
  const clean = await browser.newPage();
  clean.setDefaultTimeout(10000);
  for (let i = 0; i < 15; i++) {
    try {
      await fetch(url + "api/health");
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  await clean.goto(url);
  await clean.locator("#brain").waitFor();
  await clean.click('aside [data-cmd="page:3"]');
  await clean
    .locator("#activity .item")
    .filter({ hasText: "Workflow" })
    .first()
    .getByText("Inspect trace")
    .click();
  await clean.locator("dialog pre").filter({ hasText: "Denied" }).waitFor();
  await clean.locator('dialog [data-cmd="close"]').click();
  await clean.click('aside [data-cmd="page:4"]');
  await clean.locator('#activity [data-cmd^="archive:"]').first().click();
  await clean.getByText("Priority brief").waitFor();
  console.log(
    "Workflow trace, history and replay survived a process restart and clean browser.",
  );
  assert.equal(errors.length, 0);
  const bad = await fetch(url + "api/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(bad.status, 400);
  console.log("Local API and static browser checks passed");
} finally {
  await browser?.close();
  await stop();
  await rm(dir, { recursive: true, force: true });
}
