// Copyright (c) the project owner
import { timingSafeEqual } from "node:crypto";
import { createServer, type RequestListener } from "node:http";
import { createServer as createTlsServer } from "node:https";
import { readFileSync } from "node:fs";
import { isIP } from "node:net";
import type { OwnerPolicyStore } from "@open-instinct/owner-policy";

export const LOOPBACK = "127.0.0.1";
export const PLACEHOLDER_BEARER = "LOCAL_TEST_TOKEN_PLACEHOLDER";
const MAX_BODY = 32 * 1024;
const PROTOCOL = "2025-03-26";
export interface ToolInfo { readonly name: string; readonly description: string; readonly inputSchema: { readonly type: "object"; readonly properties?: Record<string, unknown> } }
export interface ConsoleSnapshot {
  readonly chat: readonly { speaker: string; text: string }[];
  readonly agents: readonly { id: string; state: string; parentId?: string }[];
  readonly timeline: readonly { at: string; event: string }[];
  readonly memory: readonly { note: string; why: string }[];
  readonly approvals: readonly { id: string; label: string }[];
  readonly permissions: readonly { id: string; label: string }[];
}
export interface CatalogOptions {
  snapshot?: () => ConsoleSnapshot;
  network?: { authority: string; ownerPolicy: OwnerPolicyStore };
}
export interface CatalogRequest {
  readonly method: string; readonly path: string; readonly remoteAddress: string;
  readonly host: string; readonly authorization?: string; readonly origin?: string; readonly body?: string;
}
export interface CatalogResponse { readonly status: number; readonly body?: unknown }
export type CatalogHandler = (req: CatalogRequest) => CatalogResponse;

/** The exact same handler is exercised by the fixture transport and HTTP adapter. */
export function createCatalog(tools: readonly ToolInfo[], token = PLACEHOLDER_BEARER, options: CatalogOptions = {}): CatalogHandler {
  if (!token || /\s/.test(token)) throw new Error("Invalid local token setting");
  const expected = Buffer.from(`Bearer ${token}`);
  const snapshot = structuredClone(tools);
  return (req) => {
    const network = options.network;
    const trusted = network
      ? network.ownerPolicy.allowsApiNetworkExposure() && req.host === network.authority
      : req.remoteAddress === LOOPBACK && /^127\.0\.0\.1(?::[0-9]{1,5})?$/.test(req.host);
    const scheme = network ? "https" : "http";
    if (!trusted || (req.origin !== undefined && req.origin !== `${scheme}://${req.host}`)) {
      return { status: 403, body: { error: "untrusted host or origin" } };
    }
    const actual = Buffer.from(req.authorization ?? "");
    if (actual.length !== expected.length || !timingSafeEqual(expected, actual)) {
      return { status: 401, body: { error: "bearer required" } };
    }
    if (req.method === "GET" && req.path === "/tools") return { status: 200, body: { tools: structuredClone(snapshot) } };
    if (req.method === "GET" && req.path === "/console/state" && options.snapshot) {
      return { status: 200, body: options.snapshot() };
    }
    if (req.method !== "POST" || req.path !== "/mcp") return { status: 404, body: { error: "not found" } };
    if (Buffer.byteLength(req.body ?? "") > MAX_BODY) return { status: 413 };
    const result = (id: unknown, payload: object): CatalogResponse => ({ status: 200, body: { jsonrpc: "2.0", id, ...payload } });
    const error = (id: unknown, code: number, message: string) => result(id, { error: { code, message } });
    let raw: unknown;
    try { raw = JSON.parse(req.body ?? ""); } catch { return error(null, -32700, "Parse error"); }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return error(null, -32600, "Invalid request");
    const msg = raw as Record<string, unknown>;
    const id = msg.id;
    if (msg.jsonrpc !== "2.0" || typeof msg.method !== "string" ||
        (id !== undefined && typeof id !== "string" && typeof id !== "number")) return error(null, -32600, "Invalid request");
    if (id === undefined) return { status: 202 };
    if (msg.method === "initialize") return result(id, { result: { protocolVersion: PROTOCOL, capabilities: { tools: {} }, serverInfo: { name: "open-instinct-local", version: "0.1.0" } } });
    if (msg.method === "tools/list") return result(id, { result: { tools: structuredClone(snapshot) } });
    if (msg.method === "ping") return result(id, { result: {} });
    return error(id, -32601, "Method not found");
  };
}

