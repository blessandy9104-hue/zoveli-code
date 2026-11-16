// Zoveli Code splash mark. The renderer treats "_" as a shadowed space, "^" as a
// shadowed top block, and "~" as a shadowed top block without the foreground.
export const logo = {
  left: [
    "▀▀▀▀ █▀▀█ █__█ █▀▀▀",
    " ▄█  █__█ █__█ █___",
    "█▄   █__█ ▀██▀ █^^^",
    "▀▀▀▀ ▀▀▀▀  ▀▀  ▀▀▀▀",
  ],
  right: ["█___ ▀▀▀▀", "█___  ██ ", "█___  ██ ", "▀▀▀▀ ▀▀▀▀"],
}

// Compact mark for terminals too narrow for the full wordmark.
export const mark = ["▀▀▀▀", " ▄█ ", "█▄  ", "▀▀▀▀"]

export const go = {
  left: ["    ", "█▀▀▀", "█_^█", "▀▀▀▀"],
  right: ["    ", "█▀▀█", "█__█", "▀▀▀▀"],
}
