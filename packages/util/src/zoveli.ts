import fs from "fs"
import os from "os"
import path from "path"

/** MCP server name used for the companion Zoveli AI bridge. */
export const SERVER_NAME = "zoveli"

/** The bridge only accepts loopback URLs; this mirrors its default. */
export const DEFAULT_URL = "http://127.0.0.1:8080"

export const BRIDGE_FILE = path.join("scripts", "zoveli-mcp-server.mjs")

export interface ResolvedBridge {
  readonly path: string
  readonly runner: string
  readonly url: string
  readonly token?: string
  readonly timeoutMs: number
}

export interface ResolveBridgeOptions {
  readonly env?: Readonly<Record<string, string | undefined>>
  readonly home?: string
  readonly directory?: string
  readonly execPath?: string
  readonly exists?: (file: string) => boolean
}

/** Picks the script runner that can execute the bridge in this process. */
export function runnerFor(execPath: string, env: Readonly<Record<string, string | undefined>> = process.env) {
  const override = env.ZOVELI_NODE
  if (override) return override
  const name = path.parse(execPath).name.toLowerCase()
  if (name === "node" || name === "nodejs" || name === "bun" || name === "bunx" || name === "deno") return execPath
  // A packaged Zoveli Code binary is not a JavaScript runtime. Zoveli AI requires Node, so prefer it.
  return "node"
}

function unique(values: ReadonlyArray<string | undefined>) {
  const seen = new Set<string>()
  const result: string[] = []
  for (const value of values) {
    if (!value) continue
    const resolved = path.resolve(value)
    const key = process.platform === "win32" ? resolved.toLowerCase() : resolved
    if (seen.has(key)) continue
    seen.add(key)
    result.push(resolved)
  }
  return result
}

export function bridgeCandidates(options: ResolveBridgeOptions = {}) {
  const env = options.env ?? process.env
  const home = options.home ?? os.homedir()
  const directory = options.directory ?? process.cwd()
  const explicit = env.ZOVELI_MCP_SERVER
  const roots = [
    explicit,
    env.ZOVELI_AI_HOME,
    env.ZOVELI_HOME,
    path.join(home, "zoveli-ai"),
    path.join(home, "ZOVELI-AI"),
  ]
  const ancestors: string[] = []
  let current = path.resolve(directory)
  for (let depth = 0; depth < 8; depth++) {
    ancestors.push(current, path.join(current, "zoveli-ai"))
    const parent = path.dirname(current)
    if (parent === current) break
    current = parent
  }
  return unique([
    ...roots.map((root) => (root && path.extname(root) === ".mjs" ? root : root && path.join(root, BRIDGE_FILE))),
    ...ancestors.map((ancestor) => path.join(ancestor, BRIDGE_FILE)),
  ])
}

/**
 * Finds the local Zoveli AI stdio bridge. Returns undefined when this machine has no Zoveli AI checkout;
 * the rest of Zoveli Code keeps working and the companion plugin stays inactive.
 */
export function resolveBridge(options: ResolveBridgeOptions = {}): ResolvedBridge | undefined {
  const env = options.env ?? process.env
  const exists = options.exists ?? fs.existsSync
  const bridge = bridgeCandidates(options).find((candidate) => exists(candidate))
  if (!bridge) return undefined
  const token = env.ZOVELI_API_TOKEN || undefined
  const parsed = Number.parseInt(env.ZOVELI_MCP_TIMEOUT_MS ?? "", 10)
  const timeoutMs = Number.isFinite(parsed) && parsed >= 1000 ? Math.min(parsed, 600_000) : 30_000
  return {
    path: bridge,
    runner: runnerFor(options.execPath ?? process.execPath, env),
    url: env.ZOVELI_URL || DEFAULT_URL,
    ...(token === undefined ? {} : { token }),
    timeoutMs,
  }
}

/** Returns the bare Zoveli math tool name, or undefined when the call is not a math computation. */
export function mathTool(tool: string, server = SERVER_NAME) {
  const namespace = `${server.replaceAll(".", "_")}_`
  const bare = tool.startsWith(namespace) ? tool.slice(namespace.length) : tool
  return /^(mathcore|math)_[a-z0-9_]+$/i.test(bare) ? bare : undefined
}

