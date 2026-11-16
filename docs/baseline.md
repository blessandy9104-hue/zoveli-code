# Baseline

Verification record for the fork, before packaging (Phase 5) and the first
public release. Re-run these commands after each upstream merge.

## Environment

| Item | Value |
| --- | --- |
| OS | Windows (`win32`) |
| Repository | `https://github.com/blessandy9104-hue/zoveli-code` |
| Upstream import | `dffd08973f` (`chore: import OpenCode dev history`) |
| Planning commits | `5129c55b25`, `b1283f1b9a` |
| Bun | `1.4.4` |
| Node | `v24.22.1` |
| Zoveli AI checkout | `F:\zoveli-ai` |
| Zoveli server | `http://127.0.0.1:8080`, 60 tools |

## Install

```sh
bun install
```

- Initial install: 1,804 packages in 1,809s.
- Incremental installs after the first: ~14s.
- `bun.lock` changed by the new workspace package (`packages/plugins/zoveli`):
  +18/−2 lines.

`bun install` warns that these patches no longer apply: `@standard-community/standard-openapi`,
`@ai-sdk/mistral`, `gcp-metadata`, `@ai-sdk/google`. The lockfile still
resolves; this predates the fork's code changes.

### Untrusted postinstalls

`bun pm untrusted` lists scripts that were not run. They do not block
typechecking or tests, but they must be reviewed before building installers:

- `@ast-grep/cli`, `@parcel/watcher`, `sharp`, `workerd`,
  `@tailwindcss/oxide`, `@sentry/cli`
- `@ibm/plex`, `electron-winstaller`

## Typechecks

All commands run from the repository root with Bun `1.4.4`.

| Package | Command | Result |
| --- | --- | --- |
| `schema` | `bun run --cwd packages/schema typecheck` | 129 files, no errors |
| `tui` | `bun run --cwd packages/tui typecheck` | 1,918 files across 2 projects, no errors |
| `cli` | `bun run --cwd packages/cli typecheck` | 2,182 files, no errors |
| `util` | `bun run --cwd packages/util typecheck` | 70 files, no errors |
| `core` | `bun run --cwd packages/core typecheck` | 2,016 files across 2 projects, no errors |
| `@opencode/plugin-zoveli` | `bun run --cwd packages/plugins/zoveli typecheck` | 171 files, no errors |
| `desktop` | `bun run --cwd packages/desktop typecheck` | Blocked by a pre-existing Windows checkout issue, see below |

### Desktop (pre-existing, not a fork regression)

`packages/app/src/custom-elements.d.ts` is stored in git with mode `120000`
(a symlink). Git for Windows checks it out as a text file containing
`../../ui/src/custom-elements.d.ts`, so TypeScript reports `TS1128` and stops
before checking 2,332 files.

Verify with:

```sh
git ls-files -s packages/app/src/custom-elements.d.ts
```

Fix by enabling symlink support in the checkout, or by replacing the symlink
with a real re-export in a separate upstream-compatible change.

## Tests

`packages/util`:

```sh
bun run --cwd packages/util test
```

Result: **147 pass, 1 skip, 3 fail**, 384 expectations, 151 tests across 21
files. The failures vary between runs and are all the default 5s timeout on
this machine. This run:

- `observability-otlp.test.ts`: one test, 45.0s
- `global.test.ts`: two tests, 6.9s and 5.1s

An earlier run timed out on the two `qr.test.ts` cases instead. Re-running the
slow files with a larger limit passes:

```sh
bun test --timeout 120000 test/global.test.ts test/global-roots.test.ts test/observability-otlp.test.ts test/qr.test.ts
```

Result: **27 pass, 0 fail**, 104 expectations.

Zoveli helper tests:

```sh
bun test --timeout 120000 test/zoveli.test.ts
```

Result: **11 pass, 0 fail**, 31 expectations. Covers bridge discovery, runner
selection, math-tool matching, verification parsing, receipts, receipt
attachment, and injected guidance.

Global path tests (`global.test.ts`, `global-roots.test.ts`) pass with the
`zoveli-code` root.

## Zoveli integration

### Bridge, directly

A minimal stdio MCP client spawned
`F:\zoveli-ai\scripts\zoveli-mcp-server.mjs` with Node:

- `initialize` → `zoveli-local` `0.1.0`, protocol `2025-03-26`
- `tools/list` → **60 tools**, 21 matching `mathcore_*` / `math_*`
- `tools/call mathcore_compute` with `2+2` →

```json
{
  "all_verified": true,
  "results": [
    {
      "command": "evaluate 2+2",
      "status": "VERIFIED",
      "certificate": "73a2b17bd9d0afb24e9f99b5d00ef8f031e99b1131c040a23a9b26e038804fc6",
      "value": "4",
      "caveats": [],
      "confirmations": ["method:sympy-exact", "method:rational-arithmetic", "method:mpmath-60-digits"]
    }
  ]
}
```

### Plugin, inside Zoveli Code

```powershell
$env:ZOVELI_MCP_SERVER='F:\zoveli-ai\scripts\zoveli-mcp-server.mjs'
bun run --cwd packages/cli src/index.ts --standalone --print-logs --log-level debug models
```

Server logs include:

```text
mcp connected server=zoveli tools=60
```

That proves discovery, registration, process spawn, MCP handshake, and tool
catalog loading. `mcp list` does not show it because the plugin registers the
server in the MCP transform after the CLI reads configuration; the server
status is available through `zoveli_companion_status` inside a session.

### Model-driven smoke test (incomplete)

A full model-driven call was attempted but not completed:

- `opencode/deepseek-v4.1-flash-free` returned "Free usage limit reached".
- Ollama `qwen3:1.7b`, `qwen3:4b`, and `qwen3:8b` runs were interrupted by
  harness/server restarts, and the small models did not reliably select the
  namespaced Code Mode tool.

The deterministic checks above cover the same path except model tool
selection. Repeat this once a reliable tool-calling model is configured:

```sh
ZOVELI_MCP_SERVER=F:\zoveli-ai\scripts\zoveli-mcp-server.mjs \
  bun run --cwd packages/cli src/index.ts --standalone run --auto \
  --model <provider/model> \
  "Use execute to call tools.zoveli.mathcore_compute({ expression: '2+2' }) and print the JSON verbatim."
```

Expected: output containing `"status": "VERIFIED"`, `"value": "4"`, and a
`Zoveli verification receipt: VERIFIED` line appended by the plugin.

## Known warnings

- Windows CRLF conversion notices for `bun.lock` and edited TUI files; no
  content difference.
- `desktop` typecheck blocked by the symlink checkout described above.
- Untrusted postinstall scripts listed above.
