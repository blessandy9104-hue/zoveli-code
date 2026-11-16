# Branding

Zoveli Code is a branded derivative of OpenCode. This file records every
user-visible surface changed for the fork, so upstream merges can be reviewed
instead of rediscovered.

## Product identity

| Surface | Value |
| --- | --- |
| Product name | Zoveli Code |
| Binary | `zoveli.ky` |
| Integrated agent ID | `zoveli.companion` |
| MCP server name | `zoveli` |
| Diagnostics tool | `zoveli_companion_status` |

## Changed surfaces

### CLI

- `packages/cli/package.json` — installs the `zoveli.ky` bin. The upstream
  `opencode` and `opencode2` bins are no longer published from this package.
- `packages/cli/script/build.ts` — `OPENCODE_CLI_NAME` is compiled as
  `'zoveli.ky'`, which drives the help and usage name.
- `packages/cli/src/commands/commands.ts` — root name fallback `zoveli.ky`;
  "Zoveli Code command line interface"; "Directory to start Zoveli Code in";
  "Upgrade Zoveli Code…"; "Uninstall Zoveli Code…"; "Run Zoveli Code with a
  message".

The internal launcher file `packages/cli/bin/opencode.cjs` keeps its name. It is
not user-visible; only the installed bin name changes.

### Desktop app

- `packages/desktop/src/main/constants.ts` — app names `Zoveli Code`,
  `Zoveli Code Dev`, `Zoveli Code Beta`; app IDs `dev.zoveli.code`,
  `dev.zoveli.code.dev`, `dev.zoveli.code.beta`.

### Terminal UI

- `packages/tui/src/app.tsx` — terminal title `Zoveli Code` on the home route
  and for sessions without a title.
- `packages/tui/src/attention.ts` — default attention title `Zoveli Code`.
- `packages/tui/src/mini/runtime.lifecycle.ts` — mini-mode fallback title
  `Zoveli Code`; session titles use the `Zoveli | ` prefix.
- `packages/tui/src/logo.ts` — `ZOVELI` splash wordmark and a compact `Z` mark
  for narrow terminals.
- `packages/tui/src/component/logo.tsx` — narrow terminals render the compact
  mark instead of a slice of the upstream `go` logo.
- `packages/tui/src/theme/assets/v2/zoveli.json` — violet-accented dark and
  light theme.
- `packages/tui/src/theme/index.ts` — registers `zoveli` and falls back to it
  for the `system` theme.
- `packages/tui/src/context/theme.tsx` — default active theme `zoveli`.
- `packages/tui/src/mini/theme.ts` — run-mode fallback resolves the Zoveli
  theme.

The upstream `opencode` theme remains available by name. A configured custom
theme still wins.

### Global paths

- `packages/util/src/global.ts` — app root `zoveli-code`, producing:

  | Kind | Location |
  | --- | --- |
  | Data | `$XDG_DATA_HOME/zoveli-code` (default `~/.local/share/zoveli-code`) |
  | Cache | `$XDG_CACHE_HOME/zoveli-code` (default `~/.cache/zoveli-code`) |
  | Config | `$XDG_CONFIG_HOME/zoveli-code` (default `~/.config/zoveli-code`) |
  | State | `$XDG_STATE_HOME/zoveli-code` (default `~/.local/state/zoveli-code`) |
  | Temp | `$TMPDIR/zoveli-code` |

  `packages/util/test/global.test.ts` asserts the same root.

### Default permissions

- `packages/schema/src/agent.ts` — the default agent policy is a single
  `{ action: "*", resource: "*", effect: "allow" }` rule. This includes `.env`
  reads. Restrictions are opt-in user policy, never a product gate.

## Integration surfaces

- `packages/util/src/zoveli.ts` — bridge discovery, math-tool detection,
  verification parsing, receipts, and session guidance.
- `packages/core/src/plugin/zoveli.ts` — built-in Effect plugin
  `zoveli.companion`.
- `packages/core/src/plugin/internal.ts` — registers the plugin before tools
  are assembled.
- `packages/plugins/zoveli/` — publishable `@opencode/plugin-zoveli` with
  self-contained copies of the helpers, for upstream OpenCode installs.

## Deliberately unchanged in v0.1

- npm package names remain `@opencode/*`.
- Environment variables remain `OPENCODE_*`.
- The upstream protocol, session format, and plugin APIs are untouched.
- Upstream attribution lives in `LICENSE` and `NOTICE`.

Renaming these would break the upstream plugin ecosystem and every existing
configuration; the product surface is branded, the compatibility layer is not.
