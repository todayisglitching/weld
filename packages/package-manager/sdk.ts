/** Built-in library contracts. Each package can evolve independently of the
 * CLI version. The legacy bindings name is an alias for core, not a second
 * runtime. Third-party path/Git libraries use ordinary manifests. */
export const sdkVersions = {
  core: "0.1.0",
  network: "0.1.0",
  drawing: "0.1.0",
  ui: "0.1.0",
  store: "0.1.0",
  config: "0.1.0",
  i18n: "0.1.0",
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
