// GMod globals and engine ABI. SDK types are referenced through import types
// instead of top-level imports: this keeps the file an ambient script, which
// TypeScriptToLua requires to preserve names such as print and to avoid
// renaming them while transforming bundled modules.

declare function __weldCleanup(this: void, fn: (this: void) => void): void
declare const __weldId: string
declare const SERVER: boolean
declare const CLIENT: boolean
declare const GM: { Name: string; Author: string; Base: string }

declare function tostring<T>(this: void, value: T): string
declare const GAMEMODE: typeof GM
declare function DeriveGamemode(this: void, base: string): void
declare function print<T extends import("./index").LuaValue[]>(this: void, ...values: T): void
declare function ErrorNoHalt(this: void, text: string): void
declare function RunConsoleCommand(this: void, command: string, ...args: string[]): void
declare function IsValid(
  this: void,
  obj: import("./index").Entity | undefined,
): obj is import("./index").Entity
declare function CurTime(this: void): number
declare function SysTime(this: void): number
declare function FrameTime(this: void): number
/** Creates named Get/Set methods on a Lua table or metatable. */
declare function AccessorFunc(
  this: void,
  target: object,
  key: import("./index").LuaKey,
  name: string,
  force?: number,
): void
/** Interpolates between two numbers; the fraction is clamped to [0, 1]. */
declare function Lerp(this: void, fraction: number, from: number, to: number): number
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
declare function ScreenScale(this: void, size: number): number
/** @client */
declare function Material(this: void, path: string, flags?: string): import("./index").MaterialHandle

declare namespace player {
  function GetAll(this: void): import("./index").Player[]
  function GetHumans(this: void): import("./index").Player[]
  function GetByID(this: void, connectionID: number): import("./index").Player
  function GetBySteamID(this: void, steamID: string): import("./index").Player | false
  function GetBySteamID64(this: void, steamID64: string): import("./index").Player | false
  function GetBots(this: void): import("./index").Player[]
  function GetCount(this: void): number
  function Iterator(
    this: void,
  ): [
    (
      this: void,
      list: import("./index").Player[],
      index: number,
    ) => [number, import("./index").Player] | undefined,
    import("./index").Player[],
    number,
  ] & { readonly __tstlMultiReturn: true }
}
declare namespace engine {
  function ActiveGamemode(this: void): string
}
declare namespace weapons {
  function GetList(this: void): { ClassName: string; PrintName?: string }[]
}
declare namespace hook {
  function Add<K extends keyof import("./index").HookMap>(
    this: void,
    event: K,
    id: string,
    fn: import("./index").HookMap[K],
  ): void
  function Remove(this: void, event: string, id: string): void
  function Run<K extends keyof import("./index").HookMap>(
    this: void,
    event: K,
    ...args: Parameters<import("./index").HookMap[K]>
  ): ReturnType<import("./index").HookMap[K]>
}
declare namespace timer {
  function Simple(this: void, delay: number, callback: (this: void) => void): void
  function Create(
    this: void,
    id: string,
    delay: number,
    repetitions: number,
    callback: (this: void) => void,
  ): void
  function Remove(this: void, id: string): void
  function Exists(this: void, id: string): boolean
}
declare namespace concommand {
  function Add(this: void, name: string, fn: import("./index").CommandHandler): void
  function Remove(this: void, name: string): void
}
/** @client */
declare namespace chat {
  function AddText(
    this: void,
    ...parts: (import("./index").GameColor | string | import("./index").Player)[]
  ): void
}
/** @client */
declare namespace input {
  function IsKeyDown(this: void, button: number): boolean
  function IsMouseDown(this: void, button: number): boolean
  function LookupBinding(this: void, command: string): string | undefined
}
/** @client */
declare namespace draw {
  function RoundedBox(
    this: void,
    radius: number,
    x: number,
    y: number,
    w: number,
    h: number,
    color: import("./index").GameColor,
  ): void
  function RoundedBoxEx(
    this: void,
    radius: number,
    x: number,
    y: number,
    w: number,
    h: number,
    color: import("./index").GameColor,
    topLeft?: boolean,
    topRight?: boolean,
    bottomLeft?: boolean,
    bottomRight?: boolean,
  ): void
  function SimpleText(
    this: void,
    text: string,
    font: string,
    x: number,
    y: number,
    color: import("./index").GameColor,
    ax?: number,
    ay?: number,
  ): void
  /** Returns width and height as two Lua values. Positions and outline width are required. */
  function SimpleTextOutlined(
    this: void,
    text: string,
    font: string | undefined,
    x: number,
    y: number,
    color: import("./index").GameColor | undefined,
    xAlign: number | undefined,
    yAlign: number | undefined,
    outlineWidth: number,
    outlineColor?: import("./index").GameColor,
  ): [number, number] & { readonly __tstlMultiReturn: true }
}
/** @client */
declare namespace surface {
  function CreateFont(
    this: void,
    id: string,
    options: { font: string; size: number; weight: number; antialias?: boolean },
  ): void
  function SetFont(this: void, name: string): void
  function GetTextSize(this: void, text: string): [number, number] & { readonly __tstlMultiReturn: true }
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
  /** The table and its values must be supported by GLua's network serializer. */
  function WriteTable(
    this: void,
    table: import("./index").LuaTable | readonly import("./index").LuaValue[],
    sequential?: boolean,
  ): void
  function WriteEntity(this: void, entity: import("./index").Entity): void
  /** A non-nil result can still be NULL; validate it before using the entity. */
  function ReadEntity(this: void): import("./index").Entity | undefined
  function WriteVector(this: void, value: import("./index").Vector): void
  function ReadVector(this: void): import("./index").Vector
  function WriteAngle(this: void, value: import("./index").Angle): void
  function ReadAngle(this: void): import("./index").Angle
  function BytesWritten(this: void): [number, number] & { readonly __tstlMultiReturn: true }
  function BytesLeft(this: void): [number, number] & { readonly __tstlMultiReturn: true }
  function Receive(
    this: void,
    name: string,
    fn: ((this: void, bits: number, sender?: import("./index").Player) => void) | undefined,
  ): void
  /** @server */
  function Send(this: void, target: import("./index").Player | import("./index").Player[]): void
  /** @client */
  function SendToServer(this: void): void
}

// ConVar global API. Flags are verified against the local GMod server (0.5).
declare const FCVAR_NONE: number
declare const FCVAR_UNREGISTERED: number
declare const FCVAR_GAMEDLL: number
declare const FCVAR_CLIENTDLL: number
declare const FCVAR_PROTECTED: number
declare const FCVAR_SPONLY: number
declare const FCVAR_ARCHIVE: number
declare const FCVAR_NOTIFY: number
declare const FCVAR_USERINFO: number
declare const FCVAR_PRINTABLEONLY: number
declare const FCVAR_UNLOGGED: number
declare const FCVAR_NEVER_AS_STRING: number
declare const FCVAR_REPLICATED: number
declare const FCVAR_CHEAT: number
declare const FCVAR_DEMO: number
declare const FCVAR_DONTRECORD: number
declare const FCVAR_NOT_CONNECTED: number
declare const FCVAR_ARCHIVE_XBOX: number
declare const FCVAR_SERVER_CAN_EXECUTE: number
declare const FCVAR_SERVER_CANNOT_QUERY: number
declare const FCVAR_CLIENTCMD_CAN_EXECUTE: number
declare function GetConVar(this: void, name: string): import("./index").ConVar | undefined
declare function GetConVarNumber(this: void, name: string, defaultValue?: number): number
declare function GetConVarString(this: void, name: string, defaultValue?: string): string
declare function ConVarExists(this: void, name: string): boolean
declare namespace cvars {
  function AddChangeCallback(
    this: void,
    name: string,
    callback: (this: void, name: string, oldValue: string, newValue: string) => void,
    identifier?: string,
  ): void
}
/** @server */
declare function CreateConVar(
  this: void,
  name: string,
  defaultValue: string,
  flags?: number,
  helpText?: string,
  min?: number,
  max?: number,
): import("./index").ConVar
/** @client */
declare function CreateClientConVar(
  this: void,
  name: string,
  defaultValue: string,
  shouldSave?: boolean,
  userInfo?: boolean,
): import("./index").ConVar

declare namespace file {
  function Read(this: void, path: string, gamePath?: import("./index").FileSearchPath): string | undefined
  function Write(this: void, path: string, content: string): boolean
  function Append(this: void, path: string, content: string): boolean
  function Delete(this: void, path: string, gamePath?: import("./index").FileSearchPath): boolean
  function Exists(this: void, path: string, gamePath?: import("./index").FileSearchPath): boolean
  function Find(
    this: void,
    path: string,
    gamePath?: import("./index").FileSearchPath,
    sorting?: import("./index").FileSort,
  ): [string[], string[]] & { readonly __tstlMultiReturn: true }
  function CreateDir(this: void, path: string): void
  function Size(this: void, path: string, gamePath?: import("./index").FileSearchPath): number
  function Time(this: void, path: string, gamePath?: import("./index").FileSearchPath): number
  function IsDir(this: void, path: string, gamePath?: import("./index").FileSearchPath): boolean
  function Rename(this: void, oldName: string, newName: string): boolean
}

declare namespace util {
  function TraceLine(this: void, input: import("./index").TraceInput): import("./index").TraceResult
  function TraceHull(this: void, input: import("./index").HullTraceInput): import("./index").TraceResult
  function TraceEntity(
    this: void,
    input: import("./index").TraceInput,
    entity: import("./index").Entity,
  ): import("./index").TraceResult
  function TraceEntityHull(
    this: void,
    input: import("./index").HullTraceInput,
    entity: import("./index").Entity,
  ): import("./index").TraceResult
  function JSONToTable<T = import("./index").LuaTable>(this: void, json: string): T | undefined
  function TableToJSON<T>(this: void, value: T, prettyPrint?: boolean): string
  function Effect(
    this: void,
    effectName: string,
    effectData: import("./index").LuaTable,
    allowOverride?: boolean,
    ignorePredictionOrRecipientFilter?: boolean | import("./index").CRecipientFilter,
  ): void
  /** @server */
  function IsInWorld(this: void, position: import("./index").Vector): boolean
  function SteamIDFrom64(this: void, id: string): string
  function SteamIDTo64(this: void, id: string): string
  function Base64Encode(this: void, str: string, inline?: boolean): string
  function Base64Decode(this: void, str: string): string
  function CRC(this: void, stringToChecksum: string): string
  function SHA256(this: void, stringToHash: string): string
  function PointContents(this: void, position: import("./index").Vector): number
}

declare namespace sound {
  function Play(
    this: void,
    soundName: string,
    position?: import("./index").Vector,
    level?: number,
    pitch?: number,
    volume?: number,
  ): void
  function Add(this: void, info: import("./index").SoundInfo): void
  /** @client */
  function PlayFile(
    this: void,
    path: string,
    flags?: string,
    callback?: (
      this: void,
      channel: import("./index").SoundChannel | undefined,
      errorCode: number | undefined,
      errorName?: string,
    ) => void,
  ): void
}

declare namespace timer {
  function Adjust(
    this: void,
    id: string,
    delay: number,
    repetitions?: number,
    callback?: (this: void) => void,
  ): boolean
  function RepsLeft(this: void, id: string): number
}

/** @client */
declare const NODOCK: number
/** @client */
declare const FILL: number
/** @client */
declare const LEFT: number
/** @client */
declare const RIGHT: number
/** @client */
declare const TOP: number
/** @client */
declare const BOTTOM: number

/** @client */
declare namespace vgui {
  function Create(this: void, className: "DFrame", parent?: import("./index").Panel): import("./index").DFrame
  function Create(this: void, className: "DPanel", parent?: import("./index").Panel): import("./index").DPanel
  function Create(
    this: void,
    className: "DButton",
    parent?: import("./index").Panel,
  ): import("./index").DButton
  function Create(this: void, className: "DLabel", parent?: import("./index").Panel): import("./index").DLabel
  function Create<T extends import("./index").Panel = import("./index").Panel>(
    this: void,
    className: string,
    parent?: import("./index").Panel,
  ): T | undefined
  function Register<P extends import("./index").Panel>(
    this: void,
    name: string,
    panel: import("./index").PanelDefinition<P>,
    base?: string,
  ): import("./index").PanelDefinition<P>
  function GetWorldPanel(this: void): import("./index").Panel
}