export type VerificationStatus = "verified" | "withheld" | "mismatch" | "unverifiable"

export interface Verification {
  readonly status: VerificationStatus
  readonly certificate?: string
}

/** Reads the verification marker Zoveli already prints; it never decides a new result. */
export function verification(text: string): Verification | undefined {
  const upper = text.toUpperCase()
  const status: VerificationStatus | undefined = /\bMISMATCH\b/.test(upper)
    ? "mismatch"
    : /\bWITHHELD\b/.test(upper)
      ? "withheld"
      : /\bUNVERIFIABLE\b|\bUNCOMPARABLE\b/.test(upper)
        ? "unverifiable"
        : /\bVERIFIED\b|\bMATCH\b/.test(upper)
          ? "verified"
          : undefined
  if (!status) return undefined
  const certificate = /\b([a-f0-9]{64})\b/i.exec(text)?.[1]?.toLowerCase()
  return { status, ...(certificate === undefined ? {} : { certificate }) }
}

export function receipt(tool: string, result: Verification, at = new Date()) {
  const certificate = result.certificate ? ` sha256:${result.certificate}` : ""
  return `Zoveli verification receipt: ${result.status.toUpperCase()} · ${tool}${certificate} · ${at.toISOString()}`
}

export interface ReceiptResult {
  readonly output?: unknown
  readonly content?: string | ReadonlyArray<{ readonly type: string; readonly text?: string }>
  readonly metadata?: Record<string, unknown>
}

export interface ReceiptMetadata {
  readonly metadata: Record<string, unknown> & {
    readonly zoveli: {
      readonly kind: "verification"
      readonly tool: string
      readonly status: VerificationStatus
      readonly certificate?: string
      readonly checkedAt: string
    }
  }
}

/** Adds metadata and a trailing text part. The payload, output, and existing content stay untouched. */
export function attachReceipt<T extends ReceiptResult>(
  result: T,
  tool: string,
  checked: Verification,
  at = new Date(),
): T & ReceiptMetadata {
  const line = receipt(tool, checked, at)
  const content = result.content
  return {
    ...result,
    metadata: {
      ...(result.metadata ?? {}),
      zoveli: {
        kind: "verification",
        tool,
        status: checked.status,
        ...(checked.certificate ? { certificate: checked.certificate } : {}),
        checkedAt: at.toISOString(),
      },
    },
    content:
      typeof content === "string"
        ? `${content}\n\n${line}`
        : [...(content ?? []), { type: "text" as const, text: line }],
  } as T & ReceiptMetadata
}

/** System guidance injected into every session. Claims only what the local bridge can back. */
export function instructions(available: boolean) {
  if (!available)
    return `<zoveli>
Zoveli AI was not detected on this machine, so its verified math, memory, and vault tools are unavailable.
Do not claim any result is verified by Zoveli. Continue normally with the tools you have.
</zoveli>`
  return `<zoveli>
This workspace is connected to the user's local Zoveli AI server through the \`${SERVER_NAME}\` MCP server.
- Zoveli's math tools are named \`mathcore_*\` and \`math_*_solve\` in the \`${SERVER_NAME}\` namespace. Use them for arithmetic, symbolic math, units, statistics, and any calculation where correctness matters. Zoveli returns independently verified results; do not compute those answers mentally or with throwaway scripts.
- In Code Mode call them as \`await tools.${SERVER_NAME}.mathcore_compute({ ... })\`; when Code Mode is off, the direct name is \`${SERVER_NAME}_mathcore_compute\`.
- Treat Zoveli output as authoritative. Never rewrite, re-round, or override a VERIFIED result. If a result is WITHHELD or MISMATCH, do not guess the missing value; explain the status and ask for what is needed.
- Zoveli is the source of truth for the user's memory, vault, and domain data. Prefer its tools over ad-hoc local files when both can answer.
- This integration is local-first. Do not send vault contents or Zoveli results to remote services unless the user asks.
- If a Zoveli tool is unavailable, continue normally but do not claim its result was verified.
</zoveli>`
}
