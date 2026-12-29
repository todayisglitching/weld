import { readFileSync } from "node:fs"

// npm packaging copies the release manifest alongside the compiled packages.
export const sdkVersion: string = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).version
export const sdkRange = sdkVersion.split(".").slice(0, 2).join(".")
export const sdkVersions = {
  core: sdkVersion,
  network: sdkVersion,
  drawing: sdkVersion,
  ui: sdkVersion,
  store: sdkVersion,
  config: sdkVersion,
  i18n: sdkVersion,
} as const
export type SdkName = keyof typeof sdkVersions
export const sdkNames = Object.keys(sdkVersions) as SdkName[]
export const sdkAliases = [...sdkNames, "bindings"] as const
export function sdkDescriptor(spec: string): { name: SdkName; version: string } | undefined {
  const alias = /^(?:weld-|@weld\/)([a-z0-9]+)$/.exec(spec)?.[1]
  if (!alias) return
  const name = alias === "bindings" ? "core" : alias
  if (!Object.hasOwn(sdkVersions, name)) return
  return { name: name as SdkName, version: sdkVersions[name as SdkName] }
}