declare function ispanel<T>(this: void, value: T): value is T & import("./index").Panel
declare function isvector<T>(this: void, value: T): value is T & import("./index").Vector
declare function isangle<T>(this: void, value: T): value is T & import("./index").Angle

declare const TEAM_CONNECTING: number
declare const TEAM_UNASSIGNED: number
declare const TEAM_SPECTATOR: number

declare namespace team {
  function SetUp(
    this: void,
    teamIndex: number,
    teamName: string,
    teamColor: import("./index").GameColor,
    isJoinable?: boolean,
  ): void
  function GetName(this: void, teamIndex: number): string
  function GetColor(this: void, teamIndex: number): import("./index").GameColor
  function GetScore(this: void, teamIndex: number): number
  function AddScore(this: void, index: number, increment: number): void
  function SetScore(this: void, index: number, score: number): void
  function GetPlayers(this: void, teamIndex: number): import("./index").Player[]
  function NumPlayers(this: void, teamIndex: number): number
  function SetSpawnPoint(this: void, index: number, classes: string | string[]): void
  function GetAllTeams(this: void): {
    [teamIndex: number]: {
      Color: import("./index").GameColor
      Joinable: boolean
      Name: string
      Score: number
    }
  }
  function Joinable(this: void, index: number): boolean
  function TotalDeaths(this: void, index: number): number
  function TotalFrags(this: void, entityOrNumber: import("./index").Entity | number): number
  function BestAutoJoinTeam(this: void): number
  function Valid(this: void, index: number): boolean
  function GetClass(this: void, index: number): string[]
  function SetClass(this: void, index: number, classes: string | string[]): void
  function SetColor(this: void, teamIndex: number, color: import("./index").GameColor): void
  function GetSpawnPoint(this: void, index: number): string[]
  function GetSpawnPoints(this: void, index: number): import("./index").Entity[]
}

declare namespace game {
  function GetMap(this: void): string
  function GetWorld(this: void): import("./index").Entity
  function MaxPlayers(this: void): number
  function SinglePlayer(this: void): boolean
  /** @server */
  function ConsoleCommand(this: void, stringCommand: string): void
  function CleanUpMap(
    this: void,
    dontSendToClients?: boolean,
    extraFilters?: import("./index").LuaTable,
    callback?: (this: void) => void,
  ): void
  function GetTimeScale(this: void): number
  /** @server */
  function SetTimeScale(this: void, timeScale: number): void
  function GetIPAddress(this: void): string
  function IsDedicated(this: void): boolean
  /** @server */
  function GetMapNext(this: void): string | undefined
  /** @server */
  function GetMapVersion(this: void): [number, number] & { readonly __tstlMultiReturn: true }
  /** @server */
  function LoadNextMap(this: void): void
  function GetSkillLevel(this: void): number
  /** @server */
  function SetSkillLevel(this: void, level: number): void
  /** @server */
  function GetGlobalState(this: void, name: string): number
  /** @server */
  function SetGlobalState(this: void, name: string, state: number): void
  /** @server */
  function GetGlobalCounter(this: void, name: string): number
  /** @server */
  function SetGlobalCounter(this: void, name: string, count: number): void
  /** @server */
  function StartSpot(this: void): string
  /** @server */
  function MapLoadType(this: void): string
  /** @server */
  function GetMapChangeCount(this: void): number
  function RemoveRagdolls(this: void): void
  function AddDecal(this: void, decalName: string, materialName: string): void
  function AddParticles(this: void, particleFileName: string): void
  function GetWindSpeed(this: void, pos?: import("./index").Vector): import("./index").Vector
  /** @server */
  function KickID(this: void, id: string, reason?: string): void
  function Get3DSkyboxInfo(this: void): import("./index").LuaTable | undefined
}

declare namespace ents {
  /** @server */
  function Create(this: void, className: string): import("./index").Entity
  function FindByClass(this: void, className: string): import("./index").Entity[]
  function FindByName(this: void, name: string): import("./index").Entity[]
  function FindInSphere(
    this: void,
    origin: import("./index").Vector,
    radius: number,
  ): import("./index").Entity[]
  function FindInBox(
    this: void,
    boxMins: import("./index").Vector,
    boxMaxs: import("./index").Vector,
  ): import("./index").Entity[]
  function FindInCone(
    this: void,
    origin: import("./index").Vector,
    normal: import("./index").Vector,
    range: number,
    angleCos: number,
  ): import("./index").Entity[]
  function GetAll(this: void): import("./index").Entity[]
  function GetByIndex(this: void, entIdx: number): import("./index").Entity
  function GetCount(this: void, includeKillMe?: boolean): number
  function Iterator(
    this: void,
  ): [
    (
      this: void,
      list: import("./index").Entity[],
      index: number,
    ) => [number, import("./index").Entity] | undefined,
    import("./index").Entity[],
    number,
  ] & { readonly __tstlMultiReturn: true }
}

declare namespace utf8 {
  /** Returns a count, or false and the first invalid byte position. */
  function len(
    this: void,
    text: string,
    startPos?: number,
    endPos?: number,
  ): ([number, undefined?] | [false, number]) & { readonly __tstlMultiReturn: true }
}

declare namespace string {
  interface FormattedTimeTable {
    h: number
    m: number
    s: number
    ms: number
  }

  function byte(
    this: void,
    str: string,
    startPos?: number,
    endPos?: number,
  ): [number, ...number[]] & { readonly __tstlMultiReturn: true }
  function CardinalToOrdinal(this: void, input: number): string
  function char(this: void, ...bytes: number[]): string
  function Comma(this: void, value: number, separator?: string): string
  function EndsWith(this: void, str: string, end: string): boolean
  function Explode(this: void, separator: string, str: string, withPattern?: boolean): string[]
  function find(
    this: void,
    haystack: string,
    needle: string,
    startPos?: number,
    noPatterns?: boolean,
  ): ([number, number, ...string[]] & { readonly __tstlMultiReturn: true }) | undefined
  function format<T extends import("./index").LuaValue[]>(this: void, format: string, ...values: T): string
  function FormattedTime(this: void, seconds: number, format?: string): string | FormattedTimeTable
  function FromColor(this: void, color: import("./index").GameColor): string
  function GetExtensionFromFilename(this: void, path: string): string
  function GetFileFromFilename(this: void, path: string): string
  function GetPathFromFilename(this: void, path: string): string
  function gsub(
    this: void,
    str: string,
    pattern: string,
    replacement: string,
    maxReplaces?: number,
  ): [string, number] & { readonly __tstlMultiReturn: true }
  function Interpolate(this: void, str: string, lookuptable: import("./index").LuaTable): string
  function JavascriptSafe(this: void, str: string): string
  function Left(this: void, str: string, num: number): string
  function len(this: void, str: string): number
  function lower(this: void, str: string): string
  function match(
    this: void,
    str: string,
    pattern: string,
    startPosition?: number,
  ): ([string, ...string[]] & { readonly __tstlMultiReturn: true }) | undefined
  function NiceName(this: void, text: string): string
  function NiceSize(this: void, bytes: number): string
  function NiceTime(this: void, num: number): string
  function PatternSafe(this: void, str: string): string
  function rep(this: void, str: string, repetitions: number, separator?: string): string
  function Replace(this: void, str: string, find: string, replace: string): string
  function reverse(this: void, str: string): string
  function Right(this: void, str: string, num: number): string
  function SetChar(this: void, inputString: string, index: number, replacementChar: string): string
  function Split(this: void, input: string, separator: string): string[]
  function StartsWith(this: void, inputStr: string, start: string): boolean
  function StripExtension(this: void, path: string): string
  function sub(this: void, str: string, startPos: number, endPos?: number): string
  function ToColor(this: void, colorString: string): import("./index").GameColor
  function ToMinutesSeconds(this: void, time: number): string
  function ToMinutesSecondsMilliseconds(this: void, time: number): string
  function ToTable(this: void, str: string): string[]
  function Trim(this: void, inputString: string, char?: string): string
  function TrimLeft(this: void, str: string, char?: string): string
  function TrimRight(this: void, str: string, char?: string): string
  function upper(this: void, str: string): string
}

declare namespace table {
  type Key<T> = T extends readonly (infer _Element)[] ? number : Extract<keyof T, string | number>
  type Item<T> = T extends readonly (infer V)[] ? V : T[keyof T]
  function Add<T extends object>(this: void, target: T, source: object): T
  function ClearKeys<T extends object>(this: void, tbl: T, saveKeys?: boolean): Item<T>[]
  function CollapseKeyValue(this: void, input: object): import("./index").LuaTable
  function concat(
    this: void,
    tbl: (string | number)[],
    concatenator?: string,
    startPos?: number,
    endPos?: number,
  ): string
  function Copy<T extends object>(this: void, originalTable: T, lookupTable?: import("./index").LuaTable): T
  function CopyFromTo(this: void, source: object, target: object): void
  function Count(this: void, tbl: object): number
  function DeSanitise(this: void, tbl: object): import("./index").LuaTable
  function Empty(this: void, tbl: object): void
  function Flip(this: void, input: object): import("./index").LuaTable
  function ForceInsert<T>(this: void, tab: T[] | undefined, value: T): T[]
  function GetKeys<T extends object>(this: void, tab: T): Key<T>[]
  function GetWinningKey<T extends object>(this: void, inputTable: T): Key<T> | undefined
  function HasValue(this: void, tbl: object, value: import("./index").LuaValue): boolean
  function Inherit<T extends object>(this: void, target: T, base: object): T
  function insert<T>(this: void, tbl: T[], value: T): void
  function insert<T>(this: void, tbl: T[], position: number, value: T): void
  function IsEmpty(this: void, tab: object): boolean
  function IsSequential(this: void, tab: object): boolean
  function KeyFromValue<T extends object>(this: void, tab: T, value: Item<T>): Key<T> | undefined
  function KeysFromValue<T extends object>(this: void, tab: T, value: Item<T>): Key<T>[]
  function LowerKeyNames(this: void, tbl: object): import("./index").LuaTable
  function maxn(this: void, tbl: object): number
  function MemberValuesFromKey<T extends object, K extends keyof Item<T> & string>(
    this: void,
    inputTable: T,
    keyName: K,
  ): Item<T>[K][]
  function Merge<T extends object>(this: void, destination: T, source: object, forceOverride?: boolean): T
  function move<T>(this: void, sourceTbl: T[], from: number, to: number, dest: number, destTbl?: T[]): T[]
  function Pack<T extends import("./index").LuaValue[]>(
    this: void,
    ...values: T
  ): [T, number] & { readonly __tstlMultiReturn: true }
  function Random<T>(this: void, haystack: T[]): [T, number] & { readonly __tstlMultiReturn: true }
  function Random<T>(
    this: void,
    haystack: Record<string, T>,
  ): [T, string] & { readonly __tstlMultiReturn: true }
  function remove<T>(this: void, tbl: T[], index?: number): T | undefined
  function RemoveByValue<T extends object>(this: void, tbl: T, value: Item<T>): Key<T> | false
  function Reverse<T>(this: void, tbl: T[]): T[]
  function Sanitise(this: void, tab: object): import("./index").LuaTable
  function Shuffle(this: void, target: import("./index").LuaValue[]): void
  function sort<T>(this: void, tbl: T[], sorter?: (this: void, a: T, b: T) => boolean): void
  function SortByKey<T extends object>(this: void, tab: T, descending?: boolean): Key<T>[]
  function SortByMember(this: void, tab: object[], memberKey: string, ascending?: boolean): void
  function SortDesc(this: void, tbl: import("./index").LuaValue[]): void
  function ToString(this: void, tbl: object, displayName?: string, niceFormatting?: boolean): string
}

declare namespace math {
  const huge: number
  const pi: number
  const tau: number

