import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { EffectKeyConflict, JournalEffectReceiver, JsonlOutcomeJournal, OutcomeLedger, listenEffectReceiver, loopbackEffectClient } from "../src/index.js";

it("retries with fake-clock jitter after temporary failure and a lost receipt, applying once", async () => {
  const dir = mkdtempSync(join(tmpdir(), "effect-http-"));
  const ledger = new OutcomeLedger({ journal: new JsonlOutcomeJournal(dir) });
  let sent = 0, now = 1;
  const sleeps: number[] = [];
  const receiver = new JournalEffectReceiver(ledger, () => now);
  const server = listenEffectReceiver(receiver, 0, { before: () => sent++ === 0, after: receipt => !receipt.replayed });
  try {
    await once(server, "listening");
    const addr = server.address(); if (!addr || typeof addr === "string") throw new Error("Expected loopback socket");
    const client = loopbackEffectClient(`http://127.0.0.1:${addr.port}`, { clock: { sleep: async ms => { sleeps.push(ms); now += ms; } }, random: () => .25 });
    const request = { kind: "fixture", payload: { second: "two", first: "one" } };
    const receipt = await client.send("test-key", request);
    expect(receipt.replayed).toBe(true);
    expect(sleeps).toEqual([15, 30]);
    expect(ledger.auditRecords()).toHaveLength(1);
    expect(new JournalEffectReceiver(new OutcomeLedger({ journal: new JsonlOutcomeJournal(dir) })).accept("test-key", { payload: { first: "one", second: "two" }, kind: "fixture" })).toEqual(receipt);
    await expect(client.send("test-key", { kind: "changed" })).rejects.toBeInstanceOf(EffectKeyConflict);
    expect(sleeps).toEqual([15, 30]);
    expect(ledger.auditRecords()).toHaveLength(1);
  } finally {
    await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); });
    rmSync(dir, { recursive: true, force: true });
  }
});
it("keeps no receipt if the atomic append fails and never calls outside the literal loopback contract", () => {
  const ledger = new OutcomeLedger({ journal: { replay: () => [], append: () => { throw new Error("disk unavailable"); } } });
  const receiver = new JournalEffectReceiver(ledger);
  expect(() => receiver.accept("fixture", { notice: "fixture" })).toThrow(/disk unavailable/);
  expect(() => receiver.accept("fixture", { notice: "different" })).toThrow(/disk unavailable/);
  expect(ledger.auditRecords()).toEqual([]);
  expect(() => loopbackEffectClient("https://example.invalid", { clock: { sleep: async () => {} } })).toThrow(/loopback/);
});
