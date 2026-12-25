// GMod globals and engine ABI. SDK types are referenced through import types
// instead of top-level imports: this keeps the file an ambient script, which
// TypeScriptToLua requires to preserve names such as print and to avoid
// renaming them while transforming bundled modules.

declare function __forgeCleanup(this: void, fn: (this: void) => void): void
declare const __forgeId: string
declare const SERVER: boolean
declare const CLIENT: boolean
declare const GM: { Name: string; Author: string; Base: string }
declare const GAMEMODE: typeof GM
declare function DeriveGamemode(this: void, base: string): void
declare function print(this: void, ...values: unknown[]): void
declare function ErrorNoHalt(this: void, text: string): void
declare function IsValid(this: void, obj: import("./index").Entity | undefined): obj is import("./index").Entity
declare function CurTime(this: void): number
declare function SysTime(this: void): number
declare function FrameTime(this: void): number
declare function Vector(this: void, x?: number, y?: number, z?: number): import("./index").Vector
declare function Angle(this: void, pitch?: number, yaw?: number, roll?: number): import("./index").Angle
declare function Color(this: void, r: number, g: number, b: number, a?: number): import("./index").GameColor
declare function Entity(this: void, id: number): import("./index").Entity
/** @client */
declare function LocalPlayer(this: void): import("./index").Player
/** @client */
declare function ScrW(this: void): number
/** @client */
declare function ScrH(this: void): number
/** @client */
declare function Material(this: void, path: string, flags?: string): import("./index").MaterialHandle

declare namespace player {
  function GetAll(this: void): import("./index").Player[]
  function GetHumans(this: void): import("./index").Player[]
}
declare namespace engine {
  function ActiveGamemode(this: void): string
}
declare namespace weapons {
  function GetList(this: void): { ClassName: string; PrintName?: string }[]
}
declare namespace hook {
  function Add<K extends keyof import("./index").HookMap>(this: void, event: K, id: string, fn: import("./index").HookMap[K]): void
  function Remove(this: void, event: string, id: string): void
  function Run<K extends keyof import("./index").HookMap>(this: void, event: K, ...args: Parameters<import("./index").HookMap[K]>): ReturnType<import("./index").HookMap[K]>
}
declare namespace timer {
  function Create(this: void, id: string, delay: number, repetitions: number, callback: (this: void) => void): void
  function Remove(this: void, id: string): void
  function Exists(this: void, id: string): boolean
}
declare namespace concommand {
  function Add(this: void, name: string, fn: import("./index").CommandHandler): void
  function Remove(this: void, name: string): void
}
/** @client */
declare namespace chat {
  function AddText(this: void, ...parts: (import("./index").GameColor | string | import("./index").Player)[]): void
}
/** @client */
declare namespace input {
  function IsKeyDown(this: void, button: number): boolean
  function IsMouseDown(this: void, button: number): boolean
  function LookupBinding(this: void, command: string): string | undefined
}
/** @client */
declare namespace draw {
  function RoundedBox(this: void, radius: number, x: number, y: number, w: number, h: number, color: import("./index").GameColor): void
  function SimpleText(this: void, text: string, font: string, x: number, y: number, color: import("./index").GameColor, ax?: number, ay?: number): void
}
/** @client */
declare namespace surface {
  function CreateFont(this: void, id: string, options: { font: string; size: number; weight: number; antialias?: boolean }): void
  function SetFont(this: void, name: string): void
  function GetTextSize(this: void, text: string): [number, number] & { readonly __tstlMultiReturn: unknown }
  function SetDrawColor(this: void, r: number, g: number, b: number, a?: number): void
  function DrawRect(this: void, x: number, y: number, w: number, h: number): void
  function DrawLine(this: void, x1: number, y1: number, x2: number, y2: number): void
  function SetMaterial(this: void, mat: import("./index").MaterialHandle): void
  function DrawTexturedRect(this: void, x: number, y: number, w: number, h: number): void
}
declare namespace util {
  /** @server */
  function AddNetworkString(this: void, name: string): number
}
declare namespace net {
  function Start(this: void, name: string): boolean
  function WriteUInt(this: void, value: number, bits: number): void
  function ReadUInt(this: void, bits: number): number
  function WriteData(this: void, data: string, count: number): void
  function ReadData(this: void, count: number): string | undefined
  function WriteFloat(this: void, value: number): void
  function ReadFloat(this: void): number
  function WriteBool(this: void, value: boolean): void
  function ReadBool(this: void): boolean
  function WriteVector(this: void, value: import("./index").Vector): void
  function ReadVector(this: void): import("./index").Vector
  function WriteAngle(this: void, value: import("./index").Angle): void
  function ReadAngle(this: void): import("./index").Angle
  function BytesWritten(this: void): number
  function BytesLeft(this: void): [number, number] & { readonly __tstlMultiReturn: unknown }
  function Receive(this: void, name: string, fn: ((this: void, bits: number, sender?: import("./index").Player) => void) | undefined): void
  /** @server */
  function Send(this: void, target: import("./index").Player | import("./index").Player[]): void
  /** @client */
  function SendToServer(this: void): void
}