  function abs(this: void, x: number): number
  function acos(this: void, x: number): number
  function AngleDifference(this: void, a: number, b: number): number
  function Approach(this: void, current: number, target: number, change: number): number
  function ApproachAngle(this: void, currentAngle: number, targetAngle: number, rate: number): number
  function asin(this: void, x: number): number
  function atan(this: void, x: number): number
  function atan2(this: void, y: number, x: number): number
  function BinToInt(this: void, bin: string): number
  function BSplinePoint(
    this: void,
    fraction: number,
    points: import("./index").Vector[],
    fractionMax: number,
  ): import("./index").Vector
  function calcBSplineN(this: void, i: number, k: number, t: number, tinc: number): number
  function ceil(this: void, x: number): number
  function CHSpline(
    this: void,
    frac: number,
    point0: import("./index").Vector,
    tan0: import("./index").Vector,
    point1: import("./index").Vector,
    tan1: import("./index").Vector,
  ): import("./index").Vector
  function Clamp(this: void, input: number, min: number, max: number): number
  function cos(this: void, x: number): number
  function cosh(this: void, x: number): number
  function CubicBezier(
    this: void,
    frac: number,
    p0: import("./index").Vector,
    p1: import("./index").Vector,
    p2: import("./index").Vector,
    p3: import("./index").Vector,
  ): import("./index").Vector
  function deg(this: void, radians: number): number
  function Distance(this: void, x1: number, y1: number, x2: number, y2: number): number
  function DistanceSqr(this: void, x1: number, y1: number, x2: number, y2: number): number
  function EaseInOut(this: void, progress: number, easeIn?: number, easeOut?: number): number
  function exp(this: void, exponent: number): number
  function Factorial(this: void, value: number): number
  function floor(this: void, x: number): number
  function fmod(this: void, base: number, modulator: number): number
  function frexp(this: void, x: number): [number, number] & { readonly __tstlMultiReturn: true }
  function IntToBin(this: void, int: number): string
  function IsNearlyEqual(this: void, a: number, b: number, tolerance?: number): boolean
  function ldexp(this: void, normalizedFraction: number, exponent: number): number
  function log(this: void, x: number, base?: number): number
  function log10(this: void, x: number): number
  function max(this: void, ...values: number[]): number
  function min(this: void, ...values: number[]): number
  function modf(this: void, base: number): [number, number] & { readonly __tstlMultiReturn: true }
  function NormalizeAngle(this: void, angle: number): number
  function pow(this: void, x: number, y: number): number
  function QuadraticBezier(
    this: void,
    frac: number,
    p0: import("./index").Vector,
    p1: import("./index").Vector,
    p2: import("./index").Vector,
  ): import("./index").Vector
  function rad(this: void, degrees: number): number
  function Rand(this: void, min: number, max: number): number
  function random(this: void): number
  function random(this: void, m: number): number
  function random(this: void, m: number, n: number): number
  function randomseed(this: void, seed: number): void
  function Remap(
    this: void,
    value: number,
    inMin: number,
    inMax: number,
    outMin: number,
    outMax: number,
  ): number
  function Round(this: void, value: number, decimals?: number): number
  function Sign(this: void, value: number): number
  function sin(this: void, x: number): number
  function sinh(this: void, x: number): number
  function SnapTo(this: void, input: number, snapTo: number): number
  function sqrt(this: void, value: number): number
  function tan(this: void, x: number): number
  function tanh(this: void, x: number): number
  function TimeFraction(this: void, start: number, end: number, current: number): number
  function Truncate(this: void, num: number, digits?: number): number
}

declare namespace os {
  interface DateTable {
    year: number
    month: number
    day: number
    hour: number
    min: number
    sec: number
    wday: number
    yday: number
    isdst: boolean
  }

  function clock(this: void): number
  function date(this: void, format: "*t" | "!*t", time?: number): DateTable
  function date(this: void, format: string, time?: number): string
  function difftime(this: void, timeA: number, timeB: number): number
  function time(this: void, dateData?: import("./index").LuaTable): number
}

declare namespace http {
  function Fetch(
    this: void,
    url: string,
    onSuccess?: (
      this: void,
      body: string,
      size: number,
      headers: import("./index").LuaTable,
      code: number,
    ) => void,
    onFailure?: (this: void, error: string) => void,
    headers?: Record<string, string>,
  ): void
  function Post(
    this: void,
    url: string,
    parameters: Record<string, string>,
    onSuccess?: (
      this: void,
      body: string,
      size: number,
      headers: import("./index").LuaTable,
      code: number,
    ) => void,
    onFailure?: (this: void, error: string) => void,
    headers?: Record<string, string>,
  ): void
}

declare function HTTP(
  this: void,
  parameters: {
    url: string
    method?: string
    parameters?: Record<string, string>
    headers?: Record<string, string>
    body?: string
    type?: string
    timeout?: number
    success?: (this: void, code: number, body: string, headers: import("./index").LuaTable) => void
    failed?: (this: void, reason: string) => void
  },
): boolean

declare namespace sql {
  function Query(this: void, query: string): import("./index").LuaTable[] | false | undefined
  function QueryRow(this: void, query: string, row?: number): import("./index").LuaTable
  function QueryValue(this: void, query: string): string
  function SQLStr(this: void, str: string, bNoQuotes?: boolean): string
  function LastError(this: void): string
  function Begin(this: void): void
  function Commit(this: void): void
  function QueryTyped(
    this: void,
    query: string,
    ...queryParams: (string | number | boolean)[]
  ): import("./index").LuaTable[] | false
  function IndexExists(this: void, indexName: string): boolean
  function TableExists(this: void, tableName: string): boolean
}

declare namespace cookie {
  function Set(this: void, key: string, value: string): void
  function GetString(this: void, name: string): string | undefined
  function GetString<T>(this: void, name: string, defaultValue: T): string | T
  function GetNumber(this: void, name: string): number | undefined
  function GetNumber<T>(this: void, name: string, defaultValue: T): number | T
  function Delete(this: void, key: string): void
}

// Additional library declarations. Keep overloads in their original blocks
// because TypeScript gives later overload groups precedence.

declare namespace game {
  function AddAmmoType(this: void, ammoData: import("./index").LuaTable): void
  function GetAmmoDamageType(this: void, id: number): number
  function GetAmmoData(this: void, id: number): import("./index").LuaTable
  function GetAmmoForce(this: void, id: number): number
  function GetAmmoID(this: void, name: string): number
  function GetAmmoMax(this: void, id: number): number
  function GetAmmoName(this: void, id: number): string
  function GetAmmoNPCDamage(this: void, id: number): number
  function GetAmmoPlayerDamage(this: void, id: number): number
  function GetAmmoTypes(this: void): { [ammoID: number]: string }
  function MountGMA(
    this: void,
    path: string,
  ): [boolean, import("./index").LuaTable | undefined] & { readonly __tstlMultiReturn: true }
}

declare namespace ents {
  /** @client */
  function CreateClientProp(this: void, model?: string): import("./index").Entity
  /** @client */
  function CreateClientRope(
    this: void,
    ent1: import("./index").Entity,
    ent1attach: number | import("./index").Vector,
    ent2: import("./index").Entity,
    ent2attach: number | import("./index").Vector,
    extra?: import("./index").LuaTable,
  ): import("./index").Entity
  /** @client */
  function CreateClientside(this: void, className: string): import("./index").Entity
  function FindAlongRay(
    this: void,
    start: import("./index").Vector,
    end: import("./index").Vector,
    mins?: import("./index").Vector,
    maxs?: import("./index").Vector,
  ): import("./index").Entity[]
  function FindByClassAndParent(
    this: void,
    className: string,
    parent: import("./index").Entity,
  ): import("./index").Entity[]
  function FindByModel(this: void, model: string): import("./index").Entity[]
  /** @server */
  function FindInPVS(
    this: void,
    viewPoint: import("./index").Entity | import("./index").Vector,
  ): import("./index").Entity[]
  /** @server */
  function FireTargets(
    this: void,
    target: string,
    activator: import("./index").Entity,
    caller: import("./index").Entity,
    usetype: number,
    value: number,
  ): void
  /** @server */
  function GetEdictCount(this: void): number
  function GetMapCreatedEntity(this: void, id: number): import("./index").Entity | undefined
}

declare namespace player {
  /** @server */
  function CreateNextBot(this: void, botName: string): import("./index").Player
  function GetByAccountID(this: void, accountID: number): import("./index").Player | false
  /** @server */
  function GetCountConnecting(this: void): number
}

declare namespace string {
  function dump(this: void, func: (this: void, ...args: any[]) => any, stripDebugInfo?: boolean): string
  function gmatch(this: void, data: string, pattern: string): (this: void, ...args: any[]) => any
}

declare namespace math {
  namespace ease {
    function InBack(this: void, fraction: number): number
    function InBounce(this: void, fraction: number): number
    function InCirc(this: void, fraction: number): number
    function InCubic(this: void, fraction: number): number
    function InElastic(this: void, fraction: number): number
    function InExpo(this: void, fraction: number): number
    function InOutBack(this: void, fraction: number): number
    function InOutBounce(this: void, fraction: number): number
    function InOutCirc(this: void, fraction: number): number
    function InOutCubic(this: void, fraction: number): number
    function InOutElastic(this: void, fraction: number): number
    function InOutExpo(this: void, fraction: number): number
    function InOutQuad(this: void, fraction: number): number
    function InOutQuart(this: void, fraction: number): number
    function InOutQuint(this: void, fraction: number): number
    function InOutSine(this: void, fraction: number): number
    function InQuad(this: void, fraction: number): number
    function InQuart(this: void, fraction: number): number
    function InQuint(this: void, fraction: number): number
    function InSine(this: void, fraction: number): number
    function OutBack(this: void, fraction: number): number
    function OutBounce(this: void, fraction: number): number
    function OutCirc(this: void, fraction: number): number
    function OutCubic(this: void, fraction: number): number
    function OutElastic(this: void, fraction: number): number
    function OutExpo(this: void, fraction: number): number
    function OutQuad(this: void, fraction: number): number
    function OutQuart(this: void, fraction: number): number
    function OutQuint(this: void, fraction: number): number
    function OutSine(this: void, fraction: number): number
  }
}

