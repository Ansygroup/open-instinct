# Open Instinct Super — local export

`open-instinct-super-rounds.bundle` contains all nine local `super/round-*` branches and their commits after the shared base `2e5e71b72622d1262e212da7deb0e785bd95facd`. The source clone was shallow, so the bundle requires that base to be present in your clone; it does not contain the older upstream history. `open-instinct-super-round-8.tar.gz` is the standalone final source tree, without Git history, installed dependencies, or `dist` build outputs. Extract the archive to read or build the source; import the bundle if you also want the branches and commits. Neither export contains local demo journals or local Git settings.

## Verify and unpack

In a terminal in the export folder, run `sha256sum -c CHECKSUMS.txt`. On macOS, use `shasum -a 256 -c CHECKSUMS.txt` if `sha256sum` is missing. All three entries should say `OK`. If any fails, stop and obtain a fresh copy. Checksums detect changes to the files; they do not authenticate the sender.

Copy the archive to an empty folder, then run:

```sh
tar -xzf open-instinct-super-round-8.tar.gz
```

It creates an `open-instinct/` folder. Open `docs/OWNER-RUN-GUIDE.md` inside it. The source export does not include pnpm's dependency cache; offline setup needs a separately prepared cache and Node 22.19.0 or newer.

## Import the branches into your own Git clone

First verify the checksums as above. Then open a terminal in your own clone and replace `/absolute/path/to/export` below with the actual folder path. Run the commands one at a time:

```sh
git bundle verify /absolute/path/to/export/open-instinct-super-rounds.bundle
```

If Git reports the shared base is missing, stop and use a local clone that already contains it, or use the standalone source archive. Do not force the import or edit your Git history to work around a missing base.

```sh
git fetch --no-tags --no-write-fetch-head /absolute/path/to/export/open-instinct-super-rounds.bundle 'refs/heads/super/round-*:refs/heads/handoff/super/round-*'
```

```sh
git branch --list 'handoff/super/round-*'
```

The fetch reads only the local bundle file and does not add a remote or push. Branches are imported under `handoff/` so existing `super/round-*` branches are not overwritten. If `handoff/` is already in use, choose an unused prefix in the fetch command rather than forcing an update. If the path contains spaces, put double quotes around it in both commands. With a clean working tree, you can then run `git switch handoff/super/round-8` to inspect the final branch.
