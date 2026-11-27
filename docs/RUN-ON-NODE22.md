<!-- Copyright (c) the project owner -->
# Round 12: Node 22 owner gate and workspace suite

**Date:** 2026-11-27. **Branch:** `super/round-11`. **Runtime:** Node `v22.19.0`, pnpm `10.6.1`. All commands ran locally; the Node distribution was installed under `/tmp/node22` without root access. No service credentials, real keys, remote repository, deployment, or payment changes were used.

## Install and verify Node

Host architecture was `x86_64`. Downloaded the official Node.js `v22.19.0` Linux x64 archive and its official checksum file:

```sh
mkdir -p /tmp/node22
curl -fL --retry 2 -o /tmp/node22/node-v22.19.0-linux-x64.tar.xz \
  https://nodejs.org/dist/v22.19.0/node-v22.19.0-linux-x64.tar.xz
curl -fL -o /tmp/node22/SHASUMS256.txt \
  https://nodejs.org/dist/v22.19.0/SHASUMS256.txt
cd /tmp/node22
grep ' node-v22.19.0-linux-x64.tar.xz$' SHASUMS256.txt | sha256sum -c -
tar -xf node-v22.19.0-linux-x64.tar.xz -C /tmp/node22
```

The SHA-256 check reported `node-v22.19.0-linux-x64.tar.xz: OK`. Put the extracted `bin` directory first on `PATH` for each project command:

```sh
PATH=/tmp/node22/node-v22.19.0-linux-x64/bin:$PATH node -v
PATH=/tmp/node22/node-v22.19.0-linux-x64/bin:$PATH pnpm --version
```

These returned `v22.19.0` and `10.6.1`, respectively. The strict gate itself also printed `Node v22.19.0 satisfies the repository requirement (>=22.19.0).`

## Results

Ran the owner gate once:

```sh
PATH=/tmp/node22/node-v22.19.0-linux-x64/bin:$PATH node tools/check-round-6.mjs
```

It passed. Its 14 sequentially built-and-tested packages passed **349/349 tests**, with no package test failures or pending tests. The architecture CLI passed for **33 packages, 202 source files, 189 workspace edges, and 9 rules**. The benchmark gate passed all **43 metrics**; `toolRuntime.auditRedaction.12_fields` measured **0.0962 ms mean / 0.1553 ms p95** against **0.75 / 2.0 ms** budgets. The offline docs build/link check passed for **22 pages and 143 local links** and rejected the broken-link fixture.

Then ran the full workspace suite once:

```sh
PATH=/tmp/node22/node-v22.19.0-linux-x64/bin:$PATH pnpm test
```

The workspace-build prerequisite reported all outputs present and current. Aggregate: **1,648/1,649 tests passed, 0 failed, 1 pending; 468/468 suites passed; 0/33 package commands failed.** The single pending test is the existing pending case in `@open-instinct/inkbox`; it is not a failure. The new `@open-instinct/audit-redaction` package passed **7/7** tests, and `@open-instinct/tool-runtime` passed **30/30**.

These are local fixture/test results. The owner gate and suite do not establish live-provider behavior, production deployment safety, or external payment behavior. No push or deployment was performed.
