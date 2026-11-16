# Zoveli companion plugin

Connects OpenCode to a local [Zoveli AI](https://github.com/blessandy9104-hue/zoveli-ai) server through its stdio MCP bridge.

The plugin:

- registers the `zoveli` MCP server when `scripts/zoveli-mcp-server.mjs` is found;
- injects guidance that makes Zoveli's verified math, memory, and vault tools authoritative;
- appends a verification receipt to `mathcore_*` and `math_*` results without rewriting them;
- adds `zoveli_companion_status` for diagnostics.

Zoveli Code already ships this integration as a built-in plugin. Install this package only for other OpenCode builds.

## Install

```sh
opencode plugin add '@opencode/plugin-zoveli'
```

## Bridge discovery

The plugin looks for the bridge in this order:

1. `ZOVELI_MCP_SERVER` (a file path, or a Zoveli checkout containing `scripts/zoveli-mcp-server.mjs`)
2. `ZOVELI_AI_HOME`
3. `ZOVELI_HOME`
4. `~/zoveli-ai`
5. `~/ZOVELI-AI`
6. `scripts/zoveli-mcp-server.mjs` in the workspace or one of its ancestors

The bridge itself accepts `ZOVELI_URL` (loopback only, default `http://127.0.0.1:8080`), `ZOVELI_API_TOKEN`, and `ZOVELI_MCP_TIMEOUT_MS`. Set `ZOVELI_NODE` to choose the Node executable used to run the bridge; otherwise the plugin uses the current runtime when it is Node or Bun and falls back to `node`.

Nothing is registered when no bridge is found. The rest of OpenCode keeps working, and the injected guidance says Zoveli is unavailable.
