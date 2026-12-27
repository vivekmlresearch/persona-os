import { chromium } from "playwright";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
const server = spawn(process.execPath, ["backend/server.mjs"], {
  env: { ...process.env, PORT: "8197" },
  stdio: "inherit",
});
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
    await page
      .getByText(offline ? "Browser demo · Synthetic" : "Local · Synthetic", {
        exact: false,
      })
      .waitFor();
    await click("run");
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
  server.kill();
}
