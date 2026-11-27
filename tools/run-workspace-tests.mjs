#!/usr/bin/env node
// Copyright (c) the project owner
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const packageRoot = path.join(root, "packages");
const packages = readdirSync(packageRoot, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => JSON.parse(readFileSync(path.join(packageRoot, entry.name, "package.json"), "utf8")))
  .filter(pkg => typeof pkg.name === "string" && typeof pkg.scripts?.test === "string")
  .sort((a, b) => a.name.localeCompare(b.name));
const concurrency = 4;

function runPackage(pkg) {
  return new Promise(resolve => {
    const child = spawn("pnpm", ["--filter", pkg.name, "run", "test", "--reporter=json"], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
    const stdout = [], stderr = [];
    child.stdout.on("data", chunk => stdout.push(chunk));
    child.stderr.on("data", chunk => stderr.push(chunk));
    const timer = setTimeout(() => child.kill("SIGTERM"), 85_000);
    child.on("error", error => { clearTimeout(timer); resolve({ pkg, error, stdout: Buffer.concat(stdout).toString(), stderr: Buffer.concat(stderr).toString() }); });
    child.on("close", (status, signal) => {
      clearTimeout(timer);
      resolve({ pkg, status, signal, stdout: Buffer.concat(stdout).toString(), stderr: Buffer.concat(stderr).toString() });
    });
  });
}

const reports = new Array(packages.length);
let next = 0;
async function worker() {
  while (next < packages.length) {
    const index = next++;
    reports[index] = await runPackage(packages[index]);
  }
}
await Promise.all(Array.from({ length: Math.min(concurrency, packages.length) }, worker));

const total = { packages: 0, packageFailures: 0, suites: 0, passedSuites: 0, failedSuites: 0, tests: 0, passed: 0, failed: 0, pending: 0 };
for (const report of reports) {
  const { pkg, status, signal, error, stdout, stderr } = report;
  total.packages++;
  const output = `${stdout}\n${stderr}`;
  const jsonLine = output.split(/\r?\n/).reverse().find(line => line.startsWith('{"numTotalTestSuites"'));
  let result;
  if (jsonLine) { try { result = JSON.parse(jsonLine); } catch { /* report a missing/invalid reporter payload below */ } }
  if (!result || error || status !== 0 || !result.success) total.packageFailures++;
  if (result) {
    total.suites += result.numTotalTestSuites ?? 0;
    total.passedSuites += result.numPassedTestSuites ?? 0;
    total.failedSuites += result.numFailedTestSuites ?? 0;
    total.tests += result.numTotalTests ?? 0;
    total.passed += result.numPassedTests ?? 0;
    total.failed += result.numFailedTests ?? 0;
    total.pending += (result.numPendingTests ?? 0) + (result.numTodoTests ?? 0);
    console.log(`${pkg.name}: ${result.numPassedTests}/${result.numTotalTests} passed; ${result.numFailedTests} failed; ${result.numPendingTests ?? 0} pending; ${result.numPassedTestSuites}/${result.numTotalTestSuites} suites passed`);
  } else {
    console.error(`${pkg.name}: no valid Vitest JSON summary (exit ${status ?? signal ?? error?.message ?? "spawn-error"})`);
  }
  if (error || status !== 0 || !result?.success) console.error(output.trim().slice(-8000));
}
console.log(`\nFULL SUITE: ${total.passed}/${total.tests} tests passed, ${total.failed} failed, ${total.pending} pending; ${total.passedSuites}/${total.suites} suites passed; ${total.packageFailures}/${total.packages} package commands failed.`);
if (total.packageFailures || total.failed) process.exitCode = 1;