declare namespace util {
  function AimVector(
    this: void,
    viewAngles: import("./index").Angle,
    viewFOV: number,
    x: number,
    y: number,
    scrWidth: number,
    scrHeight: number,
  ): import("./index").Vector
  /** @server */
  function BlastDamage(
    this: void,
    inflictor: import("./index").Entity,
    attacker: import("./index").Entity,
    damageOrigin: import("./index").Vector,
    damageRadius: number,
    damage: number,
    damageType?: number,
  ): void
  /** @server */
  function BlastDamageInfo(
    this: void,
    dmg: import("./index").CTakeDamageInfo,
    damageOrigin: import("./index").Vector,
    damageRadius: number,
  ): void
  function Compress(this: void, str: string): string
  function DateStamp(this: void): string
  function Decal(
    this: void,
    name: string,
    start: import("./index").Vector,
    end: import("./index").Vector,
    filter?: import("./index").Entity,
  ): void
  /** @client */
  function DecalEx(
    this: void,
    material: import("./index").MaterialHandle,
    ent: import("./index").Entity,
    position: import("./index").Vector,
    normal: import("./index").Vector,
    color: import("./index").GameColor,
    w: number,
    h: number,
  ): void
  function DecalMaterial(this: void, decalName: string): string
  function Decompress(this: void, compressedString: string, maxSize?: number): string | undefined
  function DistanceToLine(
    this: void,
    lineStart: import("./index").Vector,
    lineEnd: import("./index").Vector,
    pointPos: import("./index").Vector,
  ): [number, import("./index").Vector, number] & { readonly __tstlMultiReturn: true }
  /** @client */
  function FilterText(this: void, str: string, context?: number, player?: import("./index").Player): string
  function GetActivityIDByName(this: void, activityName: string): number
  function GetActivityNameByID(this: void, id: number): string
  function GetAnimEventIDByName(this: void, name: string): number
  function GetAnimEventNameByID(this: void, id: number): string
  function GetModelInfo(this: void, mdl: string): import("./index").LuaTable
  function GetModelMeshes(
    this: void,
    model: string,
    lod?: number,
    bodygroupMask?: string | number,
    skin?: number,
  ): [import("./index").LuaTable[], import("./index").LuaTable[]] & { readonly __tstlMultiReturn: true }
  function GetPData(this: void, steamID: string, name: string): string | undefined
  function GetPData<T>(this: void, steamID: string, name: string, defaultValue: T): string | T
  /** @client */
  function GetPixelVisibleHandle(this: void): import("./index").PixelVisHandle
  function GetPlayerTrace(
    this: void,
    ply: import("./index").Player,
    dir?: import("./index").Vector,
  ): import("./index").TraceInput
  /** @client */
  function GetSunInfo(this: void): import("./index").LuaTable | undefined
  function GetSurfaceData(this: void, id: number): import("./index").LuaTable | undefined
  function GetSurfaceIndex(this: void, surfaceName: string): number
  function GetSurfacePropName(this: void, id: number): string
  /** Entries loaded from settings/users.txt, indexed by SteamID. A player can be absent.
   * @server
   */
  function GetUserGroups(this: void): Record<string, { name: string; group: string } | undefined>
  function IntersectRayWithOBB(
    this: void,
    rayStart: import("./index").Vector,
    rayDelta: import("./index").Vector,
    boxOrigin: import("./index").Vector,
    boxAngles: import("./index").Angle,
    boxMins: import("./index").Vector,
    boxMaxs: import("./index").Vector,
  ): [import("./index").Vector | undefined, import("./index").Vector | undefined, number | undefined] & {
    readonly __tstlMultiReturn: true
  }
  function IntersectRayWithPlane(
    this: void,
    rayOrigin: import("./index").Vector,
    rayDirection: import("./index").Vector,
    planePosition: import("./index").Vector,
    planeNormal: import("./index").Vector,
  ): [import("./index").Vector | undefined, number | undefined] & { readonly __tstlMultiReturn: true }
  function IntersectRayWithSphere(
    this: void,
    rayOrigin: import("./index").Vector,
    rayDelta: import("./index").Vector,
    spherePosition: import("./index").Vector,
    sphereRadius: number,
  ): [number | undefined, number | undefined] & { readonly __tstlMultiReturn: true }
  function IntersectRayWithTriangle(
    this: void,
    rayOrigin: import("./index").Vector,
    rayEnd: import("./index").Vector,
    triA: import("./index").Vector,
    triB: import("./index").Vector,
    triC: import("./index").Vector,
    oneSided?: boolean,
  ): [import("./index").Vector | undefined, number | undefined] & { readonly __tstlMultiReturn: true }
  function IsBinaryModuleInstalled(this: void, name: string): boolean
  function IsBoxIntersectingBox(
    this: void,
    boxMin: import("./index").Vector,
    boxMax: import("./index").Vector,
    box2Min: import("./index").Vector,
    box2Max: import("./index").Vector,
  ): boolean
  function IsBoxIntersectingSphere(
    this: void,
    boxMin: import("./index").Vector,
    boxMax: import("./index").Vector,
    sphere2Position: import("./index").Vector,
    sphere2Radius: number,
  ): boolean
  function IsModelLoaded(this: void, modelName: string): boolean
  function IsOBBIntersectingOBB(
    this: void,
    box1Origin: import("./index").Vector,
    box1Angles: import("./index").Angle,
    box1Mins: import("./index").Vector,
    box1Maxs: import("./index").Vector,
    box2Origin: import("./index").Vector,
    box2Angles: import("./index").Angle,
    box2Mins: import("./index").Vector,
    box2Maxs: import("./index").Vector,
    tolerance: number,
  ): boolean
  function IsPointInCone(
    this: void,
    point: import("./index").Vector,
    coneOrigin: import("./index").Vector,
    coneAxis: import("./index").Vector,
    coneSine: number,
    coneLength: number,
  ): boolean
  function IsRayIntersectingRay(
    this: void,
    ray1Start: import("./index").Vector,
    ray1End: import("./index").Vector,
    ray2Start: import("./index").Vector,
    ray2End: import("./index").Vector,
  ): [boolean, number | undefined, number | undefined] & { readonly __tstlMultiReturn: true }
  /** @client */
  function IsSkyboxVisibleFromPoint(this: void, position: import("./index").Vector): boolean
  function IsSphereIntersectingCone(
    this: void,
    sphereCenter: import("./index").Vector,
    sphereRadius: number,
    coneOrigin: import("./index").Vector,
    coneAxis: import("./index").Vector,
    coneSine: number,
    coneCosine: number,
  ): boolean
  function IsSphereIntersectingSphere(
    this: void,
    sphere1Position: import("./index").Vector,
    sphere1Radius: number,
    sphere2Position: import("./index").Vector,
    sphere2Radius: number,
  ): boolean
  function IsValidModel(this: void, modelName: string): boolean
  function IsValidPhysicsObject(this: void, ent: import("./index").Entity, physobj: number): boolean
  function IsValidProp(this: void, modelName: string): boolean
  function IsValidRagdoll(this: void, ragdollName: string): boolean
  function KeyValuesToTable(
    this: void,
    keyValues: string,
    usesEscapeSequences?: boolean,
    preserveKeyCase?: boolean,
  ): import("./index").LuaTable
  function KeyValuesToTablePreserveOrder(
    this: void,
    keyValues: string,
    usesEscapeSequences?: boolean,
    preserveKeyCase?: boolean,
  ): import("./index").LuaTable
  function LocalToWorld(
    this: void,
    ent: import("./index").Entity,
    lpos: import("./index").Vector,
    bone?: number,
  ): import("./index").Vector
  function MD5(this: void, stringToHash: string): string
  function NetworkIDToString(this: void, stringTableID: number): string
  function NetworkStringToID(this: void, networkString: string): number
  function NiceFloat(this: void, float: number): string
  function ParticleTracer(
    this: void,
    name: string,
    startPos: import("./index").Vector,
    endPos: import("./index").Vector,
    doWhiz: boolean,
  ): void
  function ParticleTracerEx(
    this: void,
    name: string,
    startPos: import("./index").Vector,
    endPos: import("./index").Vector,
    doWhiz: boolean,
    entityIndex: number,
    attachmentIndex: number,
  ): void
  /** @client */
  function PixelVisible(
    this: void,
    position: import("./index").Vector,
    size: number,
    pixVis: import("./index").PixelVisHandle,
  ): number
  function PrecacheModel(this: void, modelName: string): void
  function PrecacheSound(this: void, soundName: string): void
  function QuickTrace(
    this: void,
    origin: import("./index").Vector,
    dir: import("./index").Vector,
    filter?:
      | import("./index").Entity
      | import("./index").Entity[]
      | string[]
      | ((this: void, entity: import("./index").Entity) => boolean),
  ): import("./index").TraceResult
  /** @client */
  function RemoveDecalsAt(
    this: void,
    pos: import("./index").Vector,
    distance: number,
    limit?: number,
    permanent?: boolean,
  ): number
  function RemovePData(this: void, steamID: string, name: string): void
  function ScreenShake(
    this: void,
    pos: import("./index").Vector,
    amplitude: number,
    frequency: number,
    duration: number,
    radius: number,
    airshake?: boolean,
    filter?: import("./index").CRecipientFilter,
  ): void
  function SetPData(this: void, steamID: string, name: string, value: import("./index").LuaValue): void
  function SHA1(this: void, stringToHash: string): string
  function SharedRandom(
    this: void,
    uniqueName: string,
    min: number,
    max: number,
    additionalSeed?: number,
  ): number
  /** @server */
  function SpriteTrail(
    this: void,
    ent: import("./index").Entity,
    attachmentID: number,
    color: import("./index").GameColor,
    additive: boolean,
    startWidth: number,
    endWidth: number,
    lifetime: number,
    textureRes: number,
    texture: string,
  ): import("./index").Entity
  function Stack(this: void): import("./index").LuaTable
  type Conversion = {
    vector: import("./index").Vector
    angle: import("./index").Angle
    float: number
    int: number
    bool: boolean
    string: string
  }
  function StringToType<K extends string>(this: void, str: string, typename: K):
    Lowercase<K> extends keyof Conversion
      ? Conversion[Lowercase<K>] | undefined
      : Conversion[keyof Conversion] | undefined
  function TableToKeyValues(this: void, tbl: import("./index").LuaTable, rootKey?: string): string
  function Timer(this: void, duration?: number): import("./index").LuaTable
  function TimerCycle(this: void): number
  function TypeToString<T>(this: void, input: T): string

  namespace worldpicker {
    /** @client */
    function Active(this: void): boolean
    /** @client */
    function Start(this: void, callback: (this: void, tr: import("./index").TraceResult) => void): void
  }
}

declare namespace file {
  function AsyncRead(
    this: void,
    fileName: string,
    gamePath: import("./index").FileSearchPath,
    callback: (this: void, fileName: string, gamePath: string, status: number, data: string) => void,
    sync?: boolean,
  ): number
  function Open(
    this: void,
    fileName: string,
    fileMode: "r" | "w" | "a" | "rb" | "wb" | "ab",
    gamePath: import("./index").FileSearchPath,
  ): import("./index").File | undefined
}

// Client rendering, UI and sandbox libraries.
// Appended as declaration-merging namespace blocks to packages/core/native.d.ts.

declare namespace cam {
  /** @client */
  function ApplyShake(
    this: void,
    pos: import("./index").Vector,
    angles: import("./index").Angle,
    factor: number,
  ): void
  /** @client */
  function End(this: void): void
  /** @client */
  function End2D(this: void): void
  /** @client */
  function End3D(this: void): void
  /** @client */
  function End3D2D(this: void): void
  /** @client */
  function EndOrthoView(this: void): void
  /** @client */
  function GetModelMatrix(this: void): import("./index").VMatrix
  /** @client */
  function GetProjectionMatrix(this: void): import("./index").VMatrix
  /** @client */
  function GetViewMatrix(this: void): import("./index").VMatrix
  /** @client */
  function IgnoreZ(this: void, ignoreZ: boolean): void
  /** @client */
  function PopModelMatrix(this: void): void
  /** @client */
  function PushModelMatrix(this: void, matrix: import("./index").VMatrix, multiply?: boolean): void
  /** @client */
  function Start(this: void, dataTbl: import("./index").LuaTable): void
  /** @client */
  function Start2D(this: void): void
  /** @client */
  function Start3D(
    this: void,
    pos?: import("./index").Vector,
    angles?: import("./index").Angle,
    fov?: number,
    x?: number,
    y?: number,
    w?: number,
    h?: number,
    zNear?: number,
    zFar?: number,
  ): void
  /** @client */
  function Start3D2D(
    this: void,
    pos: import("./index").Vector,
    angles: import("./index").Angle,
    scale: number,
  ): void
  /** @client */
  function StartOrthoView(
    this: void,
    leftOffset: number,
    topOffset: number,
    rightOffset: number,
    bottomOffset: number,
  ): void
}

