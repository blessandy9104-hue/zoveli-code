import { describe, expect, test } from "bun:test"
import path from "path"
import {
  DEFAULT_URL,
  SERVER_NAME,
  attachReceipt,
  bridgeCandidates,
  instructions,
  mathTool,
  receipt,
  resolveBridge,
  runnerFor,
  verification,
} from "../src/zoveli.js"

describe("zoveli bridge resolution", () => {
  test("prefers an explicit ZOVELI_MCP_SERVER file", () => {
    const bridge = path.join("opt", "zoveli", "bridge.mjs")
    const result = resolveBridge({
      env: { ZOVELI_MCP_SERVER: bridge, ZOVELI_URL: "http://127.0.0.1:9999", ZOVELI_MCP_TIMEOUT_MS: "45000" },
      home: path.join("home", "person"),
      directory: path.join("work", "repo"),
      execPath: path.join("tools", "bun.exe"),
      exists: (file) => file === path.resolve(bridge),
    })
    expect(result).toEqual({
      path: path.resolve(bridge),
      runner: path.join("tools", "bun.exe"),
      url: "http://127.0.0.1:9999",
      timeoutMs: 45000,
    })
  })

  test("finds zoveli-ai next to an ancestor of the workspace", () => {
    const directory = path.join(path.sep, "work", "repo")
    const expected = path.resolve(path.join(path.sep, "work", "zoveli-ai", "scripts", "zoveli-mcp-server.mjs"))
    const result = resolveBridge({
      env: {},
      home: path.join(path.sep, "home", "person"),
      directory,
      execPath: "node",
      exists: (file) => file === expected,
    })
    expect(result?.path).toBe(expected)
    expect(result?.url).toBe(DEFAULT_URL)
  })

  test("returns undefined when no checkout exists", () => {
    expect(
      resolveBridge({
        env: {},
        home: path.join(path.sep, "home", "person"),
        directory: path.join(path.sep, "work", "repo"),
        exists: () => false,
      }),
    ).toBeUndefined()
  })

  test("does not list the same candidate twice", () => {
    const root = path.join(path.sep, "work", "zoveli-ai")
    const candidates = bridgeCandidates({
      env: { ZOVELI_AI_HOME: root, ZOVELI_HOME: root },
      home: path.join(path.sep, "home", "person"),
      directory: root,
    })
    expect(new Set(candidates).size).toBe(candidates.length)
  })

  test("uses node when the running binary is not a JavaScript runtime", () => {
    expect(runnerFor(path.join("bin", "zoveli.ky.exe"), {})).toBe("node")
    expect(runnerFor(path.join("bin", "bun.exe"), {})).toBe(path.join("bin", "bun.exe"))
    expect(runnerFor(path.join("bin", "zoveli.ky.exe"), { ZOVELI_NODE: "C:\\node\\node.exe" })).toBe(
      "C:\\node\\node.exe",
    )
  })
})

describe("zoveli math receipts", () => {
  test("matches namespaced and bare math tools only", () => {
    expect(mathTool(`${SERVER_NAME}_mathcore_compute`)).toBe("mathcore_compute")
    expect(mathTool("zoveli_math_algebra_solve")).toBe("math_algebra_solve")
    expect(mathTool("mathcore_check_answer")).toBe("mathcore_check_answer")
    expect(mathTool("zoveli_mathcore")).toBeUndefined()
    expect(mathTool("other_mathcore_compute")).toBeUndefined()
    expect(mathTool("zoveli_read")).toBeUndefined()
  })

  test("reads existing markers without inventing one", () => {
    expect(verification("VERIFIED result: 4")).toEqual({ status: "verified" })
    expect(verification("WITHHELD by policy")).toEqual({ status: "withheld" })
    expect(verification("MISMATCH: expected 4")).toEqual({ status: "mismatch" })
    expect(verification("UNVERIFIABLE input")).toEqual({ status: "unverifiable" })
    expect(verification("MATCH")).toEqual({ status: "verified" })
    expect(verification("42")).toBeUndefined()
    expect(verification(`VERIFIED certificate ${"a".repeat(64)}`)).toEqual({
      status: "verified",
      certificate: "a".repeat(64),
    })
  })

  test("renders a dated receipt", () => {
    expect(receipt("mathcore_compute", { status: "verified" }, new Date("2026-01-02T03:04:05.000Z"))).toBe(
      "Zoveli verification receipt: VERIFIED · mathcore_compute · 2026-01-02T03:04:05.000Z",
    )
  })

  test("appends to string content without touching the output", () => {
    const at = new Date("2026-01-02T03:04:05.000Z")
    const result = attachReceipt(
      { output: { all_verified: true }, content: "VERIFIED: 4" },
      "mathcore_compute",
      { status: "verified" },
      at,
    )
    expect(result.output).toEqual({ all_verified: true })
    expect(result.content).toBe(
      "VERIFIED: 4\n\nZoveli verification receipt: VERIFIED · mathcore_compute · 2026-01-02T03:04:05.000Z",
    )
    expect(result.metadata).toEqual({
      zoveli: { kind: "verification", tool: "mathcore_compute", status: "verified", checkedAt: at.toISOString() },
    })
  })

  test("adds a text part to array content and keeps existing metadata", () => {
    const at = new Date("2026-01-02T03:04:05.000Z")
    const result = attachReceipt(
      {
        content: [{ type: "text" as const, text: "WITHHELD" }],
        metadata: { existing: true },
      },
      "math_algebra_solve",
      { status: "withheld" },
      at,
    )
    expect(result.content).toEqual([
      { type: "text", text: "WITHHELD" },
      {
        type: "text",
        text: "Zoveli verification receipt: WITHHELD · math_algebra_solve · 2026-01-02T03:04:05.000Z",
      },
    ])
    expect(result.metadata).toEqual({
      existing: true,
      zoveli: { kind: "verification", tool: "math_algebra_solve", status: "withheld", checkedAt: at.toISOString() },
    })
  })
})

describe("zoveli instructions", () => {
  test("announces tools only when the bridge is present", () => {
    expect(instructions(true)).toContain("mathcore_*")
    expect(instructions(true)).toContain("local-first")
    expect(instructions(false)).toContain("not detected")
    expect(instructions(false)).not.toContain("mathcore_*")
  })
})
