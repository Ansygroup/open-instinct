import { once } from "node:events";
import { createCatalog, listenLoopback, PLACEHOLDER_BEARER, type ConsoleSnapshot } from "@open-instinct/api-mcp";
import { expect, it } from "vitest";
import { ApiConsolePort, renderConsole } from "../src/index.js";

const fixture: ConsoleSnapshot = { chat: [], agents: [], timeline: [], memory: [], approvals: [], permissions: [] };

it("polls the loopback API and renders live timeline and both inbox sections without write actions", async () => {
  let state = fixture;
  const server = listenLoopback(createCatalog([], PLACEHOLDER_BEARER, { snapshot: () => state }), 0);
  try {
    await once(server, "listening");
    const addr = server.address(); if (!addr || typeof addr === "string") throw new Error("missing port");
    const port = new ApiConsolePort({ bearer: PLACEHOLDER_BEARER, loopbackOrigin: `http://127.0.0.1:${addr.port}`, intervalMs: 60_000 });
    const seen: string[] = [];
    const unsubscribe = port.subscribe(next => seen.push(renderConsole(next)));
    try {
      await port.refresh();
      state = { ...fixture, timeline: [{ at: "10:30", event: "Fixture run updated" }], approvals: [{ id: "a", label: "Approve fixture draft" }], permissions: [{ id: "p", label: "Read fixture data" }] };
      await port.refresh();
      await port.refresh();
      expect(seen).toHaveLength(2);
      expect(seen[1]).toContain("Fixture run updated");
      expect(seen[1]).toContain("Approve fixture draft");
      expect(seen[1]).toContain("Read fixture data");
      expect(seen[1]).not.toContain("data-action=");
      expect(() => port.dispatch()).toThrow(/read-only/);
    } finally { unsubscribe(); }
  } finally { await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); }); }
});
it("rejects malformed fixture payloads without replacing the last snapshot", async () => {
  const port = new ApiConsolePort({ bearer: PLACEHOLDER_BEARER, fetch: async () => Response.json({ ...fixture, timeline: [null] }) });
  await expect(port.refresh()).rejects.toThrow(/Invalid console snapshot/);
  expect(port.snapshot().timeline).toEqual([]);
});
