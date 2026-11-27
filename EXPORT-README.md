# Open Instinct Super — local Round 10 export

This handoff is for the local `super/round-10` branch. Older Round 8 source archives are historical and do not contain the Round 10 work. The Git bundle and source archive are generated locally after the final commit; neither should contain credentials, demo journals, local Git configuration, installed dependencies, or build outputs. Do not push the branch or add a remote to create an export.

The source checkout is shallow at shared base `2e5e71b72622d1262e212da7deb0e785bd95facd`. A recipient must already have that base commit, or use a full clone containing the rounds. The bundle contains the local `super/round-*` branch refs through Round 10; the tarball is a source-only snapshot of `super/round-10` without Git history.

## Generate and verify the export

Run from a clean working tree in the repository. These commands write only local files under `exports/`:

```sh
git status --short
mkdir -p exports
git bundle create exports/open-instinct-super-rounds.bundle \
  super/round-1 super/round-2 super/round-3 super/round-4a super/round-4b \
  super/round-5 super/round-6 super/round-7 super/round-8 super/round-9 super/round-10 \
  ^2e5e71b72622d1262e212da7deb0e785bd95facd
git bundle verify exports/open-instinct-super-rounds.bundle
git archive --format=tar.gz --prefix=open-instinct/ super/round-10 > exports/open-instinct-super-round-10.tar.gz
(cd exports && sha256sum open-instinct-super-rounds.bundle open-instinct-super-round-10.tar.gz > CHECKSUMS.txt)
(cd exports && sha256sum -c CHECKSUMS.txt)
```

On macOS without `sha256sum`, use `shasum -a 256` to create and verify the checksum file. Checksums detect accidental changes; they do not authenticate the sender. If any verification fails, stop and obtain a fresh export.

## Import branch refs into a local clone

After verifying `CHECKSUMS.txt` and `git bundle verify`, run from a clone that contains the shared base. Replace `/absolute/path/to/export/exports` with the actual local export path:

```sh
git fetch --no-tags --no-write-fetch-head /absolute/path/to/export/exports/open-instinct-super-rounds.bundle 'refs/heads/super/round-*:refs/heads/handoff/super/round-*'
git branch --list 'handoff/super/round-*'
```

The fetch reads a local bundle file only; it does not add a remote or push. Branches are imported under `handoff/` so existing `super/round-*` refs are not overwritten. If the base is missing, stop and use a clone that already contains it rather than forcing an import. To inspect the standalone source instead, extract `open-instinct-super-round-10.tar.gz`; it creates an `open-instinct/` folder. The archive does not include the pnpm cache, so offline setup needs a separately prepared cache and Node 22.19.0 or newer.
