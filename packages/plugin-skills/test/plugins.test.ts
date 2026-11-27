import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { SkillLab } from "@open-instinct/skill-lab";
import { comparePluginVersions, loadSkillPlugin, PluginSkillRegistry, runPluginFixture } from "../src/index.js";
const sample = (name: string, version: string) => fileURLToPath(new URL(`../samples/${name}/${version}`, import.meta.url));
const policy = new Set(["fixture.read"]);

it("loads, registers and runs both fixture sample skills without any provider", () => {
  const registry = new PluginSkillRegistry();
  for (const name of ["meeting-notes", "inbox-triage"]) {
    const plugin = loadSkillPlugin(sample(name, "1.0.0"));
    expect(plugin.contentHash).toMatch(/^sha256:[a-f0-9]{64}$/);
    registry.register(plugin);
    expect(registry.get(name, "1.0.0")).toBe(plugin);
    expect(() => registry.register(plugin)).toThrow(/already registered/);
    for (const test of plugin.tests) {
      const result = runPluginFixture(plugin, test, policy);
      for (const expected of test.expectContains) expect(result.text).toContain(expected);
      expect(() => runPluginFixture(plugin, test, new Set())).toThrow(/fixture policy/);
    }
  }
});
it("rejects executable entry paths, malformed signature placeholders, and undeclared tools", () => {
  const dir = mkdtempSync(join(tmpdir(), "mock-plugin-"));
  try {
    cpSync(sample("meeting-notes", "1.0.0"), dir, { recursive: true });
    const manifestPath = join(dir, "manifest.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    writeFileSync(manifestPath, JSON.stringify({ ...manifest, entry: "../entry.js" }));
    expect(() => loadSkillPlugin(dir)).toThrow(/format/);
    writeFileSync(manifestPath, JSON.stringify({ ...manifest, signature: { algorithm: "fixture-signed", keyId: "PLACEHOLDER", value: null } }));
    expect(() => loadSkillPlugin(dir)).toThrow(/placeholder/);
    writeFileSync(manifestPath, JSON.stringify({ ...manifest, needs: { ...manifest.needs, tools: ["fixture.other.read"] } }));
    expect(() => loadSkillPlugin(dir)).toThrow(/Undeclared fixture tool/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
it("runs paired replay for two meeting-notes versions and only recommends promotion", () => {
  const a = loadSkillPlugin(sample("meeting-notes", "1.0.0"));
  const b = loadSkillPlugin(sample("meeting-notes", "1.1.0"));
  const lab = new SkillLab();
  const report = comparePluginVersions(lab, a, b, b.tests, policy);
  expect(report).toMatchObject({ recommendation: "promote_candidate", passRateDelta: 1, wins: 1 });
  expect(lab.listActiveSkills()).toEqual([]);
});
