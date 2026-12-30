import assert from "node:assert/strict";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { rank } from "../backend/playground.mjs";

assert.equal(
  rank(
    [
      ["a", "", []],
      ["b", "", ["UNREAD"]],
    ],
    "show unread emails",
    true,
  )[0].title,
  "b",
);
const temp = await mkdtemp(join(tmpdir(), "persona-playground-"));
let browser, server;
try {
  for (const name of ["public", "backend", "connectors"])
    await cp(name, join(temp, name), { recursive: true });
  await mkdir(join(temp, ".local/notes"), { recursive: true });
  await writeFile(join(temp, ".local/notes/test.md"), "Local folder check");
  server = spawn(process.execPath, ["backend/server.mjs"], {
    cwd: temp,
    env: { ...process.env, PORT: "8395", PERSONA_FIRESTORE_PROJECT: "" },
    stdio: "inherit",
  });
  browser = await chromium.launch(
    process.platform === "win32" ? { channel: "msedge" } : {},
  );
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  const origin = "http://127.0.0.1:8395";
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(origin + "/");
  await page.getByText(/Checked at/).waitFor();
  assert.equal(
    await page.locator("aside button").first().textContent(),
    "Agent Playground",
  );
  assert.equal(await page.locator(".signal.yes").count(), 2);
  assert(await page.locator("#execute").isDisabled());
  await page.getByText("Add a local note").click();
  await page.fill("[name=title]", "Trip <img src=x>");
  await page.fill("[name=body]", "Check tickets 日本語");
  await page.click("#writeNote button");
  await page.getByText(/Saved. Choose/).waitFor();
  await page.fill("#route textarea", "Search my notes for tickets");
  await page.click('#route button[type="submit"]');
  await page
    .locator("#outcome .record")
    .getByText("Check tickets 日本語")
    .waitFor();
  await page.click("#example");
  await page.selectOption("#agent", "Notes");
  await page.fill("#question", "tickets");
  await page.click("#execute");
  await page.getByText(/Using local SQLite/).waitFor();
  await page.locator(".record").getByText("Check tickets 日本語").waitFor();
  await page.getByText("[1] Check tickets 日本語", { exact: true }).waitFor();
  assert.equal(await page.locator("#results img").count(), 0);
  assert(
    !JSON.stringify(await page.evaluate(() => ({ ...localStorage }))).includes(
      "tickets",
    ),
  );
  await page.selectOption("#agent", "Folder");
  await page.click("#execute");
  await page.locator(".record").getByText("Local folder check").waitFor();
  await page.fill("#route textarea", "Remember: I prefer hiking in the Alps");
  await page.click('#route button[type="submit"]');
  await page.getByText("Saved to long-term memory.").waitFor();
  await page.locator("#metricsTable tbody tr").nth(2).waitFor();
  assert.equal(await page.locator("#metricsTable tbody tr").count(), 3);
  await page.click('#route [data-cmd="page:8"]');
  await page
    .locator("#personal .facts")
    .getByText("I prefer hiking in the Alps")
    .waitFor();
  await page
    .locator("#personal")
    .getByText("Search my notes for tickets", { exact: true })
    .waitFor();
  const download = page.waitForEvent("download");
  await page.click("#export");
  const file = await download;
  const { readFile } = await import("node:fs/promises");
  const audit = JSON.parse(await readFile(await file.path(), "utf8"));
  assert.equal(audit.filter((row) => row.kind === "user").length, 4);
  assert.equal(audit.filter((row) => row.kind === "assistant").length, 4);
  await page.fill('#profile [name="name"]', "Tester");
  await page.click("#profile button");
  await page.getByText("Local memory updated.").waitFor();
  await page.reload();
  await page.locator('aside [data-cmd="page:8"]').click();
  assert.equal(await page.inputValue('#profile [name="name"]'), "Tester");
  await page.click('aside [data-cmd="page:12"]');
  await page.getByText(/Checked at/).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  const denied = await fetch(origin + "/api/playground", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Persona": "playground",
      origin: "https://example.org",
    },
    body: '{"action":"status"}',
  });
  assert.equal(denied.status, 403);
  assert.deepEqual(errors, []);
  console.log(
    "Playground desktop/mobile, SQLite, folder, access and rendering checks passed",
  );
} finally {
  await browser?.close();
  if (server && server.exitCode === null)
    await new Promise((resolve) => {
      server.once("exit", resolve);
      server.kill();
    });
  await rm(temp, { recursive: true, force: true });
}
