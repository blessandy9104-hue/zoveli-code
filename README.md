# Zoveli Code

> **Status: Phase 3 — companion integration.** The CLI/TUI branding, the Zoveli
> MCP plugin, verification receipts, and the publishable plugin package are
> implemented. Packaged installers are Phase 5; run from source for now. See
> [PLAN.md](PLAN.md) for the roadmap and [docs/baseline.md](docs/baseline.md)
> for the verification record.

Zoveli Code is the local-first coding agent for the
[Zoveli AI](https://github.com/blessandy9104-hue/zoveli-ai) project. It is a
Zoveli-branded derivative of [OpenCode](https://github.com/anomalyco/opencode),
MIT licensed, designed to connect the Zoveli math, memory, and trust surfaces to
a full coding-agent runtime.

## Why

Zoveli AI already ships a local-first assistant with verified math, local
memory, a vault, and an MCP tool surface. OpenCode already ships a mature
coding-agent runtime: a terminal UI, durable sessions, provider/model catalog,
permissions, plugins, LSPs, formatters, MCP servers, and worktrees.

Zoveli Code combines them:

- **OpenCode runtime** for coding, shell, file edits, providers, and sessions.
- **Zoveli MCP bridge** for verified math (`mathcore_*`, `math_*`) and local
  memory/vault tools.
- **Zoveli trust model** for verification receipts and local-first defaults.
- **Zoveli branding** for the product surface, installers, and documentation.

## Principles

- **The user owns the machine.** Every capability the project ships is
  available to its owner. We do not add paternalistic gates, hidden limits, or
  mandatory approvals. Permission policies exist so the owner can restrict
  themselves if they want to, not so the product can restrict the owner.
- **Local-first by default, never local-only by force.** Local models and local
  tools work without a network; cloud providers and remote MCP remain available
  when the owner configures them.
- **Verification is additive.** Verified math is shown explicitly, but the
  agent never pretends an unverified result is verified.
- **No telemetry, no training on user data, no lock-in.**

The CLI binary is `zoveli.ky`; the product name is **Zoveli Code**.

## Repository relationship

| Repository | Role |
| --- | --- |
| [`blessandy9104-hue/zoveli-ai`](https://github.com/blessandy9104-hue/zoveli-ai) | Product monorepo: runtime, mathcore, memory, vault, desktop, CLI. |
| [`anomalyco/opencode`](https://github.com/anomalyco/opencode) | Upstream open-source coding agent this repository derives from. |
| `blessandy9104-hue/zoveli-code` (this repository) | Zoveli-branded OpenCode derivative and Zoveli integration plugin. |

## How it fits together

```text
Zoveli Code CLI / TUI (binary: zoveli.ky)
  -> built-in plugin `zoveli.companion`
    -> MCP server `zoveli`
      -> scripts/zoveli-mcp-server.mjs (in the Zoveli AI checkout)
        -> local Zoveli server (127.0.0.1:8080)
          -> mathcore / memory / vault / local tools
```

The integration is deliberately kept at the MCP and plugin boundary. Zoveli's
monorepo remains the source of truth for math and memory; Zoveli Code remains a
maintainable fork of OpenCode.

### What Phase 3 ships

- Branded `zoveli.ky` CLI, Zoveli Code TUI titles, compact `Z` mark, and a
  violet `zoveli` theme. Global state lives under `zoveli-code` paths.
- A default agent policy with full owner authority. Restrictions are opt-in.
- Automatic discovery of the local Zoveli bridge, with no registration when
  Zoveli AI is absent. The rest of the agent keeps working.
- The `zoveli` MCP server: 60 tools on a stock Zoveli install, including 21
  `mathcore_*` / `math_*` tools.
- Session guidance that makes Zoveli math, memory, and vault results
  authoritative, and forbids claiming Zoveli verification when it is absent.
- Additive verification receipts on math tool results. Results are never
  rewritten or re-rounded.
- `zoveli_companion_status` for diagnostics.
- `@opencode/plugin-zoveli`: the same integration as a publishable plugin for
  upstream OpenCode builds.

## Run from source

Requirements:

- [Bun](https://bun.sh) `1.4.4` or newer.
- Node.js on `PATH` for the Zoveli bridge, unless `ZOVELI_NODE` points at one.
- A local [Zoveli AI](https://github.com/blessandy9104-hue/zoveli-ai) checkout
  with its server running. v0.1 does not install or start Zoveli AI for you.

```sh
bun install
bun run dev
```

The CLI alone:

```sh
bun run --cwd packages/cli src/index.ts --help
```

If the bridge is not auto-discovered, point at it explicitly:

```powershell
$env:ZOVELI_MCP_SERVER = "F:\zoveli-ai\scripts\zoveli-mcp-server.mjs"
bun run --cwd packages/cli src/index.ts --standalone run --auto "Use Zoveli to compute 2+2"
```

### Bridge configuration

| Variable | Purpose |
| --- | --- |
| `ZOVELI_MCP_SERVER` | Bridge file, or a Zoveli checkout containing `scripts/zoveli-mcp-server.mjs`. |
| `ZOVELI_AI_HOME`, `ZOVELI_HOME` | Zoveli checkout locations to search. |
| `ZOVELI_URL` | Zoveli server URL. Loopback HTTP only; default `http://127.0.0.1:8080`. |
| `ZOVELI_API_TOKEN` | Bearer token for the local server, when configured. |
| `ZOVELI_MCP_TIMEOUT_MS` | Tool execution timeout, clamped to 1s–10min; default 30s. |
| `ZOVELI_NODE` | Node executable used to run the bridge. |

Without `ZOVELI_MCP_SERVER`, the plugin searches `ZOVELI_AI_HOME`,
`ZOVELI_HOME`, `~/zoveli-ai`, `~/ZOVELI-AI`, and `scripts/zoveli-mcp-server.mjs`
in the workspace or its ancestors.

## Verify

```sh
bun run --cwd packages/util typecheck
bun run --cwd packages/core typecheck
bun run --cwd packages/plugins/zoveli typecheck
bun run --cwd packages/util test
```

The full test suite needs `--timeout 120000` on slow disks; see
[docs/baseline.md](docs/baseline.md) for exact results, the desktop symlink
caveat, and the direct bridge transcript.

## Documentation

- [PLAN.md](PLAN.md) — architecture, phases, milestones, risks, and decisions.
- [docs/branding.md](docs/branding.md) — every user-visible string and path
  changed for the fork.
- [docs/baseline.md](docs/baseline.md) — environment, commands, results, and
  known warnings.
- [NOTICE](NOTICE) — upstream attribution.

## License

MIT. This project includes software derived from OpenCode, Copyright (c) 2025
opencode. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

Zoveli Code is not affiliated with or endorsed by the OpenCode maintainers.
