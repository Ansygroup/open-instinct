# Open Instinct Super quickstart

New here? Start with the [plain-English overview](OVERVIEW.md) or the [owner run guide](OWNER-RUN-GUIDE.md).

This is a local workspace distribution. The launcher serves a same-origin browser console and API on `127.0.0.1`. It never starts real providers or invokes a tool. Do not publish or proxy the fixture listener.

## Prepare the workspace

Use Node **22.19.0 or newer** and the pnpm version in the root `package.json`. Provision dependencies first; if the pnpm store is already populated, use the offline install below. Run commands one at a time.

```sh
node tools/check-node.mjs --strict
pnpm install --offline --frozen-lockfile --ignore-scripts
node tools/check-round-6.mjs
```

The last command builds each package and runs its suite. See [local checks](./ROUND-6-LOCAL-CHECKS.md) for the runtime and checks, or [owner policy](./OWNER-POLICY.md) for defaults and controls.

## Run fixtures

```sh
./open-instinct-super start
./open-instinct-super eval
./open-instinct-super check
./open-instinct-super replay
./open-instinct-super replay --full
./open-instinct-super replay --snapshot
./open-instinct-super policy show
./open-instinct-super policy set regretModel.vetoThreshold 0.65
```

`start` prints the loopback URL. Visit it in a browser and enter the catalog bearer. For fixtures only, the catalog bearer defaults to `LOCAL_TEST_TOKEN_PLACEHOLDER` when `OI_API_BEARER_TOKEN` is unset. To enable fixture owner decisions, set a separate `OI_API_OWNER_TOKEN` in your local environment before starting; the fixture test value is `LOCAL_OWNER_TOKEN_PLACEHOLDER`. Enter it in the optional owner field. Credentials are not built into the page or put into browser storage. Without an owner token, the owner endpoints are disabled. If you enter one, only approvals and skill promotions become actionable; live chat and permission revocation are not wired here.

`start [port]` also accepts `OI_SUPER_PORT` (defaults to `8765`). `OI_SUPER_STATE_DIR` selects the local journal directory (defaults to `~/.open-instinct-super`). Stop the fixture server before changing policy or writing a snapshot. The launcher and journal share the `.journal-writer` lease; writable one-shot commands acquire the same lock. After a hard kill, confirm **no writer is running** before removing a stale `.journal-writer`; replay the journal before restarting. Do not delete commits to recover a damaged snapshot—inspect the directory and run full replay first. `policy set` takes a typed JSON leaf under `voice`, `toolRuntime`, `permissionBroker`, or `regretModel`. It never changes upstream defaults. `eval` runs a fixture replay and does not start a listener. `check` gates on supported Node before running architecture and benchmark checks.
