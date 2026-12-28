// TSTL emits Lua 5.1. Skip literals and comments when looking for ambient
// helpers. A string used for diagnostics must never opt into managed startup.
export function runtimeNeeds(lua: string, registered: boolean) {
  if (registered) return { managed: true, needsId: true }
  if (!lua.includes("__weld")) return { managed: false, needsId: false }
  const token =
    /--\[(=*)\[|--[^\n]*|\[(=*)\[|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|[a-zA-Z_]\w*|[.:]|[^\s]/g
  let needsId = false
  let previous = ""
  for (let match; (match = token.exec(lua)); ) {
    const [value, comment, literal] = match
    if (comment !== undefined || literal !== undefined) {
      const end = "]" + (comment ?? literal) + "]"
      const at = lua.indexOf(end, token.lastIndex)
      if (at < 0) break
      token.lastIndex = at + end.length
      continue
    }
    if (value.startsWith("--")) continue
    if (previous !== "." && previous !== ":") {
      if (value === "__weldCleanup") return { managed: true, needsId: true }
      if (value === "__weldId") needsId = true
    }
    previous = value
  }
  return { managed: false, needsId }
}

// Only the generated entry loader bridges a transition to a bare addon.
// Leave native realm modules independent of the ABI and never create a registry.
export function stopPrevious(name: string) {
  return `do
    local abi = rawget(_G, "WELD_ABI_2")
    local stop = abi and abi.stop and abi.stop[${JSON.stringify(name)}]
    if stop then stop() end
end
`
}
