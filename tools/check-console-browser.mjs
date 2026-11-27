#!/usr/bin/env node
// Copyright (c) the project owner
import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = fileURLToPath(new URL("../", import.meta.url));
if (spawnSync(process.execPath, ["tools/check-node.mjs", "--strict"], { cwd: root, stdio: "inherit", timeout: 5000 }).status !== 0) process.exit(1);
const playwright = await import(process.env.OI_PLAYWRIGHT_MODULE ?? "playwright").catch(() => {
  throw new Error("Playwright was not found. Use an existing local Playwright install or set OI_PLAYWRIGHT_MODULE to its file URL. This script installs nothing.");
});
const { startFixtureServer } = await import("../packages/super-cli/dist/index.js");
const { PLACEHOLDER_BEARER, PLACEHOLDER_OWNER_TOKEN } = await import("../packages/api-mcp/dist/index.js");
const state = mkdtempSync(join(tmpdir(), "oi-browser-"));
let server, browser;
try {
  server = startFixtureServer({ directory: state, port: 0, env: { OI_API_BEARER_TOKEN: PLACEHOLDER_BEARER, OI_API_OWNER_TOKEN: PLACEHOLDER_OWNER_TOKEN } });
  await once(server, "listening");
  const origin = `http://127.0.0.1:${server.address().port}`;
  const chromium = playwright.chromium ?? playwright.default?.chromium;
  if (!chromium) throw new Error("The selected Playwright install has no Chromium launcher");
  browser = await chromium.launch({ headless: true, timeout: 10_000, args: ["--disable-background-networking", "--no-first-run"],
    ...(process.env.OI_CHROMIUM_EXECUTABLE ? { executablePath: process.env.OI_CHROMIUM_EXECUTABLE } : {}) });
  const context = await browser.newContext({ viewport: { width: 1280, height: 960 }, serviceWorkers: "block" });
  await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(5_000);
  const dir = join(root, "docs/screens");
  mkdirSync(dir, { recursive: true });
  await page.goto(origin);
  await page.getByLabel("Catalog bearer").fill(PLACEHOLDER_BEARER);
  await page.getByLabel("Owner token (optional)").fill(PLACEHOLDER_OWNER_TOKEN);
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await page.getByText("Fixture-only server ready").waitFor();
  await page.screenshot({ path: join(dir, "round-7-console-inbox.png"), fullPage: true });
  await page.getByRole("button", { name: "Promote: Review Fixture Briefing", exact: true }).click();
  await page.getByText("Fixture skill decision recorded").waitFor();
  await page.getByRole("button", { name: "Approve: Review mock approval", exact: true }).click();
  await page.getByText("Fixture approval decision recorded").waitFor();
  await page.screenshot({ path: join(dir, "round-7-console-decisions.png"), fullPage: true });
  console.log("Packaged console browser smoke passed (loopback fixtures only). Screenshots are in docs/screens.");
} finally {
  await browser?.close();
  if (server) await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
  rmSync(state, { recursive: true, force: true });
}