declare namespace render {
  /** @client */
  function AddBeam(
    this: void,
    startPos: import("./index").Vector,
    width: number,
    textureEnd: number,
    color: import("./index").GameColor,
  ): void
  /** @client */
  function BindLocalCubemap(this: void, texName: string | undefined): void
  /** @client */
  function BlurRenderTarget(
    this: void,
    rendertarget: import("./index").ITexture,
    blurx: number,
    blury: number,
    passes: number,
  ): void
  /** @client */
  function BrushMaterialOverride(this: void, mat?: import("./index").IMaterial): void
  /** @client */
  function Capture(this: void, captureData: import("./index").LuaTable): string
  /** @client */
  function CapturePixels(this: void): void
  /** @client */
  function Clear(
    this: void,
    r: number,
    g: number,
    b: number,
    a: number,
    clearDepth?: boolean,
    clearStencil?: boolean,
  ): void
  /** @client */
  function ClearBuffersObeyStencil(
    this: void,
    red: number,
    green: number,
    blue: number,
    alpha: number,
    clearDepth: boolean,
  ): void
  /** @client */
  function ClearDepth(this: void, clearStencil?: boolean): void
  /** @client */
  function ClearRenderTarget(
    this: void,
    texture: import("./index").ITexture,
    color: import("./index").GameColor,
  ): void
  /** @client */
  function ClearStencil(this: void): void
  /** @client */
  function ClearStencilBufferRectangle(
    this: void,
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    stencilBufferValue: number,
  ): void
  /** @client */
  function ComputeDynamicLighting(
    this: void,
    position: import("./index").Vector,
    normal: import("./index").Vector,
  ): import("./index").Vector
  /** @client */
  function ComputeLighting(
    this: void,
    position: import("./index").Vector,
    normal?: import("./index").Vector,
  ): import("./index").Vector
  /** @client */
  function ComputePixelDiameterOfSphere(this: void, point: import("./index").Vector, radius: number): number
  /** @client */
  function CopyRenderTargetToTexture(this: void, Target: import("./index").ITexture): void
  /** @client */
  function CopyTexture(
    this: void,
    texture_from: import("./index").ITexture,
    texture_to: import("./index").ITexture,
  ): void
  /** @client */
  function CullMode(this: void, cullMode: number): void
  /** @client */
  function DepthRange(this: void, depthmin: number, depthmax: number): void
  /** @client */
  function DrawBeam(
    this: void,
    startPos: import("./index").Vector,
    endPos: import("./index").Vector,
    width: number,
    textureStart: number,
    textureEnd: number,
    color?: import("./index").GameColor,
  ): void
  /** @client */
  function DrawBox(
    this: void,
    position: import("./index").Vector,
    angles: import("./index").Angle,
    mins: import("./index").Vector,
    maxs: import("./index").Vector,
    color?: import("./index").GameColor,
  ): void
  /** @client */
  function DrawLine(
    this: void,
    startPos: import("./index").Vector,
    endPos: import("./index").Vector,
    color?: import("./index").GameColor,
    writeZ?: boolean,
  ): void
  /** @client */
  function DrawQuad(
    this: void,
    vert1: import("./index").Vector,
    vert2: import("./index").Vector,
    vert3: import("./index").Vector,
    vert4: import("./index").Vector,
    color?: import("./index").GameColor,
  ): void
  /** @client */
  function DrawQuadEasy(
    this: void,
    position: import("./index").Vector,
    normal: import("./index").Vector,
    width: number,
    height: number,
    color: import("./index").GameColor,
    rotation?: number,
  ): void
  /** @client */
  function DrawScreenQuad(this: void, applyPoster?: boolean): void
  /** @client */
  function DrawScreenQuadEx(this: void, startX: number, startY: number, width: number, height: number): void
  /** @client */
  function DrawSphere(
    this: void,
    position: import("./index").Vector,
    radius: number,
    longitudeSteps: number,
    latitudeSteps: number,
    color?: import("./index").GameColor,
  ): void
  /** @client */
  function DrawSprite(
    this: void,
    position: import("./index").Vector,
    width: number,
    height: number,
    color?: import("./index").GameColor,
  ): void
  /** @client */
  function DrawTextureToScreen(this: void, tex: import("./index").ITexture): void
  /** @client */
  function DrawTextureToScreenRect(
    this: void,
    tex: import("./index").ITexture,
    x: number,
    y: number,
    width: number,
    height: number,
  ): void
  /** @client */
  function DrawWireframeBox(
    this: void,
    position: import("./index").Vector,
    angle: import("./index").Angle,
    mins: import("./index").Vector,
    maxs: import("./index").Vector,
    color?: import("./index").GameColor,
    writeZ?: boolean,
  ): void
  /** @client */
  function DrawWireframeSphere(
    this: void,
    position: import("./index").Vector,
    radius: number,
    longitudeSteps: number,
    latitudeSteps: number,
    color?: import("./index").GameColor,
    writeZ?: boolean,
  ): void
  /** @client */
  function EnableClipping(this: void, state: boolean): boolean
  /** @client */
  function EndBeam(this: void): void
  /** @client */
  function FogColor(this: void, red: number, green: number, blue: number): void
  /** @client */
  function FogEnd(this: void, distance: number): void
  /** @client */
  function FogMaxDensity(this: void, maxDensity: number): void
  /** @client */
  function FogMode(this: void, fogMode: number): void
  /** @client */
  function FogStart(this: void, fogStart: number): void
  /** @client */
  function GetAmbientLightColor(this: void): import("./index").Vector
  /** @client */
  function GetBlend(this: void): number
  /** @client */
  function GetBloomTex0(this: void): import("./index").ITexture
  /** @client */
  function GetBloomTex1(this: void): import("./index").ITexture
  /** @client */
  function GetColorModulation(this: void): [number, number, number] & { readonly __tstlMultiReturn: true }
  /** @client */
  function GetDXLevel(this: void): number
  /** @client */
  function GetFogColor(this: void): [number, number, number] & { readonly __tstlMultiReturn: true }
  /** @client */
  function GetFogDistances(this: void): [number, number, number] & { readonly __tstlMultiReturn: true }
  /** @client */
  function GetFogMaxDensity(this: void): number
  /** @client */
  function GetFogMode(this: void): number
  /** @client */
  function GetHDREnabled(this: void): boolean
  /** @client */
  function GetMoBlurTex0(this: void): import("./index").ITexture
  /** @client */
  function GetMoBlurTex1(this: void): import("./index").ITexture
  /** @client */
  function GetMorphTex0(this: void): import("./index").ITexture
  /** @client */
  function GetMorphTex1(this: void): import("./index").ITexture
  /** @client */
  function GetPowerOfTwoTexture(this: void): import("./index").ITexture
  /** @client */
  function GetRenderTarget(this: void): import("./index").ITexture
  /** @client */
  function GetResolvedFullFrameDepth(this: void): import("./index").ITexture
  /** @client */
  function GetScreenEffectTexture(this: void, textureIndex?: number): import("./index").ITexture
  /** @client */
  function GetSmallTex0(this: void): import("./index").ITexture
  /** @client */
  function GetSmallTex1(this: void): import("./index").ITexture
  /** @client */
  function GetSuperFPTex(this: void): import("./index").ITexture
  /** @client */
  function GetSuperFPTex2(this: void): import("./index").ITexture
  /** @client */
  function GetSurfaceColor(
    this: void,
    startPos: import("./index").Vector,
    endPos: import("./index").Vector,
  ): import("./index").Vector
  /** @client */
  function GetToneMappingScaleLinear(this: void): import("./index").Vector
  /** @client */
  function GetViewSetup(this: void, noPlayer?: boolean): import("./index").LuaTable
  /** @client */
  function IsTakingScreenshot(this: void): boolean
  /** @client */
  function MaterialOverride(this: void, material?: import("./index").IMaterial | undefined): void
  /** @client */
  function MaterialOverrideByIndex(this: void, index?: number, material?: import("./index").IMaterial): void
  /** @client */
  function MaxTextureHeight(this: void): number
  /** @client */
  function MaxTextureWidth(this: void): number
  /** @client */
  function Model(this: void, settings: import("./index").LuaTable, ent?: import("./index").Entity): void
  /** @client */
  function ModelMaterialOverride(this: void, material?: import("./index").IMaterial): void
  /** @client */
  function OverrideAlphaWriteEnable(this: void, enable: boolean, shouldWrite?: boolean): void
  /** @client */
  function OverrideBlend(
    this: void,
    enabled: boolean,
    sourceMultiplier: number,
    destinationMultiplier: number,
    blendingFunction: number,
  ): void
  /** @client */
  function OverrideBlend(
    this: void,
    enabled: boolean,
    sourceColorMultiplier: number,
    destinationColorMultiplier: number,
    colorBlendingFunction: number,
    sourceAlphaMultiplier?: number,
    destinationAlphaMultiplier?: number,
    alphaBlendingFunction?: number,
  ): void
  /** @client */
  function OverrideBlend(this: void, enabled: boolean): void
  /** @client */
  function OverrideColorWriteEnable(this: void, enable: boolean, shouldWrite: boolean): void
  /** @client */
  function OverrideDepthEnable(this: void, enable: boolean, shouldWrite: boolean): void
  /** @client */
  function PerformFullScreenStencilOperation(this: void): void
  /** @client */
  function PopCustomClipPlane(this: void): void
  /** @client */
  function PopFilterMag(this: void): void
  /** @client */
  function PopFilterMin(this: void): void
  /** @client */
  function PopFlashlightMode(this: void): void
  /** @client */
  function PopRenderTarget(this: void): void
  /** @client */
  function PushCustomClipPlane(this: void, normal: import("./index").Vector, distance: number): void
  /** @client */
  function PushFilterMag(this: void, texFilterType: number): void
  /** @client */
  function PushFilterMin(this: void, texFilterType: number): void
  /** @client */
  function PushRenderTarget(
    this: void,
    texture?: import("./index").ITexture,
    x?: number,
    y?: number,
    w?: number,
    h?: number,
  ): void
  /** @client */
  function ReadPixel(
    this: void,
    x: number,
    y: number,
  ): [number, number, number, number] & { readonly __tstlMultiReturn: true }
  /** @client */
  function RedownloadAllLightmaps(this: void, DoStaticProps?: boolean, UpdateStaticLighting?: boolean): void
  /** @client */
  function RenderFlashlights(this: void, renderFunc: (this: void) => void): void
  /** @client */
  function RenderHUD(this: void, x: number, y: number, w: number, h: number): void
  /** @client */
  function RenderView(this: void, view?: import("./index").LuaTable): void
  /** @client */
  function ResetModelLighting(this: void, r: number, g: number, b: number): void
  /** @client */
  function ResetToneMappingScale(this: void, scale: number): void
  /** @client */
  function SetAmbientLight(this: void, r: number, g: number, b: number): void
  /** @client */
  function SetBlend(this: void, blending: number): void
  /** @client */
  function SetColorMaterial(this: void): void
  /** @client */
  function SetColorMaterialIgnoreZ(this: void): void
  /** @client */
  function SetColorModulation(this: void, r: number, g: number, b: number): void
  /** @client */
  function SetFogZ(this: void, fogZ: number): void
  /** @client */
  function SetGoalToneMappingScale(this: void, scale: number): void
  /** @client */
  function SetLightingMode(this: void, Mode: number): void
  /** @client */
  function SetLightingOrigin(this: void, lightingOrigin: import("./index").Vector): void
  /** @client */
  function SetLightmapTexture(this: void, tex: import("./index").ITexture): void
  /** @client */
  function SetLocalModelLights(this: void, lights?: import("./index").LuaTable): void
  /** @client */
  function SetMaterial(this: void, mat: import("./index").IMaterial): void
  /** @client */
  function SetModelLighting(
    this: void,
    lightDirection: number,
    red: number,
    green: number,
    blue: number,
  ): void
  /** @client */
  function SetRenderTarget(this: void, texture: import("./index").ITexture): void
  /** @client */
  function SetRenderTargetEx(this: void, rtIndex: number, texture?: import("./index").ITexture): void
  /** @client */
  function SetScissorRect(
    this: void,
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    enable: boolean,
  ): void
  /** @client */
  function SetShadowColor(this: void, red: number, green: number, blue: number): void
  /** @client */
  function SetShadowDirection(this: void, shadowDirections: import("./index").Vector): void
  /** @client */
  function SetShadowDistance(this: void, shadowDistance: number): void
  /** @client */
  function SetShadowsDisabled(this: void, disable: boolean): void
  /** @client */
  function SetStencilCompareFunction(this: void, compareFunction: number): void
  /** @client */
  function SetStencilEnable(this: void, newState: boolean): void
  /** @client */
  function SetStencilFailOperation(this: void, failOperation: number): void
  /** @client */
  function SetStencilPassOperation(this: void, passOperation: number): void
  /** @client */
  function SetStencilReferenceValue(this: void, referenceValue: number): void
  /** @client */
  function SetStencilTestMask(this: void, bitMask: number): void
  /** @client */
  function SetStencilWriteMask(this: void, bitMask: number): void
  /** @client */
  function SetStencilZFailOperation(this: void, zFailOperation: number): void
  /** @client */
  function SetToneMappingScaleLinear(this: void, scales: import("./index").Vector): void
  /** @client */
  function SetViewPort(this: void, x: number, y: number, w: number, h: number): void
  /** @client */
  function SetWriteDepthToDestAlpha(this: void, enable: boolean): void
  /** @client */
  function Spin(this: void): void
  /** @client */
  function StartBeam(this: void, segmentCount: number): void
  /** @client */
  function SupportsHDR(this: void): boolean
  /** @client */
  function SupportsPixelShaders_1_4(this: void): boolean
  /** @client */
  function SupportsPixelShaders_2_0(this: void): boolean
  /** @client */
  function SupportsVertexShaders_2_0(this: void): boolean
  /** @client */
  function SuppressEngineLighting(this: void, suppressLighting: boolean): void
  /** @client */
  function TurnOnToneMapping(this: void): void
  /** @client */
  function UpdateFullScreenDepthTexture(this: void): void
  /** @client */
  function UpdatePowerOfTwoTexture(this: void): import("./index").ITexture
  /** @client */
  function UpdateRefractTexture(this: void): void
  /** @client */
  function UpdateScreenEffectTexture(this: void, textureIndex?: number): void
  /** @client */
  function WorldMaterialOverride(this: void, mat?: import("./index").IMaterial): void
}

