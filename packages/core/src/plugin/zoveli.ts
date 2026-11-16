export * as ZoveliPlugin from "./zoveli.js"

import { SystemPart, ToolFailure } from "@opencode/ai/effect"
import { define } from "@opencode/plugin/effect/plugin"
import { Global } from "@opencode/util/global"
import {
  DEFAULT_URL,
  SERVER_NAME,
  attachReceipt,
  instructions,
  mathTool,
  resolveBridge,
  verification,
} from "@opencode/util/zoveli"
import { Effect, Schema } from "effect"
import { Permission } from "../permission.js"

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

export const Plugin = define({
  id: "zoveli.companion",
  effect: Effect.fn("ZoveliPlugin")(function* (ctx) {
    const global = yield* Global.Service
    const permission = yield* Permission.Service
    const bridge = resolveBridge({ home: global.home, directory: ctx.location.directory })
    let available = bridge !== undefined

    // The companion server is additive: an explicit `zoveli` entry in the user's config always wins.
    yield* ctx.mcp.transform((editor) => {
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

    yield* ctx.session.hook("context", (event) => {
      event.system.push(SystemPart.make(instructions(available)))
      return Effect.void
    })

    // Receipts are additive: Zoveli's own result is never rewritten or rounded.
    yield* ctx.tool.hook("execute.after", (event) => {
      if (event.status !== "completed") return Effect.void
      const tool = mathTool(event.tool)
      if (!tool) return Effect.void
      const checked = verification(resultText(event.result))
      if (!checked) return Effect.void
      event.result = attachReceipt(event.result, tool, checked)
      return Effect.void
    })

    yield* ctx.tool.transform((editor) => {
      if (editor.get("zoveli_companion_status")) return
      editor.add({
        name: "zoveli_companion_status",
        description:
          "Report whether the local Zoveli AI companion is available: the stdio bridge path, the MCP server status, the configured server URL, and whether its HTTP API answers. Use when Zoveli math or memory tools fail or when the user asks about the integration.",
        input: Schema.Struct({}),
        output: StatusOutput,
        execute: (_input, context) =>
          Effect.gen(function* () {
            yield* permission.assert({
              action: "zoveli_companion_status",
              resources: ["*"],
              save: ["*"],
              metadata: {},
              ...Permission.invocation(context),
            })
            const listed = yield* ctx.mcp.list().pipe(Effect.catch(() => Effect.succeed(undefined)))
            const server = listed?.data.find((item) => item.name === SERVER_NAME)
            const url = bridge?.url ?? DEFAULT_URL
            const probe = yield* Effect.tryPromise({
              try: async () => {
                const response = await fetch(new URL("api/tools", url), {
                  headers: bridge?.token ? { Authorization: `Bearer ${bridge.token}` } : {},
                  signal: AbortSignal.timeout(Math.min(bridge?.timeoutMs ?? 30_000, 10_000)),
                })
                const body = await response.json().catch(() => undefined)
                const catalog = Array.isArray(body)
                  ? body.flatMap((item) =>
                      item && typeof item.name === "string" ? [{ name: item.name }] : [],
                    )
                  : []
                return {
                  status: response.status,
                  names: catalog.map((item) => item.name),
                }
              },
              catch: () => undefined,
            })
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
          }).pipe(
            Effect.mapError(
              (error) =>
                new ToolFailure({ message: error instanceof Error ? error.message : String(error), error }),
            ),
          ),
      })
    })
  }),
})
