import { app } from "electron"

type Channel = "local" | "dev" | "beta" | "prod"

const raw = import.meta.env.OPENCODE_CHANNEL

export const CHANNEL: Channel = raw === "local" || raw === "dev" || raw === "beta" || raw === "prod" ? raw : "dev"

export const VERSION = app.isPackaged ? app.getVersion() : (process.env.OPENCODE_VERSION ?? app.getVersion())

const appNames: Record<string, string> = {
  dev: "Zoveli Code Dev",
  beta: "Zoveli Code Beta",
  prod: "Zoveli Code",
}

const appIDs: Record<string, string> = {
  dev: "dev.zoveli.code.dev",
  beta: "dev.zoveli.code.beta",
  prod: "dev.zoveli.code",
}

// Local renderer/server mode keeps the dev application identity.
export const APP_NAME = app.isPackaged ? appNames[CHANNEL] : "Zoveli Code Dev"

export const APP_ID = app.isPackaged ? appIDs[CHANNEL] : "dev.zoveli.code.dev"