declare namespace gui {
  /** @client */
  function ActivateGameUI(this: void): void
  /** @client */
  function AddCaption(this: void, captionStream: string, duration: number, fromPlayer?: boolean): void
  /** @client */
  function EnableScreenClicker(this: void, enabled: boolean): void
  /** @client */
  function HideGameUI(this: void): void
  /** @client */
  function InternalCursorMoved(this: void, deltaX: number, deltaY: number): void
  /** @client */
  function InternalKeyCodePressed(this: void, key: number): void
  /** @client */
  function InternalKeyCodeReleased(this: void, key: number): void
  /** @client */
  function InternalKeyCodeTyped(this: void, key: number): void
  /** @client */
  function InternalKeyTyped(this: void, code: number): void
  /** @client */
  function InternalMouseDoublePressed(this: void, key: number): void
  /** @client */
  function InternalMousePressed(this: void, key: number): void
  /** @client */
  function InternalMouseReleased(this: void, key: number): void
  /** @client */
  function InternalMouseWheeled(this: void, delta: number): void
  /** @client */
  function IsConsoleVisible(this: void): boolean
  /** @client */
  function IsGameUIVisible(this: void): boolean
  /** @client */
  function MouseX(this: void): number
  /** @client */
  function MouseY(this: void): number
  /** @client */
  function OpenURL(this: void, url: string): void
  /** @client */
  function ScreenToVector(this: void, x: number, y: number): import("./index").Vector
  /** @client */
  function ShowConsole(this: void): void
}

declare namespace notification {
  /** @client */
  function AddLegacy(this: void, text: string, type_: number, length: number): void
  /** @client */
  function AddProgress(this: void, id: string | number, strText: string, frac?: number): void
  /** @client */
  function Kill(this: void, uid: string | number): void
}

declare namespace language {
  /** @client */
  function Add(this: void, placeholder: string, fulltext: string): void
  /** @client */
  function FormatPhrase<T extends import("./index").LuaValue[]>(this: void, phrase: string, ...args: T): string
  /** @client */
  function GetPhrase(this: void, phrase: string): string
}

declare namespace surface {
  /** @client */
  function DrawCircle(
    this: void,
    originX: number,
    originY: number,
    radius: number,
    r: number,
    g: number,
    b: number,
    a?: number,
  ): void
  /** @client */
  function DrawCircle(
    this: void,
    originX: number,
    originY: number,
    radius: number,
    color: import("./index").GameColor,
  ): void
  /** @client */
  function DrawOutlinedRect(this: void, x: number, y: number, w: number, h: number, thickness?: number): void
  /** @client */
  function DrawPoly(this: void, vertices: import("./index").LuaTable): void
  /** @client */
  function DrawText(this: void, text: string, forceAdditive?: boolean): void
  /** @client */
  function DrawTexturedRectRawUV(
    this: void,
    x: number,
    y: number,
    width: number,
    height: number,
    startU: number,
    startV: number,
    endU: number,
    endV: number,
  ): void
  /** @client */
  function DrawTexturedRectRotated(
    this: void,
    x: number,
    y: number,
    width: number,
    height: number,
    rotation: number,
  ): void
  /** @client */
  function DrawTexturedRectUV(
    this: void,
    x: number,
    y: number,
    width: number,
    height: number,
    startU: number,
    startV: number,
    endU: number,
    endV: number,
  ): void
  /** @client */
  function GetAlphaMultiplier(this: void): number
  /** @client */
  function GetDrawColor(this: void): import("./index").GameColor
  /** @client */
  function GetHUDTexture(this: void, name: string): number
  /** @client */
  function GetPanelPaintState(this: void): import("./index").LuaTable
  /** @client */
  function GetScissorRect(
    this: void,
  ): [boolean, number, number, number, number] & { readonly __tstlMultiReturn: true }
  /** @client */
  function GetTextColor(this: void): import("./index").GameColor
  /** @client */
  function GetTextPos(this: void): [number, number] & { readonly __tstlMultiReturn: true }
  /** @client */
  function GetTextureID(this: void, name_path: string): number
  /** @client */
  function GetTextureNameByID(this: void, id: number): string
  /** @client */
  function GetTextureSize(
    this: void,
    textureID: number,
  ): [number, number] & { readonly __tstlMultiReturn: true }
  /** @client */
  function PlaySound(this: void, soundfile: string): void
  /** @client */
  function SetAlphaMultiplier(this: void, multiplier: number): void
  /** @client */
  function SetTextColor(this: void, r: number, g: number, b: number, a?: number): void
  /** @client */
  function SetTextColor(this: void, color: import("./index").GameColor): void
  /** @client */
  function SetTextPos(this: void, x: number, y: number): void
  /** @client */
  function SetTexture(this: void, textureID: number): void
}

declare namespace vgui {
  /** @client */
  function Create(
    this: void,
    className: "DTextEntry",
    parent?: import("./index").Panel,
    name?: string,
  ): import("./index").DTextEntry
  /** @client */
  function Create(
    this: void,
    className: "DListView",
    parent?: import("./index").Panel,
    name?: string,
  ): import("./index").DListView
  /** @client */
  function Create(
    this: void,
    className: "DScrollPanel",
    parent?: import("./index").Panel,
    name?: string,
  ): import("./index").DScrollPanel
  /** @client */
  function Create(
    this: void,
    className: "DComboBox",
    parent?: import("./index").Panel,
    name?: string,
  ): import("./index").DComboBox
  /** @client */
  function Create(
    this: void,
    className: "DCheckBox",
    parent?: import("./index").Panel,
    name?: string,
  ): import("./index").DCheckBox
  /** @client */
  function Create(
    this: void,
    className: "DNumSlider",
    parent?: import("./index").Panel,
    name?: string,
  ): import("./index").DNumSlider
  /** @client */
  function Create(
    this: void,
    className: "DPropertySheet",
    parent?: import("./index").Panel,
    name?: string,
  ): import("./index").DPropertySheet
  /** @client */
  function Create(
    this: void,
    className: "DModelPanel",
    parent?: import("./index").Panel,
    name?: string,
  ): import("./index").DModelPanel
  /** @client */
  function Create(
    this: void,
    className: "DHTML",
    parent?: import("./index").Panel,
    name?: string,
  ): import("./index").DHTML
  /** @client */
  function CreateFromTable(
    this: void,
    metatable: import("./index").LuaTable,
    parent?: import("./index").Panel,
    name?: string,
  ): import("./index").Panel
  /** @client */
  function CreateX(
    this: void,
    class_: string,
    parent?: import("./index").Panel,
    name?: string,
  ): import("./index").Panel
  /** @client */
  function CursorVisible(this: void): boolean
  /** @client */
  function Exists(this: void, Panelname: string): boolean
  /** @client */
  function FocusedHasParent(this: void, parent: import("./index").Panel): boolean
  /** @client */
  function GetAll(this: void): import("./index").LuaTable
  /** @client */
  function GetControlTable(this: void, Panelname: string): import("./index").LuaTable
  /** @client */
  function GetHoveredPanel(this: void): import("./index").Panel
  /** @client */
  function GetKeyboardFocus(this: void): import("./index").Panel
  /** @client */
  function IsHoveringWorld(this: void): boolean
  /** @client */
  function RegisterFile(this: void, file: string): import("./index").LuaTable
  /** @client */
  function RegisterTable(
    this: void,
    panel: import("./index").LuaTable,
    base?: string,
  ): import("./index").LuaTable
}

declare namespace spawnmenu {
  type ContentFactory = (
    this: void,
    parent: import("./index").Panel | undefined,
    data: import("./index").LuaTable,
  ) => import("./index").Panel | void
  /** @client */
  function ActivateTool(this: void, tool: string, menu_only?: boolean): void
  /** @client */
  function ActivateToolPanel(this: void, tab: number, cp: import("./index").Panel): void
  /** @client */
  function ActiveControlPanel(this: void): import("./index").Panel
  /** @client */
  function AddContentType(
    this: void,
    name: string,
    constructor_: ContentFactory,
  ): void
  /** @client */
  function AddCreationTab(
    this: void,
    name: string,
    function_: (this: void) => import("./index").Panel,
    material?: string,
    order?: number,
    tooltip?: string,
  ): void
  /** @client */
  function AddPropCategory(
    this: void,
    classname: string,
    name: string,
    contents: import("./index").LuaTable,
    icon: string,
    id?: number,
    parentID?: number,
    needsApp?: string,
  ): void
  /** @client */
  function AddToolCategory(this: void, tabName: string, className: string, printName: string): void
  /** @client */
  function AddToolMenuOption(
    this: void,
    tab: string,
    category: string,
    class_: string,
    name: string,
    cmd?: string,
    config?: string,
    cpanel?: (this: void, panel: import("./index").Panel) => void,
    table?: import("./index").LuaTable,
  ): void
  /** @client */
  function AddToolTab(this: void, name: string, label?: string, icon?: string): void
  /** @client */
  function ClearToolMenus(this: void): void
  /** @client */
  function CreateContentIcon(
    this: void,
    type_: string,
    parent?: import("./index").Panel,
    data?: import("./index").LuaTable,
  ): import("./index").Panel | undefined
  /** @client */
  function DoSaveToTextFiles(this: void, spawnlists: import("./index").LuaTable): void
  /** @client */
  function GetContentType(this: void, contentType: string): ContentFactory | undefined
  /** @client */
  function GetCreationTabs(this: void): import("./index").LuaTable
  /** @client */
  function GetCustomPropTable(this: void): import("./index").LuaTable
  /** @client */
  function GetPropTable(this: void): import("./index").LuaTable
  /** @client */
  function GetToolMenu(this: void, name: string, label?: string, icon?: string): import("./index").LuaTable
  /** @client */
  function GetTools(this: void): import("./index").LuaTable
  /** @client */
  function PopulateFromEngineTextFiles(this: void): void
  /** @client */
  function PopulateFromTextFiles(
    this: void,
    callback: (
      this: void,
      filename: string,
      name: string,
      contents: import("./index").LuaTable,
      icon: string,
      id: number,
      parentId: number,
      needsApp: string,
    ) => void,
  ): void
  /** @client */
  function SaveToTextFiles(this: void, spawnlists: import("./index").LuaTable): void
  /** @client */
  function SetActiveControlPanel(this: void, pnl: import("./index").Panel): void
  /** @client */
  function SwitchCreationTab(this: void, id: string): void
  /** @client */
  function SwitchToolTab(this: void, id: number): void
}

declare namespace list {
  function Add(this: void, identifier: string, item: import("./index").LuaValue): number
  function Contains(this: void, list: string, value: import("./index").LuaValue): boolean
  function Get(this: void, identifier: string): import("./index").LuaTable
  function GetEntry(this: void, list: string, key: string): import("./index").LuaValue
  function GetForEdit(this: void, identifier: string, dontCreate?: boolean): import("./index").LuaTable
  function GetTable(this: void): import("./index").LuaTable
  function HasEntry(this: void, list: string, key: import("./index").LuaKey): boolean
  function RemoveEntry(this: void, list: string, key: string): void
  function Set(this: void, identifier: string, key: import("./index").LuaKey, item: import("./index").LuaValue): void
}

