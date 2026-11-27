# Local tool catalog

`createCatalog` returns a read-only request handler. `MockCatalogTransport` exercises it entirely in memory. `listenLoopback` is an explicit opt-in IPv4 `127.0.0.1` adapter; no server starts on import. The fixture bearer is `LOCAL_TEST_TOKEN_PLACEHOLDER` and provides no production security.

- `GET /tools`: REST tool descriptors.
- `POST /mcp`: JSON-RPC `initialize`, `ping`, and `tools/list`; notifications get no result. No tool invocation, streaming sessions, or external transport. This is a listing-only skeleton, not a fully interoperable MCP server.

Tests do not open sockets, use real credentials, or invoke tools. Do not expose the adapter via a proxy or deploy it.
