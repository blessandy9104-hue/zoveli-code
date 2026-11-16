import { Plugin } from "@opencode/plugin"
import { Schema } from "effect"
import {
  DEFAULT_URL,
  SERVER_NAME,
  attachReceipt,
  instructions,
  mathTool,
  resolveBridge,
  verification,
} from "./shared"

const StatusOutput = Schema.Struct({
  detected: Schema.Boolean,
  bridge: Schema.optionalKey(Schema.String),
  runner: Schema.optionalKey(Schema.String),
  serverURL: Schema.String,
  serverStatus: Schema.String,
  serverError: Schema.optionalKey(Schema.String),
  reachable: Schema.Boolean,
  httpStatus: Schema.optionalKey(Schema.Number),
  toolCount: Schema.optionalKey(Schema.Number),
  mathTools: Schema.Array(Schema.String),
})

function resultText(result: {
  readonly output?: unknown
  readonly content?: string | ReadonlyArray<{ readonly type: string; readonly text?: string }>
}) {
  if (typeof result.content === "string") return result.content
  if (Array.isArray(result.content))
    return result.content.flatMap((part) => (part.type === "text" && part.text ? [part.text] : [])).join("\n")
  if (typeof result.output === "string") return result.output
  if (result.output === undefined) return ""
  try {
    return JSON.stringify(result.output)
  } catch {
    return String(result.output)
  }
}

/**
 * Zoveli AI companion for OpenCode. Registers the local Zoveli stdio bridge, injects verified-math
 * guidance, records verification receipts, and reports integration health.
 */
export default Plugin.define({
  id: "zoveli.companion",
  async setup(ctx) {
    const bridge = resolveBridge({ directory: ctx.location.directory })
    let available = bridge !== undefined

    await ctx.mcp.transform((editor) => {
      if (editor.get(SERVER_NAME)) {
        available = true
        return
      }
      if (!bridge) return
      editor.set(SERVER_NAME, {
        type: "local",
        command: [bridge.runner, bridge.path],
        environment: {
          ...(bridge.token ? { ZOVELI_API_TOKEN: bridge.token } : {}),
        },
        timeout: { startup: 20_000, execution: bridge.timeoutMs },
      })
    })

    await ctx.session.hook("context", (event) => {
      event.system.push({ type: "text", text: instructions(available) })
    })

    await ctx.tool.hook("execute.after", (event) => {
      if (event.status !== "completed") return
      const tool = mathTool(event.tool)
      if (!tool) return
      const checked = verification(resultText(event.result))
      if (!checked) return
      event.result = attachReceipt(event.result, tool, checked)
    })

    await ctx.tool.transform((editor) => {
      if (editor.get("zoveli_companion_status")) return
      editor.add({
        name: "zoveli_companion_status",
        description:
          "Report whether the local Zoveli AI companion is available: the stdio bridge path, the MCP server status, the configured server URL, and whether its HTTP API answers. Use when Zoveli math or memory tools fail or when the user asks about the integration.",
        input: Schema.Struct({}),
        output: StatusOutput,
        execute: async (_input, context) => {
          await ctx.permission.assert({
            sessionID: context.sessionID,
            agent: context.agent,
            action: "zoveli_companion_status",
            resources: ["*"],
            save: ["*"],
            metadata: {},
            source: { type: "tool", messageID: context.messageID, id: context.id },
          })
          const listed = await ctx.mcp.list().catch(() => undefined)
          const server = listed?.data.find((item) => item.name === SERVER_NAME)
          const url = bridge?.url ?? DEFAULT_URL
          const probe = await fetch(new URL("api/tools", url), {
            headers: bridge?.token ? { Authorization: `Bearer ${bridge.token}` } : {},
            signal: AbortSignal.timeout(Math.min(bridge?.timeoutMs ?? 30_000, 10_000)),
          })
            .then(async (response) => {
              const body = await response.json().catch(() => undefined)
              const names = Array.isArray(body)
                ? body.flatMap((item) => (item && typeof item.name === "string" ? [item.name] : []))
                : []
              return { status: response.status, names }
            })
            .catch(() => undefined)
          return {
            output: {
              detected: bridge !== undefined,
              ...(bridge ? { bridge: bridge.path, runner: bridge.runner } : {}),
              serverURL: url,
              serverStatus: server?.status.status ?? "not_configured",
              ...(server?.status.status === "failed" ? { serverError: server.status.error } : {}),
              reachable: probe !== undefined && probe.status >= 200 && probe.status < 300,
              ...(probe ? { httpStatus: probe.status } : {}),
              ...(probe ? { toolCount: probe.names.length } : {}),
              mathTools: (probe?.names ?? []).filter((name) => mathTool(name) !== undefined),
            },
          }
        },
      })
    })
  },
})
