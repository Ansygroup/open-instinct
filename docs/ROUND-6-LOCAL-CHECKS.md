# Round 6 local checks

## Supported runtime

The offline sandbox search found only Node **20.20.2** (`node` and `nodejs` resolve to the same binary). There is no available Node **22.19.0 or newer**. The search checked PATH, common nvm/fnm/Volta and alternate binary locations, and local Node/cache directories. Corepack is present but manages package managers, not a second Node runtime. No installation or network lookup was attempted. Supported-runtime suites were **not run** here.

On the owner's machine, select Node 22.19.0 or newer, provision pnpm and the dependencies, then run the following commands separately from the workspace:

```sh
node tools/check-node.mjs --strict
pnpm install --offline --frozen-lockfile --ignore-scripts
node tools/check-round-6.mjs
```

The last command enforces the root version requirement, then builds and tests one package at a time with a 90-second limit per command. It also checks architecture, benchmarks, and generated docs links. `node tools/check-node.mjs` without `--strict` is informational. The CI-style script deliberately stopped at the version gate in this sandbox; any subsequent local measurements are on Node 20.20.2, not supported-runtime validation.
