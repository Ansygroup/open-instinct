import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("builds all workspace package exports before running the aggregate test suite", () => {
  const root = JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8")) as { scripts: Record<string, string> };
  expect(root.scripts.test).toBe('node tools/ensure-workspace-build.mjs && node tools/run-workspace-tests.mjs');
});