export class MockCatalogTransport {
  constructor(private readonly handle: CatalogHandler) {}
  request(req: Omit<CatalogRequest, "remoteAddress" | "host"> & Partial<Pick<CatalogRequest, "remoteAddress" | "host">>): CatalogResponse {
    return this.handle({ remoteAddress: LOOPBACK, host: LOOPBACK, ...req });
  }
}

/** Explicit opt-in. Merely importing the module never opens a socket. */
function listener(handle: CatalogHandler, loopback: boolean): RequestListener {
  return async (req, res) => {
    if (loopback && req.headers.host !== `${LOOPBACK}:${req.socket.localPort}` &&
        !(req.socket.localPort === 80 && req.headers.host === LOOPBACK)) {
      res.writeHead(403).end(); return;
    }
    try {
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        const bytes = Buffer.from(chunk);
        size += bytes.length;
        if (size > MAX_BODY) {
          res.writeHead(413, { connection: "close" }).end();
          return;
        }
        chunks.push(bytes);
      }
      const result = handle({ method: req.method ?? "", path: req.url ?? "", remoteAddress: req.socket.remoteAddress ?? "",
        host: req.headers.host ?? "", authorization: req.headers.authorization, origin: req.headers.origin,
        body: Buffer.concat(chunks).toString("utf8") });
      res.writeHead(result.status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      res.end(result.body === undefined ? undefined : JSON.stringify(result.body));
    } catch {
      if (!res.headersSent) res.writeHead(400).end();
      else res.destroy();
    }
  };
}

export function listenLoopback(handle: CatalogHandler, port: number) {
  return createServer({ requestTimeout: 15_000, headersTimeout: 5_000 }, listener(handle, true)).listen(port, LOOPBACK);
}

/** Owner opt-in plus explicitly configured TLS for non-loopback. No credentials are embedded. */
export function listenConfiguredCatalog(options: { tools: readonly ToolInfo[]; port: number; snapshot?: () => ConsoleSnapshot;
  ownerPolicy: OwnerPolicyStore; env?: Readonly<Record<string, string | undefined>> }) {
  const env = options.env ?? process.env;
  const token = env.OI_API_BEARER_TOKEN;
  if (!token) throw new Error("Set OI_API_BEARER_TOKEN");
  const bind = env.OI_API_BIND_ADDRESS ?? LOOPBACK;
  if (bind === LOOPBACK) return listenLoopback(createCatalog(options.tools, token, { snapshot: options.snapshot }), options.port);
  if (!options.ownerPolicy.allowsApiNetworkExposure()) throw new Error("Owner has not enabled non-loopback exposure");
  const authority = env.OI_API_PUBLIC_AUTHORITY;
  const cert = env.OI_API_TLS_CERT_PATH;
  const key = env.OI_API_TLS_KEY_PATH;
  if (!isIP(bind) || !authority || !/^[a-zA-Z0-9.-]+(?::[0-9]{1,5})?$/.test(authority) || !cert || !key || token === PLACEHOLDER_BEARER) {
    throw new Error("Non-loopback requires explicit address, public authority, TLS paths and a non-placeholder bearer");
  }
  const handle = createCatalog(options.tools, token, { snapshot: options.snapshot, network: { authority, ownerPolicy: options.ownerPolicy } });
  return createTlsServer({ cert: readFileSync(cert), key: readFileSync(key), minVersion: "TLSv1.2", requestTimeout: 15_000, headersTimeout: 5_000 }, listener(handle, false)).listen(options.port, bind);
}
