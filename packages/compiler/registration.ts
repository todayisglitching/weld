import type ts from "typescript"
import { registerEntities } from "./entity-registration.ts"
import { uiRegistration } from "./ui-registration.ts"
import { methodRegistration } from "./method-registration.ts"
import { registerServices } from "./service-registration.ts"

export interface RegistrationOutput {
  entry: string[]
  code: string[]
}
export interface EntityRegistration {
  moduleId: string
  kind: "sent" | "swep"
  name: string
  base: string
  type?: string
}
/** Validated compile-time UI decorator metadata for one registered class. */
export interface UiFontSpec {
  property: string
  family: string
  size: number
  weight: number
}
export interface UiHudPaintSpec {
  method: string
  event: "HUDPaint" | "HUDPaintBackground"
  alive: boolean
}
export interface UiClassMeta {
  fonts: UiFontSpec[]
  hudPaint: UiHudPaintSpec[]
  hideHud: string[]
}
export interface PanelRegistration {
  moduleId: string
  name: string
  base: string
  fonts: UiFontSpec[]
}
export interface SurfaceRegistration {
  moduleId: string
  name: string
  fonts: UiFontSpec[]
  pixels: [number, number]
  width: number
  maxDistance: number
  face: "world" | "player"
  ignoreZ: boolean
  translucent: boolean
}
export interface RegistrationOptions {
  realm?: "server" | "client"
  realmOf?: (node: ts.Node) => "server" | "client" | "shared"
  warn?: (node: ts.Node, code: string, message: string) => void
  entities?: Map<ts.ClassDeclaration, EntityRegistration>
  ui?: Map<ts.ClassDeclaration, UiClassMeta>
  panels?: Map<ts.ClassDeclaration, PanelRegistration>
  surfaces?: Map<ts.ClassDeclaration, SurfaceRegistration>
  release?: boolean
  /** Stage and return the module id of an SDK entry such as `drawing`. */
  sdkModule?: (name: string) => string
}
export function registration(
  classes: Map<ts.ClassDeclaration, string>,
  checker: ts.TypeChecker,
  active: (n: ts.Node) => boolean,
  options: RegistrationOptions = {},
) {
  // Templates are registered before services. Services are constructed in dependency
  // order and each instance gets its handlers before onStart and publication.
  const output: RegistrationOutput = { entry: [], code: [] }
  registerEntities(options, output)
  const ui = uiRegistration(options, output)
  const methods = methodRegistration(checker, active, options.realm, output)
  const services = registerServices(classes, checker, options, output, (c, id) => {
    methods.registerMethods(c, id)
    ui.registerHud(c, id)
  })
  ui.finish()
  const gameMethods = methods.finish(services.deferred)
  const { entry, code } = output
  return {
    ...services,
    gameMethods,
    entry: entry.join("\n"),
    init: code.join("\n"),
    registrationBlocks: code,
  }
}