declare namespace undo {
  /** @server */
  function AddEntity(this: void, ent: import("./index").Entity): void
  /** @server */
  function AddFunction<A extends import("./index").LuaValue[]>(
    this: void,
    func: (this: void, undo: import("./index").LuaTable, ...args: A) => void,
    ...args: A
  ): void
  /** @server */
  function Create(this: void, name: string): void
  /** @server */
  function Do_Undo(this: void, tab: import("./index").LuaTable): number
  /** @server */
  function Finish(this: void, NiceText?: string): void
  function GetTable(this: void): import("./index").LuaTable
  /** @client */
  function MakeUIDirty(this: void): void
  /** @server */
  function ReplaceEntity(
    this: void,
    from_: import("./index").Entity,
    to: import("./index").Entity | undefined,
  ): boolean
  /** @server */
  function SetCustomUndoText(this: void, customText: string): void
  /** @server */
  function SetPlayer(this: void, ply: import("./index").Player): void
  /** @client */
  function SetupUI(this: void): void
}

declare namespace cleanup {
  /** @server */
  function Add(this: void, pl: import("./index").Player, type_: string, ent: import("./index").Entity): void
  /** @server */
  function CC_AdminCleanup(
    this: void,
    pl: import("./index").Player,
    command: string,
    args: import("./index").LuaTable,
  ): void
  /** @server */
  function CC_Cleanup(
    this: void,
    pl: import("./index").Player,
    command: string,
    args: import("./index").LuaTable,
  ): void
  /** @server */
  function GetList(this: void): import("./index").LuaTable
  function GetTable(this: void): import("./index").LuaTable
  function Register(this: void, type_: string): void
  /** @server */
  function ReplaceEntity(
    this: void,
    from_: import("./index").Entity,
    to: import("./index").Entity | undefined,
  ): boolean
  /** @client */
  function UpdateUI(this: void): void
}

declare namespace scripted_ents {
  function Alias(this: void, alias: string, classname: string): void
  function Get(
    this: void,
    classname: string,
    tableIn?: import("./index").LuaTable,
  ): import("./index").LuaTable
  function GetList(this: void): import("./index").LuaTable
  function GetMember(this: void, class_: string, name: string): import("./index").LuaValue
  function GetSpawnable(this: void): import("./index").LuaTable
  function GetStored(this: void, classname: string): import("./index").LuaTable
  function GetType(this: void, classname: string): string
  function IsBasedOn(this: void, name: string, base: string): boolean
  function OnLoaded(this: void): void
  function Register(this: void, ENT: import("./index").LuaTable, classname: string): void
}

declare namespace weapons {
  function Get(
    this: void,
    classname: string,
    tableIn?: import("./index").LuaTable,
  ): import("./index").LuaTable
  function GetStored(this: void, weapon_class: string): import("./index").LuaTable
  function IsBasedOn(this: void, name: string, base: string): boolean
  function OnLoaded(this: void): void
  function Register(this: void, SWEP: import("./index").LuaTable, classname: string): void
}

declare namespace physenv {
  function AddSurfaceData(this: void, properties: string): void
  function GetAirDensity(this: void): number
  function GetGravity(this: void): import("./index").Vector
  function GetLastSimulationTime(this: void): number
  function GetPerformanceSettings(this: void): import("./index").LuaTable
  function GetPhysicsPaused(this: void): boolean
  function GetTimeScale(this: void): number
  function SetAirDensity(this: void, airDensity: number): void
  function SetGravity(this: void, gravAccel: import("./index").Vector): void
  function SetPerformanceSettings(this: void, performanceSettings: import("./index").LuaTable): void
  function SetPhysicsPaused(this: void, pause: boolean): void
  function SetTimeScale(this: void, timeScale: number): void
}

declare namespace navmesh {
  /** @server */
  function AddWalkableSeed(this: void, pos: import("./index").Vector, dir: import("./index").Vector): void
  /** @server */
  function BeginGeneration(this: void): void
  /** @server */
  function ClearWalkableSeeds(this: void): void
  /** @server */
  function CreateNavArea(
    this: void,
    corner: import("./index").Vector,
    opposite_corner: import("./index").Vector,
  ): import("./index").CNavArea | undefined
  /** @server */
  function CreateNavLadder(
    this: void,
    top: import("./index").Vector,
    bottom: import("./index").Vector,
    width: number,
    dir: import("./index").Vector,
    maxHeightAboveTopArea?: number,
  ): import("./index").CNavLadder | undefined
  /** @server */
  function Find(
    this: void,
    pos: import("./index").Vector,
    radius: number,
    stepHeight: number,
    dropHeight: number,
  ): import("./index").CNavArea[]
  /** @server */
  function FindInBox(
    this: void,
    pos1: import("./index").Vector,
    pos2: import("./index").Vector,
  ): import("./index").CNavArea[]
  /** @server */
  function GetAllNavAreas(this: void): import("./index").CNavArea[]
  /** @server */
  function GetBlockedAreas(this: void): import("./index").CNavArea[]
  /** @server */
  function GetEditCursorPosition(this: void): import("./index").Vector
  /** @server */
  function GetGroundHeight(
    this: void,
    pos: import("./index").Vector,
  ): [number, import("./index").Vector] & { readonly __tstlMultiReturn: true }
  /** @server */
  function GetMarkedArea(this: void): import("./index").CNavArea
  /** @server */
  function GetMarkedLadder(this: void): import("./index").CNavLadder
  /** @server */
  function GetNavArea(this: void, pos: import("./index").Vector, beneathLimit: number): import("./index").CNavArea
  /** @server */
  function GetNavAreaByID(this: void, id: number): import("./index").CNavArea
  /** @server */
  function GetNavAreaCount(this: void): number
  /** @server */
  function GetNavLadderByID(this: void, id: number): import("./index").CNavLadder
  /** @server */
  function GetNearestNavArea(
    this: void,
    pos: import("./index").Vector,
    anyZ?: boolean,
    maxDist?: number,
    checkLOS?: boolean,
    checkGround?: boolean,
    team?: number,
  ): import("./index").CNavArea
  /** @server */
  function GetPlayerSpawnName(this: void): string
  /** @server */
  function IsGenerating(this: void): boolean
  /** @server */
  function IsLoaded(this: void): boolean
  /** @server */
  function Load(this: void): void
  /** @server */
  function Reset(this: void): void
  /** @server */
  function Save(this: void): void
  /** @server */
  function SetMarkedArea(this: void, area: import("./index").CNavArea): void
  /** @server */
  function SetMarkedLadder(this: void, area: import("./index").CNavLadder): void
  /** @server */
  function SetPlayerSpawnName(this: void, spawnPointClass: string): void
}

declare namespace saverestore {
  function AddRestoreHook(
    this: void,
    identifier: string,
    callback: (this: void, save: import("./index").IRestore) => void,
  ): void
  function AddSaveHook(
    this: void,
    identifier: string,
    callback: (this: void, save: import("./index").ISave) => void,
  ): void
  function LoadEntity(this: void, ent: import("./index").Entity, save: import("./index").IRestore): void
  function LoadGlobal(this: void, save: import("./index").IRestore): void
  function PreRestore(this: void): void
  function PreSave(this: void): void
  function ReadTable(this: void, save: import("./index").IRestore): import("./index").LuaTable
  function ReadVar(this: void, save: import("./index").IRestore): import("./index").LuaValue
  function SaveEntity(this: void, ent: import("./index").Entity, save: import("./index").ISave): void
  function SaveGlobal(this: void, save: import("./index").ISave): void
  function WritableKeysInTable(this: void, table: import("./index").LuaTable): number
  function WriteTable(this: void, table: import("./index").LuaTable, save: import("./index").ISave): void
  function WriteVar(this: void, value: import("./index").LuaValue, save: import("./index").ISave): void
}

declare namespace constraint {
  /** @server */
  function AddConstraintTable(
    this: void,
    ent1: import("./index").Entity,
    constrt: import("./index").Entity,
    ent2?: import("./index").Entity,
    ent3?: import("./index").Entity,
    ent4?: import("./index").Entity,
  ): void
  /** @server */
  function AddConstraintTableNoDelete(
    this: void,
    ent1: import("./index").Entity,
    constrt: import("./index").Entity,
    ent2?: import("./index").Entity,
    ent3?: import("./index").Entity,
    ent4?: import("./index").Entity,
  ): void
  /** @server */
  function AdvBallsocket(
    this: void,
    ent1: import("./index").Entity,
    ent2: import("./index").Entity,
    bone1: number,
    bone2: number,
    localPos1: import("./index").Vector,
    localPos2?: import("./index").Vector,
    forceLimit?: number,
    torqueLimit?: number,
    xMin?: number,
    yMin?: number,
    zMin?: number,
    xMax?: number,
    yMax?: number,
    zMax?: number,
    xFric?: number,
    yFric?: number,
    zFric?: number,
    onlyRotation?: number,
    noCollide?: number,
  ): import("./index").Entity
  /** @server */
  function Axis(
    this: void,
    ent1: import("./index").Entity,
    ent2: import("./index").Entity,
    bone1: number,
    bone2: number,
    localPos1: import("./index").Vector,
    localPos2: import("./index").Vector,
    forceLimit?: number,
    torqueLimit?: number,
    friction?: number,
    noCollide?: number,
    localAxis?: import("./index").Vector,
    dontAddTable?: boolean,
  ): import("./index").Entity
  /** @server */
  function Ballsocket(
    this: void,
    ent1: import("./index").Entity,
    ent2: import("./index").Entity,
    bone1: number,
    bone2: number,
    localPos: import("./index").Vector,
    forceLimit?: number,
    torqueLimit?: number,
    nocollide?: number,
  ): import("./index").Entity
  /** @server */
  function CanConstrain(this: void, ent: import("./index").Entity, bone: number): boolean
  /** @server */
  function CreateKeyframeRope(
    this: void,
    pos: import("./index").Vector,
    width: number,
    material?: string,
    constraint?: import("./index").Entity,
    ent1?: import("./index").Entity,
    localPos1?: import("./index").Vector,
    bone1?: number,
    ent2?: import("./index").Entity,
    localPos2?: import("./index").Vector,
    bone2?: number,
    keyValues?: import("./index").LuaTable,
  ): import("./index").Entity
  /** @server */
  function CreateStaticAnchorPoint(
    this: void,
    pos: import("./index").Vector,
  ): [import("./index").Entity, import("./index").PhysObj, number, import("./index").Vector] & {
    readonly __tstlMultiReturn: true
  }
  /** @server */
  function Elastic(
    this: void,
    ent1: import("./index").Entity,
    ent2: import("./index").Entity,
    bone1: number,
    bone2: number,
    localPos1: import("./index").Vector,
    localPos2: import("./index").Vector,
    constant: number,
    damping: number,
    relDamping: number,
    material?: string,
    width?: number,
    stretchOnly?: boolean,
    color?: import("./index").GameColor,
  ): [import("./index").Entity, import("./index").Entity] & { readonly __tstlMultiReturn: true }
  /** @server */
  function Find(
    this: void,
    ent1: import("./index").Entity,
    ent2: import("./index").Entity,
    type_: string,
    bone1: number,
    bone2: number,
  ): import("./index").Entity
  /** @server */
  function FindConstraint(
    this: void,
    ent: import("./index").Entity,
    type_: string,
  ): import("./index").LuaTable
  /** @server */
  function FindConstraintEntity(
    this: void,
    ent: import("./index").Entity,
    type_: string,
  ): import("./index").Entity
  /** @server */
  function FindConstraints(
    this: void,
    ent: import("./index").Entity,
    type_: string,
  ): import("./index").LuaTable
  /** @server */
  function ForgetConstraints(this: void, ent: import("./index").Entity): void
  /** @server */
  function GetAllConstrainedEntities(
    this: void,
    ent: import("./index").Entity,
    resultTable?: import("./index").LuaTable,
  ): import("./index").LuaTable
  /** @server */
  function GetTable(this: void, ent: import("./index").Entity): import("./index").LuaTable
  /** @server */
  function HasConstraints(this: void, ent: import("./index").Entity): boolean
  /** @server */
  function Hydraulic(
    this: void,
    player: import("./index").Player,
    ent1: import("./index").Entity,
    ent2: import("./index").Entity,
    bone1: number,
    bone2: number,
    localPos1: import("./index").Vector,
    localPos2: import("./index").Vector,
    length1: number,
    length2: number,
    width: number,
    key: number,
    slider: number,
    speed: number,
    material?: string,
    toggle?: boolean,
    color?: import("./index").GameColor,
  ): [
    import("./index").Entity,
    import("./index").Entity,
    import("./index").Entity,
    import("./index").Entity,
  ] & { readonly __tstlMultiReturn: true }
  /** @server */
  function Keepupright(
    this: void,
    ent: import("./index").Entity,
    ang: import("./index").Angle,
    bone: number,
    angularLimit: number,
  ): import("./index").Entity
  /** @server */
  function Motor(
    this: void,
    ent1: import("./index").Entity,
    ent2: import("./index").Entity,
    bone1: number,
    bone2: number,
    localPos1: import("./index").Vector,
    localPos2: import("./index").Vector,
    friction: number,
    torque: number,
    forcetime: number,
    nocollide?: number,
    toggle?: number,
    player?: import("./index").Player,
    forcelimit?: number,
    key_fwd?: number,
    key_bwd?: number,
    direction?: number,
    localAxis?: import("./index").Vector,
  ): [import("./index").Entity, import("./index").Entity] & { readonly __tstlMultiReturn: true }
  /** @server */
  function Muscle(
    this: void,
    player: import("./index").Player,
    ent1: import("./index").Entity,
    ent2: import("./index").Entity,
    bone1: number,
    bone2: number,
    localPos1: import("./index").Vector,
    localPos2: import("./index").Vector,
    length1: number,
    length2: number,
    width: number,
    key: number,
    fixed: number,
    period: number,
    amplitude: number,
    startOn?: boolean,
    material?: string,
    color?: import("./index").GameColor,
  ): [
    import("./index").Entity,
    import("./index").Entity,
    import("./index").Entity,
    import("./index").Entity,
  ] & { readonly __tstlMultiReturn: true }
  /** @server */
  function NoCollide(
    this: void,
    ent1: import("./index").Entity,
    ent2: import("./index").Entity,
    bone1: number,
    bone2: number,
    disableOnRemove?: boolean,
  ): import("./index").Entity
  /** @server */
  function Pulley(
    this: void,
    ent1: import("./index").Entity,
    ent4: import("./index").Entity,
    bone1: number,
    bone4: number,
    localPos1: import("./index").Vector,
    localPos4: import("./index").Vector,
    worldPos2: import("./index").Vector,
    worldPos3: import("./index").Vector,
    forceLimit: number,
    rigid?: boolean,
    width?: number,
    material?: string,
    color?: import("./index").GameColor,
  ): [
    import("./index").Entity,
    import("./index").Entity,
    import("./index").Entity,
    import("./index").Entity,
  ] & { readonly __tstlMultiReturn: true }
  /** @server */
  function RemoveAll(
    this: void,
    ent: import("./index").Entity,
  ): [boolean, number] & { readonly __tstlMultiReturn: true }
  /** @server */
  function RemoveConstraints(
    this: void,
    ent: import("./index").Entity,
    type_: string,
  ): [boolean, number] & { readonly __tstlMultiReturn: true }
  /** @server */
  function Rope(
    this: void,
    ent1: import("./index").Entity,
    ent2: import("./index").Entity,
    bone1: number,
    bone2: number,
    localPos1: import("./index").Vector,
    localPos2: import("./index").Vector,
    length: number,
    addLength?: number,
    forceLimit?: number,
    width?: number,
    material?: string,
    rigid?: boolean,
    color?: import("./index").GameColor,
  ): [import("./index").Entity, import("./index").Entity] & { readonly __tstlMultiReturn: true }
  /** @server */
  function Slider(
    this: void,
    ent1: import("./index").Entity,
    ent2: import("./index").Entity,
    bone1: number,
    bone2: number,
    localPos1: import("./index").Vector,
    localPos2: import("./index").Vector,
    width: number,
    material?: string,
    color?: import("./index").GameColor,
  ): [import("./index").Entity, import("./index").Entity] & { readonly __tstlMultiReturn: true }
  /** @server */
  function Weld(
    this: void,
    ent1: import("./index").Entity,
    ent2: import("./index").Entity,
    bone1: number,
    bone2: number,
    forceLimit?: number,
    noCollide?: boolean,
    deleteEnt1OnBreak?: boolean,
  ): import("./index").Entity
  /** @server */
  function Winch(
    this: void,
    player: import("./index").Player,
    ent1: import("./index").Entity,
    ent2: import("./index").Entity,
    bone1: number,
    bone2: number,
    localPos1: import("./index").Vector,
    localPos2: import("./index").Vector,
    width: number,
    fwdBind: number,
    bwdBind: number,
    fwdSpeed: number,
    bwdSpeed: number,
    material?: string,
    toggle?: boolean,
    color?: import("./index").GameColor,
  ): [import("./index").Entity, import("./index").Entity, import("./index").Entity] & {
    readonly __tstlMultiReturn: true
  }
}

declare namespace duplicator {
  function Allow(this: void, classname: string): void
  /** @server */
  function ApplyBoneModifiers(this: void, ply: import("./index").Player, ent: import("./index").Entity): void
  /** @server */
  function ApplyEntityModifiers(
    this: void,
    ply: import("./index").Player,
    ent: import("./index").Entity,
  ): void
  /** @server */
  function ClearEntityModifier(this: void, ent: import("./index").Entity, key: import("./index").LuaKey): void
  /** @server */
  function Copy(
    this: void,
    ent: import("./index").Entity,
    tableToAdd?: import("./index").LuaTable,
  ): import("./index").LuaTable
  /** @server */
  function CopyEntTable(this: void, ent: import("./index").Entity): import("./index").LuaTable
  /** @server */
  function CopyEnts(this: void, ents: import("./index").LuaTable): import("./index").LuaTable
  /** @server */
  function CreateConstraintFromTable(
    this: void,
    constraint: import("./index").LuaTable,
    entityList: import("./index").LuaTable,
    owner: import("./index").Player,
  ): [
    import("./index").Entity,
    import("./index").Entity,
    import("./index").Entity,
    import("./index").Entity,
  ] & { readonly __tstlMultiReturn: true }
  /** @server */
  function CreateEntityFromTable(
    this: void,
    ply: import("./index").Player,
    entTable: import("./index").LuaTable,
  ): import("./index").Entity
  function Disallow(this: void, classname: string): void
  /** @server */
  function DoBoneManipulator(
    this: void,
    ent: import("./index").Entity,
    bones: import("./index").LuaTable,
  ): void
  /** @server */
  function DoFlex(
    this: void,
    ent: import("./index").Entity,
    flex: import("./index").LuaTable,
    scale?: number,
  ): void
  /** @server */
  function DoGeneric(this: void, ent: import("./index").Entity, data: import("./index").LuaTable): void
  /** @server */
  function DoGenericPhysics(
    this: void,
    ent: import("./index").Entity,
    ply?: import("./index").Player,
    data?: import("./index").LuaTable,
  ): void
  function FigureOutRequiredAddons(this: void, dupe: import("./index").LuaTable): void
  function FindEntityClass(this: void, name: string): import("./index").LuaTable
  /** @server */
  function GenericDuplicatorFunction(
    this: void,
    ply: import("./index").Player,
    data: import("./index").LuaTable,
  ): import("./index").Entity
  /** @server */
  function GetAllConstrainedEntitiesAndConstraints(
    this: void,
    ent: import("./index").Entity,
    entStorageTable: import("./index").LuaTable,
    constraintStorageTable: import("./index").LuaTable,
  ): [import("./index").LuaTable, import("./index").LuaTable] & { readonly __tstlMultiReturn: true }
  function IsAllowed(this: void, classname: string): boolean
  /** @server */
  function Paste(
    this: void,
    Player: import("./index").Player,
    EntityList: import("./index").LuaTable,
    ConstraintList: import("./index").LuaTable,
  ): [import("./index").LuaTable, import("./index").LuaTable] & { readonly __tstlMultiReturn: true }
  function RegisterBoneModifier(
    this: void,
    key: import("./index").LuaKey,
    boneModifier: (
      this: void,
      player: import("./index").Player,
      entity: import("./index").Entity,
      boneID: number,
      bone: import("./index").PhysObj,
      data: import("./index").LuaTable,
    ) => void,
  ): void
  function RegisterConstraint<A extends import("./index").LuaValue[]>(
    this: void,
    name: string,
    callback: (this: void, ...args: A) => import("./index").Entity | undefined | void,
    ...args: string[]
  ): void
  function RegisterEntityClass<A extends import("./index").LuaValue[]>(
    this: void,
    name: string,
    function_: (this: void, ...args: A) => import("./index").Entity | undefined | void,
    ...args: string[]
  ): void
  function RegisterEntityModifier(
    this: void,
    name: string,
    func: (
      this: void,
      player: import("./index").Player,
      entity: import("./index").Entity,
      data: import("./index").LuaTable,
    ) => void,
  ): void
  /** @server */
  function RemoveMapCreatedEntities(this: void): void
  function SetLocalAng(this: void, v: import("./index").Angle): void
  function SetLocalPos(this: void, v: import("./index").Vector): void
  /** @server */
  function StoreBoneModifier(
    this: void,
    ent: import("./index").Entity,
    boneID: number,
    key: import("./index").LuaKey,
    data: import("./index").LuaTable,
  ): void
  /** @server */
  function StoreEntityModifier(
    this: void,
    entity: import("./index").Entity,
    name: string,
    data: import("./index").LuaTable,
  ): void
  /** @server */
  function WorkoutSize(
    this: void,
    Ents: import("./index").LuaTable,
  ): [import("./index").Vector, import("./index").Vector] & { readonly __tstlMultiReturn: true }
}

declare namespace game {
  function BuildAmmoTypes(this: void): import("./index").LuaTable
}

declare namespace util {
  /** @client */
  function IsPlayerSpeaking(
    this: void,
    entIndex: number,
  ): [boolean, number] & { readonly __tstlMultiReturn: true }

  namespace worldpicker {
    /** @client */
    function Finish(this: void, tr: import("./index").LuaTable): void
  }
}

/** @client */
declare function EyePos(this: void): import("./index").Vector
/** @client */
declare function EyeAngles(this: void): import("./index").Angle

declare namespace vgui {
  /** @client */
  function Create(
    this: void,
    className: "DImage",
    parent?: import("./index").Panel,
    name?: string,
  ): import("./index").DImage
  /** @client */
  function Create(
    this: void,
    className: "DProgress",
    parent?: import("./index").Panel,
    name?: string,
  ): import("./index").DProgress
}

declare namespace player_manager {
  function RegisterClass(this: void, name: string, definition: import("./index").PlayerClass, base?: string): void
  /** @server */
  function SetPlayerClass(this: void, player: import("./index").Player, name: string): void
  /** @server */
  function ClearPlayerClass(this: void, player: import("./index").Player): void
  function GetPlayerClass(this: void, player: import("./index").Player): string | undefined
  function GetPlayerClassTable(this: void, player: import("./index").Player): import("./index").PlayerClass | undefined
  /** @server */
  function OnPlayerSpawn(this: void, player: import("./index").Player, transition?: boolean): void
  function RunClass(this: void, player: import("./index").Player, method: string, ...args: import("./index").LuaValue[]): import("./index").LuaValue
  function AddValidModel(this: void, name: string, model: string, title?: string, category?: string): void
  function AddValidHands(this: void, name: string, model: string, skin?: number, body?: string, matchBodySkin?: boolean): void
  function RemoveValidModel(this: void, name: string): void
  function AllValidModels(this: void): Record<string, string>
  function GetAllPlayerModels(this: void): Record<string, { model: string; title: string; category: string }>
  function TranslatePlayerModel(this: void, name: string): string
  function TranslateToPlayerModelName(this: void, model: string): string
  function TranslatePlayerHands(this: void, name: string): import("./index").PlayerHands
}

declare namespace gamemode {
  function Get(this: void, name: "base"): {
    /** @server */
    PlayerSpawn(this: void, gm: typeof GAMEMODE, player: import("./index").Player, transition: boolean): void
  } | undefined
  function Get(this: void, name: string): typeof GM | undefined
  function Call(this: void, name: string, ...args: import("./index").LuaValue[]): import("./index").LuaValue
}
