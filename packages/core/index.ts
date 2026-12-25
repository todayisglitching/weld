/// <reference path="./native.d.ts" />

export interface GameColor {
  r: number; g: number; b: number; a: number
  /**
   * Returns hue, saturation and brightness as three Lua return values.
   * Destructure the result (`const [h, s, v] = color.ToHSV()`); it is a
   * multi-return, not an array and not a property-style getter.
   */
  ToHSV(): [number, number, number] & { readonly __tstlMultiReturn: unknown }
}

// A GMod getter can be read as a property or called as a method. Both forms
// lower to the native colon call (player.Nick -> player:Nick(), player.Nick()
// -> player:Nick()). The hidden __forge_* methods carry the native name for
// TypeScriptToLua via @customName; the compiler rewrites property reads to them.
export type Accessor<T> = T & (() => T)

export interface MaterialHandle {
  /** @forgeAccessor __forge_GetName */
  readonly GetName: Accessor<string>
  /** @customName GetName */
  __forge_GetName(): string
  /** @forgeAccessor __forge_IsError */
  readonly IsError: Accessor<boolean>
  /** @customName IsError */
  __forge_IsError(): boolean
}
/**
 * Minimal GMod VMatrix interface returned by `Entity:GetBoneMatrix`.
 * It models the documented helpers needed to read a bone transform; other
 * VMatrix operations are not modelled and can be added by declaration merging.
 */
export interface VMatrix {
  /** @forgeAccessor __forge_GetTranslation */
  readonly GetTranslation: Accessor<Vector>
  /** @customName GetTranslation */
  __forge_GetTranslation(): Vector
  /** @forgeAccessor __forge_GetAngles */
  readonly GetAngles: Accessor<Angle>
  /** @customName GetAngles */
  __forge_GetAngles(): Angle
  /** @forgeAccessor __forge_IsIdentity */
  readonly IsIdentity: Accessor<boolean>
  /** @customName IsIdentity */
  __forge_IsIdentity(): boolean
  /** @forgeAccessor __forge_GetInverse */
  readonly GetInverse: Accessor<VMatrix | undefined>
  /** @customName GetInverse */
  __forge_GetInverse(): VMatrix | undefined
  /** Read a 1-based row/column element of the 4x4 matrix. */
  GetField(row: number, column: number): number
  SetTranslation(translation: Vector): void
}
export interface Vector {
  x: number; y: number; z: number
  Distance(other: Vector): number
  /** Dot product. Non-deprecated replacement for DotProduct. */
  Dot(otherVector: Vector): number
  /** @deprecated Use Dot. */
  DotProduct(otherVector: Vector): number
  Cross(otherVector: Vector): Vector
  /** Mutates this vector in place. */
  Add(vector: Vector): void
  /** Mutates this vector in place. */
  Sub(vector: Vector): void
  /** Mutates this vector in place. Accepts a scalar, another vector or a matrix. */
  Mul(multiplier: number | Vector | VMatrix): void
  /** Mutates this vector in place. */
  Div(divisor: number): void
  /** Normalizes this vector in place; use GetNormalized for a new vector. */
  Normalize(): void
  /** Sets all components to zero in place. */
  Zero(): void
  /** @forgeAccessor __forge_Length */
  readonly Length: Accessor<number>
  /** @customName Length */
  __forge_Length(): number
  /** @forgeAccessor __forge_LengthSqr */
  readonly LengthSqr: Accessor<number>
  /** @customName LengthSqr */
  __forge_LengthSqr(): number
  /** @forgeAccessor __forge_Length2D */
  readonly Length2D: Accessor<number>
  /** @customName Length2D */
  __forge_Length2D(): number
  /** @forgeAccessor __forge_Length2DSqr */
  readonly Length2DSqr: Accessor<number>
  /** @customName Length2DSqr */
  __forge_Length2DSqr(): number
  /** @forgeAccessor __forge_IsZero */
  readonly IsZero: Accessor<boolean>
  /** @customName IsZero */
  __forge_IsZero(): boolean
  /** @forgeAccessor __forge_GetNormalized */
  readonly GetNormalized: Accessor<Vector>
  /** @customName GetNormalized */
  __forge_GetNormalized(): Vector
  /** @forgeAccessor __forge_Angle */
  readonly Angle: Accessor<Angle>
  /** @customName Angle */
  __forge_Angle(): Angle
}
export interface Angle {
  p: number; y: number; r: number
  /** Mutates this angle in place. */
  Add(angle: Angle): void
  /** Mutates this angle in place. */
  Sub(angle: Angle): void
  /** Mutates this angle in place. */
  Mul(scalar: number): void
  /** Mutates this angle in place. */
  Div(scalar: number): void
  /** Normalizes this angle in place. */
  Normalize(): void
  /** Sets all fields to zero in place. */
  Zero(): void
  /** Rotates this angle in place around the given axis. */
  RotateAroundAxis(axis: Vector, rotation: number): void
  /** @forgeAccessor __forge_IsZero */
  readonly IsZero: Accessor<boolean>
  /** @customName IsZero */
  __forge_IsZero(): boolean
  /** @forgeAccessor __forge_Forward */
  readonly Forward: Accessor<Vector>
  /** @customName Forward */
  __forge_Forward(): Vector
  /** @forgeAccessor __forge_Right */
  readonly Right: Accessor<Vector>
  /** @customName Right */
  __forge_Right(): Vector
  /** @forgeAccessor __forge_Up */
  readonly Up: Accessor<Vector>
  /** @customName Up */
  __forge_Up(): Vector
}
export interface Entity {
  /** @forgeAccessor __forge_IsValid */
  readonly IsValid: Accessor<boolean>
  /** @customName IsValid */
  __forge_IsValid(): boolean
  /** @forgeAccessor __forge_EntIndex */
  readonly EntIndex: Accessor<number>
  /** @customName EntIndex */
  __forge_EntIndex(): number
  /** @forgeAccessor __forge_GetClass */
  readonly GetClass: Accessor<string>
  /** @customName GetClass */
  __forge_GetClass(): string
  /** @forgeAccessor __forge_Health */
  readonly Health: Accessor<number>
  /** @customName Health */
  __forge_Health(): number
  /** @forgeAccessor __forge_GetMaxHealth */
  readonly GetMaxHealth: Accessor<number>
  /** @customName GetMaxHealth */
  __forge_GetMaxHealth(): number
  /** @forgeAccessor __forge_GetPos */
  readonly GetPos: Accessor<Vector>
  /** @customName GetPos */
  __forge_GetPos(): Vector
  /** @forgeAccessor __forge_GetAngles */
  readonly GetAngles: Accessor<Angle>
  /** @customName GetAngles */
  __forge_GetAngles(): Angle
  /** @forgeAccessor __forge_GetModel */
  readonly GetModel: Accessor<string | undefined>
  /** @customName GetModel */
  __forge_GetModel(): string | undefined
  /** @forgeAccessor __forge_GetModelScale */
  readonly GetModelScale: Accessor<number>
  /** @customName GetModelScale */
  __forge_GetModelScale(): number
  /** @forgeAccessor __forge_GetColor */
  readonly GetColor: Accessor<GameColor>
  /** @customName GetColor */
  __forge_GetColor(): GameColor
  /** @forgeAccessor __forge_GetMaterial */
  readonly GetMaterial: Accessor<string>
  /** @customName GetMaterial */
  __forge_GetMaterial(): string
  /** @forgeAccessor __forge_GetCollisionGroup */
  readonly GetCollisionGroup: Accessor<number>
  /** @customName GetCollisionGroup */
  __forge_GetCollisionGroup(): number
  /** @forgeAccessor __forge_GetSolid */
  readonly GetSolid: Accessor<number>
  /** @customName GetSolid */
  __forge_GetSolid(): number
  /** @forgeAccessor __forge_GetGravity */
  readonly GetGravity: Accessor<number>
  /** @customName GetGravity */
  __forge_GetGravity(): number
  /** @forgeAccessor __forge_GetVelocity */
  readonly GetVelocity: Accessor<Vector>
  /** @customName GetVelocity */
  __forge_GetVelocity(): Vector
  /** @forgeAccessor __forge_GetMoveType */
  readonly GetMoveType: Accessor<number>
  /** @customName GetMoveType */
  __forge_GetMoveType(): number
  /** @forgeAccessor __forge_GetParent */
  readonly GetParent: Accessor<Entity>
  /** @customName GetParent */
  __forge_GetParent(): Entity
  /** @forgeAccessor __forge_GetOwner */
  readonly GetOwner: Accessor<Entity>
  /** @customName GetOwner */
  __forge_GetOwner(): Entity
  /** @forgeAccessor __forge_GetPhysicsObject */
  readonly GetPhysicsObject: Accessor<PhysObj>
  /** @customName GetPhysicsObject */
  __forge_GetPhysicsObject(): PhysObj
  /** @forgeAccessor __forge_GetPhysicsObjectCount */
  readonly GetPhysicsObjectCount: Accessor<number>
  /** @customName GetPhysicsObjectCount */
  __forge_GetPhysicsObjectCount(): number
  /** @forgeAccessor __forge_WorldSpaceCenter */
  readonly WorldSpaceCenter: Accessor<Vector>
  /** @customName WorldSpaceCenter */
  __forge_WorldSpaceCenter(): Vector
  /** @forgeAccessor __forge_EyeAngles */
  readonly EyeAngles: Accessor<Angle>
  /** @customName EyeAngles */
  __forge_EyeAngles(): Angle
  /** @forgeAccessor __forge_EyePos */
  readonly EyePos: Accessor<Vector>
  /** @customName EyePos */
  __forge_EyePos(): Vector
  IsPlayer(): this is Player
  /** @server */
  SetHealth(hp: number): void
  /** @server */
  SetPos(pos: Vector): void
  SetModel(modelName: string): void
  SetModelScale(scale: number, deltaTime?: number): void
  SetColor(color: GameColor): void
  SetMaterial(materialName: string): void
  SetNoDraw(shouldNotDraw: boolean): void
  SetCollisionGroup(group: number): void
  SetSolid(solidType: number): void
  SetGravity(multiplier: number): void
  SetVelocity(velocity: Vector): void
  SetAngles(angles: Angle): void
  /** Setting the parent to undefined clears the parent. */
  SetParent(parent: Entity | undefined, attachmentOrBoneId?: number): void
  SetOwner(owner: Entity): void
  SetMoveType(movetype: number): void
  GetNWString(key: string, fallback?: string): string
  SetNWString(key: string, value: string): void
  GetNWInt(key: string, fallback?: number): number
  SetNWInt(key: string, value: number): void
  GetNWFloat(key: string, fallback?: number): number
  SetNWFloat(key: string, value: number): void
  GetNWBool(key: string, fallback?: boolean): boolean
  SetNWBool(key: string, value: boolean): void
  GetNWEntity(key: string, fallback?: Entity): Entity
  SetNWEntity(key: string, value: Entity): void
  GetNWVector(key: string, fallback?: Vector): Vector
  SetNWVector(key: string, value: Vector): void
  /** @server */
  SetMaxHealth(maxhealth: number): void
  /** @server */
  TakeDamage(damageAmount: number, attacker: Entity, inflictor: Entity): void
  LookupBone(boneName: string): number | undefined
  /**
   * Returns the bone position and angle as two Lua return values.
   * Destructure the result (`const [pos, ang] = ent.GetBonePosition(0)`); it
   * cannot be used as a property-style getter because it is a multi-return.
   */
  GetBonePosition(boneIndex: number): [Vector, Angle] & { readonly __tstlMultiReturn: unknown }
  GetBoneMatrix(boneID: number): VMatrix
  /** @client */
  SetBonePosition(bone: number, pos: Vector, ang: Angle): void
  /** @forgeGet __forge_Health */
  readonly health: number
}
export interface Weapon extends Entity {
  /** @forgeAccessor __forge_Clip1 */
  readonly Clip1: Accessor<number>
  /** @customName Clip1 */
  __forge_Clip1(): number
  /** @forgeAccessor __forge_Clip2 */
  readonly Clip2: Accessor<number>
  /** @customName Clip2 */
  __forge_Clip2(): number
  /** @forgeAccessor __forge_GetPrimaryAmmoType */
  readonly GetPrimaryAmmoType: Accessor<number>
  /** @customName GetPrimaryAmmoType */
  __forge_GetPrimaryAmmoType(): number
  /** @forgeAccessor __forge_GetMaxClip1 */
  readonly GetMaxClip1: Accessor<number>
  /** @customName GetMaxClip1 */
  __forge_GetMaxClip1(): number
  /** @forgeAccessor __forge_GetPrintName */
  readonly GetPrintName: Accessor<string>
  /** @customName GetPrintName */
  __forge_GetPrintName(): string
  /** @forgeAccessor __forge_GetHoldType */
  readonly GetHoldType: Accessor<string>
  /** @customName GetHoldType */
  __forge_GetHoldType(): string
  /** @forgeAccessor __forge_GetNextPrimaryFire */
  readonly GetNextPrimaryFire: Accessor<number>
  /** @customName GetNextPrimaryFire */
  __forge_GetNextPrimaryFire(): number
  /** @forgeAccessor __forge_GetNextSecondaryFire */
  readonly GetNextSecondaryFire: Accessor<number>
  /** @customName GetNextSecondaryFire */
  __forge_GetNextSecondaryFire(): number
  /** @forgeAccessor __forge_GetSecondaryAmmoType */
  readonly GetSecondaryAmmoType: Accessor<number>
  /** @customName GetSecondaryAmmoType */
  __forge_GetSecondaryAmmoType(): number
  /** @forgeAccessor __forge_GetMaxClip2 */
  readonly GetMaxClip2: Accessor<number>
  /** @customName GetMaxClip2 */
  __forge_GetMaxClip2(): number
  SetHoldType(name: string): void
  SetNextPrimaryFire(time: number): void
  SetNextSecondaryFire(time: number): void
  SetClip1(ammo: number): void
  SetClip2(ammo: number): void
  SendWeaponAnim(act: number): void
  PrimaryAttack(): void
  SecondaryAttack(): void
}
export interface Player extends Entity {
  /** @forgeAccessor __forge_Nick */
  readonly Nick: Accessor<string>
  /** @customName Nick */
  __forge_Nick(): string
  /** @forgeAccessor __forge_SteamID64 */
  readonly SteamID64: Accessor<string>
  /** @customName SteamID64 */
  __forge_SteamID64(): string
  /** @forgeAccessor __forge_Alive */
  readonly Alive: Accessor<boolean>
  /** @customName Alive */
  __forge_Alive(): boolean
  /** @forgeAccessor __forge_Armor */
  readonly Armor: Accessor<number>
  /** @customName Armor */
  __forge_Armor(): number
  /** @forgeAccessor __forge_GetMaxArmor */
  readonly GetMaxArmor: Accessor<number>
  /** @customName GetMaxArmor */
  __forge_GetMaxArmor(): number
  /** @forgeAccessor __forge_GetActiveWeapon */
  readonly GetActiveWeapon: Accessor<Weapon>
  /** @customName GetActiveWeapon */
  __forge_GetActiveWeapon(): Weapon
  /** @forgeAccessor __forge_Team */
  readonly Team: Accessor<number>
  /** @customName Team */
  __forge_Team(): number
  /** @forgeAccessor __forge_IsAdmin */
  readonly IsAdmin: Accessor<boolean>
  /** @customName IsAdmin */
  __forge_IsAdmin(): boolean
  /** @forgeAccessor __forge_IsSuperAdmin */
  readonly IsSuperAdmin: Accessor<boolean>
  /** @customName IsSuperAdmin */
  __forge_IsSuperAdmin(): boolean
  /** @forgeAccessor __forge_IsBot */
  readonly IsBot: Accessor<boolean>
  /** @customName IsBot */
  __forge_IsBot(): boolean
  /**
   * @server
   * @forgeAccessor __forge_IsConnected
   */
  readonly IsConnected: Accessor<boolean>
  /**
   * @server
   * @customName IsConnected
   */
  __forge_IsConnected(): boolean
  /**
   * @server
   * @forgeAccessor __forge_IsTimingOut
   */
  readonly IsTimingOut: Accessor<boolean>
  /**
   * @server
   * @customName IsTimingOut
   */
  __forge_IsTimingOut(): boolean
  /** @forgeAccessor __forge_UserID */
  readonly UserID: Accessor<number>
  /** @customName UserID */
  __forge_UserID(): number
  /** @forgeAccessor __forge_SteamID */
  readonly SteamID: Accessor<string>
  /** @customName SteamID */
  __forge_SteamID(): string
  /** @forgeAccessor __forge_Ping */
  readonly Ping: Accessor<number>
  /** @customName Ping */
  __forge_Ping(): number
  /**
   * @server
   * @forgeAccessor __forge_TimeConnected
   */
  readonly TimeConnected: Accessor<number>
  /**
   * @server
   * @customName TimeConnected
   */
  __forge_TimeConnected(): number
  /** @forgeAccessor __forge_GetEyeTrace */
  readonly GetEyeTrace: Accessor<TraceResult>
  /** @customName GetEyeTrace */
  __forge_GetEyeTrace(): TraceResult
  /** @forgeAccessor __forge_GetEyeTraceNoCursor */
  readonly GetEyeTraceNoCursor: Accessor<TraceResult>
  /** @customName GetEyeTraceNoCursor */
  __forge_GetEyeTraceNoCursor(): TraceResult
  /** @forgeAccessor __forge_GetAimVector */
  readonly GetAimVector: Accessor<Vector>
  /** @customName GetAimVector */
  __forge_GetAimVector(): Vector
  /** @forgeAccessor __forge_GetFOV */
  readonly GetFOV: Accessor<number>
  /** @customName GetFOV */
  __forge_GetFOV(): number
  /** @forgeAccessor __forge_IsFrozen */
  readonly IsFrozen: Accessor<boolean>
  /** @customName IsFrozen */
  __forge_IsFrozen(): boolean
  /** @forgeAccessor __forge_GetUserGroup */
  readonly GetUserGroup: Accessor<string>
  /** @customName GetUserGroup */
  __forge_GetUserGroup(): string
  /** @forgeAccessor __forge_GetWalkSpeed */
  readonly GetWalkSpeed: Accessor<number>
  /** @customName GetWalkSpeed */
  __forge_GetWalkSpeed(): number
  /** @forgeAccessor __forge_GetRunSpeed */
  readonly GetRunSpeed: Accessor<number>
  /** @customName GetRunSpeed */
  __forge_GetRunSpeed(): number
  /** @forgeAccessor __forge_GetCrouchedWalkSpeed */
  readonly GetCrouchedWalkSpeed: Accessor<number>
  /** @customName GetCrouchedWalkSpeed */
  __forge_GetCrouchedWalkSpeed(): number
  /** @forgeAccessor __forge_GetMaxSpeed */
  readonly GetMaxSpeed: Accessor<number>
  /** @customName GetMaxSpeed */
  __forge_GetMaxSpeed(): number
  /** @forgeAccessor __forge_GetJumpPower */
  readonly GetJumpPower: Accessor<number>
  /** @customName GetJumpPower */
  __forge_GetJumpPower(): number
  /** @forgeAccessor __forge_GetObserverMode */
  readonly GetObserverMode: Accessor<number>
  /** @customName GetObserverMode */
  __forge_GetObserverMode(): number
  /** @forgeAccessor __forge_GetWeapons */
  readonly GetWeapons: Accessor<Weapon[]>
  /** @customName GetWeapons */
  __forge_GetWeapons(): Weapon[]
  /** @forgeAccessor __forge_GetHands */
  readonly GetHands: Accessor<Entity>
  /** @customName GetHands */
  __forge_GetHands(): Entity
  HasWeapon(id: string): boolean
  GetAmmoCount(ammo: number | string): number
  /** @server */
  Give(id: string, noAmmo?: boolean): Weapon | undefined
  /** @server */
  StripWeapons(): void
  /** @server */
  SetArmor(value: number): void
  ChatPrint(message: string): void
  /** @forgeCall ChatPrint */
  chat(message: string): void
  /** @server */
  SetTeam(team: number): void
  /** @server */
  Kill(): void
  /** @server */
  KillSilent(): void
  /** @server */
  Freeze(frozen: boolean): void
  SetWalkSpeed(walkSpeed: number): void
  SetRunSpeed(runSpeed: number): void
  SetJumpPower(jumpPower: number): void
  /** @server */
  GiveAmmo(amount: number, type: string | number, hidePopup?: boolean): number
  RemoveAmmo(ammoCount: number, ammoName: string | number): void
  GetWeapon(className: string): Weapon
  /** @server */
  SetActiveWeapon(weapon: Weapon): void
  SetFOV(fov: number, time?: number, requester?: Entity): void
  AllowFlashlight(canFlashlight: boolean): void
  SetCrouchedWalkSpeed(speed: number): void
  SetMaxSpeed(walkSpeed: number): void
  /** @server */
  SetUserGroup(groupName: string): void
  IsUserGroup(groupName: string): boolean
  SetObserverMode(mode: number): void
  /** @server */
  Spectate(mode: number): void
  SetEyeAngles(angle: Angle): void
  GetViewModel(index?: number): Entity
  SetHands(hands: Entity): void
  GetInfo(convarName: string): string
  GetInfoNum(cVarName: string, defaultValue?: number): number
  /** Persistent, SQL-backed value for this player's SteamID64. Returns undefined when missing. */
  GetPData(key: string): string | undefined
  /** Persistent value with a fallback when the key does not exist. */
  GetPData<T>(key: string, defaultValue: T): string | T
  SetPData(key: string, value: string | number | boolean): boolean
  RemovePData(key: string): boolean
}

// Returning a value from a GMod hook short-circuits the hook chain.
// Strict void|undefined disallows accidental return of a game object.
type Passive = void | undefined
/**
 * A tuple of return values for a GMod hook whose engine signature has more
 * than one return value. Build it with `multi(...)`; Forge registers a wrapper
 * that unpacks it into separate Lua return values. It is not a Lua table in
 * the engine ABI.
 */
export type HookMultiReturn<T extends unknown[]> = T & { readonly __forgeMultiReturn: number }
/**
 * Returns multiple values from a multi-return GM hook handler:
 * `return multi(activity, sequence)`. Returning nothing remains passive.
 */
export function multi<T extends unknown[]>(...values: T): HookMultiReturn<T> {
  const result = values as HookMultiReturn<T>
  const marker = result as {__forgeMultiReturn: number}
  marker.__forgeMultiReturn = values.length
  return result
}
/** Plain Lua table with unmodelled structure. */
export type LuaTable = Record<string, unknown>

/** Camera data accepted/returned by CalcView and CalcVehicleView. */
export interface CamData {
  origin: Vector
  angles: Angle
  fov: number
  znear?: number
  zfar?: number
  drawviewer?: boolean
  ortho?: { left: number; right: number; top: number; bottom: number }
}

/** Trace result table returned by util.TraceLine/ util.TraceHull. */
export interface TraceResult {
  Entity: Entity
  Fraction: number
  FractionLeftSolid: number
  Hit: boolean
  HitBox: number
  HitGroup: number
  HitNoDraw: boolean
  HitNonWorld: boolean
  HitNormal: Vector
  HitPos: Vector
  HitSky: boolean
  HitTexture: string
  HitWorld: boolean
  MatType: number
  Normal: Vector
  PhysicsBone: number
  StartPos: Vector
  SurfaceProps: number
  StartSolid: boolean
  AllSolid: boolean
  SurfaceFlags: number
  DispFlags: number
  Contents: number
  HitBoxBone: number
}

export type FileSearchPath = "GAME" | "DATA" | "MOD"
export type FileSort = "nameasc" | "namedesc" | "dateasc" | "datedesc"

export interface ConVar {
  GetName(): string
  GetString(): string
  GetInt(): number
  GetFloat(): number
  GetBool(): boolean
  GetDefault(): string
  GetMin(): number
  GetMax(): number
  GetHelpText(): string
  GetFlags(): number
  SetString(value: string): void
  SetInt(value: number): void
  SetFloat(value: number): void
  SetBool(value: boolean): void
}

/** Input for util.TraceLine, util.TraceHull and their entity variants. */
export interface TraceInput {
  start: Vector
  endpos: Vector
  mask?: number
  filter?: Entity | Player | Entity[]
  collisiongroup?: number
  ignoreworld?: boolean
  output?: TraceResult
}

/** Hull trace input; also used by util.TraceEntityHull. */
export interface HullTraceInput extends TraceInput {
  mins: Vector
  maxs: Vector
}

/** Entry for sound.Add (the table form the engine expects). */
export interface SoundInfo {
  name: string
  sound: string | string[]
  channel?: number
  level?: number
  volume?: number | number[]
  pitch?: number | number[]
  pitchstart?: number
  pitchend?: number
}

/** A streaming sound returned by sound.PlayFile (client-only). */
export interface SoundChannel {
  IsValid(): boolean
  IsPlaying(): boolean
  Play(): void
  Stop(): void
  Pause(): void
  SetVolume(volume: number): void
  GetVolume(): number
  SetTime(time: number): void
  GetTime(): number
  GetLength(): number
  SetPos(position: Vector, direction?: Vector): void
  GetPos(): Vector
  SetPitch(pitch: number): void
  GetPitch(): number
  EnableLooping(enable: boolean): void
  Set3DFadeDistance(min: number, max: number): void
}

export interface BulletCallbackResult { effects?: boolean; damage?: boolean }
/** Bullet data passed to EntityFireBullets. */
export interface Bullet {
  Attacker: Entity
  Inflictor?: Entity
  Callback?: (this: void, attacker: Entity, tr: TraceResult, dmgInfo: CTakeDamageInfo) => BulletCallbackResult | undefined
  Damage: number
  Force: number
  Distance: number
  HullSize: number
  Num: number
  Tracer: number
  TracerName: string
  AmmoType: string
  Dir: Vector
  Spread: Vector
  Src: Vector
  IgnoreEntity?: Entity
}
/** Fired bullet data passed to PostEntityFireBullets. */
export interface FiredBullet {
  AmmoType: string
  Attacker: Entity
  Damage: number
  Force: number
  Tracer: number
  Trace: TraceResult
}
/** Sound data passed to EntityEmitSound. */
export interface EmitSoundInfo {
  SoundName: string
  OriginalSoundName: string
  SoundTime: number
  DSP: number
  SoundLevel: number
  Pitch: number
  Flags: number
  Channel: number
  Volume: number
  Entity: Entity
  Pos: Vector
}
export interface CTakeDamageInfo {
  GetDamage(): number
  SetDamage(damage: number): void
  GetAttacker(): Entity
  GetInflictor(): Entity
  GetAmmoType(): number
  SetAmmoType(ammoType: number): void
  ScaleDamage(scale: number): void
  IsExplosionDamage(): boolean
  IsBulletDamage(): boolean
  GetDamageType(): number
  SetDamageType(type: number): void
  IsDamageType(dmgType: number): boolean
  /** @forgeAccessor __forge_GetDamageCustom */
  readonly GetDamageCustom: Accessor<number>
  /** @customName GetDamageCustom */
  __forge_GetDamageCustom(): number
  SetDamageCustom(DamageType: number): void
  /** @forgeAccessor __forge_GetDamageForce */
  readonly GetDamageForce: Accessor<Vector>
  /** @customName GetDamageForce */
  __forge_GetDamageForce(): Vector
  SetDamageForce(force: Vector): void
  /** @forgeAccessor __forge_GetDamagePosition */
  readonly GetDamagePosition: Accessor<Vector>
  /** @customName GetDamagePosition */
  __forge_GetDamagePosition(): Vector
  SetDamagePosition(pos: Vector): void
  /** @forgeAccessor __forge_GetReportedPosition */
  readonly GetReportedPosition: Accessor<Vector>
  /** @customName GetReportedPosition */
  __forge_GetReportedPosition(): Vector
  SetReportedPosition(pos: Vector): void
  /** @forgeAccessor __forge_GetMaxDamage */
  readonly GetMaxDamage: Accessor<number>
  /** @customName GetMaxDamage */
  __forge_GetMaxDamage(): number
  SetMaxDamage(maxDamage: number): void
  /** @forgeAccessor __forge_GetWeapon */
  readonly GetWeapon: Accessor<Entity>
  /** @customName GetWeapon */
  __forge_GetWeapon(): Entity
  SetWeapon(weapon: Entity): void
  /** @forgeAccessor __forge_IsFallDamage */
  readonly IsFallDamage: Accessor<boolean>
  /** @customName IsFallDamage */
  __forge_IsFallDamage(): boolean
}
export interface CUserCmd {
  GetButtons(): number
  SetButtons(buttons: number): void
  GetViewAngles(): Angle
  SetViewAngles(viewAngle: Angle): void
  GetForwardMove(): number
  SetForwardMove(speed: number): void
  GetSideMove(): number
  SetSideMove(speed: number): void
  GetUpMove(): number
  SetUpMove(speed: number): void
  GetImpulse(): number
  SetImpulse(impulse: number): void
  IsForced(): boolean
  ClearMovement(): void
  /** @forgeAccessor __forge_GetMouseX */
  readonly GetMouseX: Accessor<number>
  /** @customName GetMouseX */
  __forge_GetMouseX(): number
  SetMouseX(speed: number): void
  /** @forgeAccessor __forge_GetMouseY */
  readonly GetMouseY: Accessor<number>
  /** @customName GetMouseY */
  __forge_GetMouseY(): number
  SetMouseY(speed: number): void
}
export interface CMoveData {
  GetForwardSpeed(): number
  SetForwardSpeed(speed: number): void
  GetSideSpeed(): number
  SetSideSpeed(speed: number): void
  GetUpSpeed(): number
  SetUpSpeed(speed: number): void
  GetMaxSpeed(): number
  SetMaxSpeed(maxSpeed: number): void
  GetVelocity(): Vector
  SetVelocity(velocity: Vector): void
  GetOrigin(): Vector
  SetOrigin(pos: Vector): void
  GetAngles(): Angle
  SetAngles(ang: Angle): void
  /** @forgeAccessor __forge_GetOldAngles */
  readonly GetOldAngles: Accessor<Angle>
  /** @customName GetOldAngles */
  __forge_GetOldAngles(): Angle
  SetOldAngles(aimAng: Angle): void
  /** @forgeAccessor __forge_GetButtons */
  readonly GetButtons: Accessor<number>
  /** @customName GetButtons */
  __forge_GetButtons(): number
  SetButtons(buttons: number): void
  /** @forgeAccessor __forge_GetMoveAngles */
  readonly GetMoveAngles: Accessor<Angle>
  /** @customName GetMoveAngles */
  __forge_GetMoveAngles(): Angle
  SetMoveAngles(dir: Angle): void
}
export interface PhysObj {
  GetVelocity(): Vector
  SetVelocity(velocity: Vector): void
  AddVelocity(velocity: Vector): void
  ApplyForceCenter(impulse: Vector): void
  GetMass(): number
  GetPos(): Vector
  SetPos(position: Vector, teleport?: boolean): void
  IsGravityEnabled(): boolean
  EnableGravity(enable: boolean): void
  IsAsleep(): boolean
  Wake(): void
  /** @forgeAccessor __forge_GetAngles */
  readonly GetAngles: Accessor<Angle>
  /** @customName GetAngles */
  __forge_GetAngles(): Angle
  SetAngles(angles: Angle): void
  /** @forgeAccessor __forge_GetAngleVelocity */
  readonly GetAngleVelocity: Accessor<Vector>
  /** @customName GetAngleVelocity */
  __forge_GetAngleVelocity(): Vector
  SetAngleVelocity(angularVelocity: Vector): void
  AddAngleVelocity(angularVelocity: Vector): void
  /** @forgeAccessor __forge_GetMassCenter */
  readonly GetMassCenter: Accessor<Vector>
  /** @customName GetMassCenter */
  __forge_GetMassCenter(): Vector
  ApplyForceOffset(impulse: Vector, position: Vector): void
  ApplyTorqueCenter(angularImpulse: Vector): void
  /** @forgeAccessor __forge_GetEnergy */
  readonly GetEnergy: Accessor<number>
  /** @customName GetEnergy */
  __forge_GetEnergy(): number
  /**
   * Returns linear and angular damping as two Lua return values.
   * Destructure the result (`const [linear, angular] = phys.GetDamping()`).
   */
  GetDamping(): [number, number] & { readonly __tstlMultiReturn: unknown }
  SetDamping(linearDamping: number, angularDamping: number): void
  /** @forgeAccessor __forge_GetMaterial */
  readonly GetMaterial: Accessor<string>
  /** @customName GetMaterial */
  __forge_GetMaterial(): string
  SetMaterial(materialName: string): void
  SetMass(mass: number): void
}
export interface CRecipientFilter {
  AddPlayer(Player: Player): void
  AddAllPlayers(): void
  RemovePlayer(Player: Player): void
  GetPlayers(): Player[]
  /** @server */
  AddPAS(pos: Vector): void
  /** @server */
  AddPVS(Position: Vector): void
  /** @server */
  AddPlayers(input: CRecipientFilter | Player[]): void
  /** @server */
  RemoveAllPlayers(): void
  /**
   * @server
   * @forgeAccessor __forge_GetCount
   */
  readonly GetCount: Accessor<number>
  /**
   * @server
   * @customName GetCount
   */
  __forge_GetCount(): number
}
export interface Vehicle extends Entity {
  /** @forgeAccessor __forge_GetDriver */
  readonly GetDriver: Accessor<Entity>
  /** @customName GetDriver */
  __forge_GetDriver(): Entity
  GetPassenger(passenger: number): Entity
  /** @forgeAccessor __forge_GetVehicleClass */
  readonly GetVehicleClass: Accessor<string>
  /** @customName GetVehicleClass */
  __forge_GetVehicleClass(): string
  SetVehicleClass(className: string): void
  /**
   * @server
   * @forgeAccessor __forge_GetWheelCount
   */
  readonly GetWheelCount: Accessor<number>
  /**
   * @server
   * @customName GetWheelCount
   */
  __forge_GetWheelCount(): number
}
export interface NPC extends Entity {
  /**
   * @server
   * @forgeAccessor __forge_GetNPCState
   */
  readonly GetNPCState: Accessor<number>
  /**
   * @server
   * @customName GetNPCState
   */
  __forge_GetNPCState(): number
  /** @server */
  SetNPCState(state: number): void
  /**
   * @server
   * @forgeAccessor __forge_GetTarget
   */
  readonly GetTarget: Accessor<Entity>
  /**
   * @server
   * @customName GetTarget
   */
  __forge_GetTarget(): Entity
  /** @server */
  SetTarget(entity: Entity): void
  /**
   * @server
   * @forgeAccessor __forge_GetEnemy
   */
  readonly GetEnemy: Accessor<NPC>
  /**
   * @server
   * @customName GetEnemy
   */
  __forge_GetEnemy(): NPC
  /** @server */
  SetEnemy(enemy: Entity, newenemy: boolean): void
  /**
   * @server
   * @forgeAccessor __forge_GetSquad
   */
  readonly GetSquad: Accessor<string>
  /**
   * @server
   * @customName GetSquad
   */
  __forge_GetSquad(): string
  /** @server */
  SetSquad(name?: string): void
  /**
   * @server
   * @forgeAccessor __forge_GetActivity
   */
  readonly GetActivity: Accessor<number>
  /**
   * @server
   * @customName GetActivity
   */
  __forge_GetActivity(): number
  /**
   * @server
   * @forgeAccessor __forge_GetMovementActivity
   */
  readonly GetMovementActivity: Accessor<number>
  /**
   * @server
   * @customName GetMovementActivity
   */
  __forge_GetMovementActivity(): number
  /** @server */
  SetMovementActivity(activity: number): void
  /** @server */
  SetSchedule(schedule: number): void
}
export interface Panel {
  IsValid(): boolean
  Remove(): void
  GetParent(): Panel | undefined
  GetName(): string
  /** @client */
  SetParent(parent: Panel): void
  /** @client */
  SetVisible(visible: boolean): void
  /**
   * @client
   * @forgeAccessor __forge_IsVisible
   */
  readonly IsVisible: Accessor<boolean>
  /**
   * @client
   * @customName IsVisible
   */
  __forge_IsVisible(): boolean
  /** @client */
  SetEnabled(enable: boolean): void
  /**
   * @client
   * @forgeAccessor __forge_IsEnabled
   */
  readonly IsEnabled: Accessor<boolean>
  /**
   * @client
   * @customName IsEnabled
   */
  __forge_IsEnabled(): boolean
  /** @client */
  SetText(text: string): void
  /**
   * @client
   * @forgeAccessor __forge_GetText
   */
  readonly GetText: Accessor<string>
  /**
   * @client
   * @customName GetText
   */
  __forge_GetText(): string
  /**
   * @client
   * @forgeAccessor __forge_GetFont
   */
  readonly GetFont: Accessor<string>
  /**
   * @client
   * @customName GetFont
   */
  __forge_GetFont(): string
  /** @client */
  SetSize(width: number, height: number): void
  /**
   * @client
   * Returns width and height as two Lua return values.
   * Destructure the result (`const [width, height] = panel.GetSize()`).
   */
  GetSize(): [number, number] & { readonly __tstlMultiReturn: unknown }
  /** @client */
  SetPos(posX: number, posY: number): void
  /**
   * @client
   * Returns x and y relative to the parent as two Lua return values.
   * Destructure the result (`const [x, y] = panel.GetPos()`).
   */
  GetPos(): [number, number] & { readonly __tstlMultiReturn: unknown }
  /** @client */
  SetZPos(zIndex: number): void
  /**
   * @client
   * @forgeAccessor __forge_GetZPos
   */
  readonly GetZPos: Accessor<number>
  /**
   * @client
   * @customName GetZPos
   */
  __forge_GetZPos(): number
  /** @client */
  SetTooltip(str?: string): void
  /**
   * @client
   * @forgeAccessor __forge_GetTooltip
   */
  readonly GetTooltip: Accessor<string | undefined>
  /**
   * @client
   * @customName GetTooltip
   */
  __forge_GetTooltip(): string | undefined
  /** @client */
  SetMouseInputEnabled(mouseInput: boolean): void
  /**
   * @client
   * @forgeAccessor __forge_IsMouseInputEnabled
   */
  readonly IsMouseInputEnabled: Accessor<boolean>
  /**
   * @client
   * @customName IsMouseInputEnabled
   */
  __forge_IsMouseInputEnabled(): boolean
  /** @client */
  RequestFocus(): void
  /**
   * @client
   * @forgeAccessor __forge_HasFocus
   */
  readonly HasFocus: Accessor<boolean>
  /**
   * @client
   * @customName HasFocus
   */
  __forge_HasFocus(): boolean
  /** @client */
  MakePopup(): void
  /** @client */
  SizeToContents(): void
  /** @client */
  Dock(dock: number): void
  /** @client */
  DockMargin(left: number, top: number, right: number, bottom: number): void
  /** @client */
  DockPadding(left: number, top: number, right: number, bottom: number): void
  /** @client */
  InvalidateLayout(): void
  /** @client */
  SetBackgroundColor(color: GameColor): void
  /** @client */
  SetTextColor(color: GameColor): void
  /** @client */
  SetFont(font: string): void
  /** @client */
  SetCursor(cursor: string): void
  /** @client */
  SetAlpha(alpha: number): void
  /** @client */
  SetPaintBackgroundEnabled(enabled: boolean): void
  /** @client */
  SetKeyboardInputEnabled(enabled: boolean): void
}
export interface DPanel extends Panel {}
export interface DFrame extends Panel {
  /** @client */
  SetTitle(title: string): void
  /** @client */
  Center(): void
  /** @client */
  SetDraggable(draggable: boolean): void
  /** @client */
  SetSizable(sizable: boolean): void
}
export interface DLabel extends Panel {}
export interface DButton extends Panel {
  /** @client */
  DoClick(): void
  /** @client */
  SetIcon(icon: string): void
}
/** Engine panel table for vgui.Register. Use the exact engine method names. */
export interface PanelDefinition<P extends Panel = Panel> {
  Init?(this: P): void
  Paint?(this: P, width: number, height: number): void
  PerformLayout?(this: P, width: number, height: number): void
  Think?(this: P): void
  OnRemove?(this: P): void
  [name: string]: unknown
}

// 0.4: 262 single-return and 5 multi-return GMod hooks from the wiki snapshot.
// Multi-return hooks return a HookMultiReturn tuple built with multi(...); the
// compiler and Hooks.add register wrappers that unpack it into separate Lua
// return values. @client/@server/@menu tags are enforced by the compiler for
// @Hook, Hooks.add and hook.Add literal event names. @menu hooks run only in the
// main menu; hooks tagged both @client and @menu run in game and in the menu.
export interface HookMap {
  /** @server */
  AcceptInput: (this: void,
    ent: Entity,
    input: string,
    activator: Entity,
    caller: Entity,
    value: unknown,
  ) => boolean | Passive
  /** @client */
  AddDeathNotice: (this: void,
    attacker: string,
    attackerTeam: number,
    inflictor: string,
    victim: string,
    victimTeam: number,
    flags: number,
  ) => boolean | Passive
  /** @client */
  AdjustMouseSensitivity: (this: void, defaultSensitivity: number, localFOV: number, defaultFOV: number) => number | Passive
  /** @server */
  AllowPlayerPickup: (this: void, ply: Player, ent: Entity) => boolean | Passive
  CalcMainActivity: (this: void, ply: Player, vel: Vector) => HookMultiReturn<[number, number]> | Passive
  /** @client */
  CalcVehicleView: (this: void, veh: Vehicle, ply: Player, view: CamData) => CamData | Passive
  /** @client */
  CalcView: (this: void,
    ply: Player,
    origin: Vector,
    angles: Angle,
    fov: number,
    znear: number,
    zfar: number,
  ) => CamData | Passive
  /** @client */
  CalcViewModelView: (this: void,
    wep: Weapon,
    vm: Entity,
    oldPos: Vector,
    oldAng: Angle,
    pos: Vector,
    ang: Angle,
  ) => HookMultiReturn<[Vector, Angle]> | Passive
  /** @server */
  CanCreateUndo: (this: void, ply: Player, undo: LuaTable) => boolean | Passive
  /** @server */
  CanEditVariable: (this: void, ent: Entity, ply: Player, key: string, value: string, editor: LuaTable) => boolean | Passive
  /** @server */
  CanExitVehicle: (this: void, veh: Vehicle, ply: Player) => boolean | Passive
  /** @server */
  CanPlayerEnterVehicle: (this: void, player: Player, vehicle: Vehicle, role: number) => boolean | Passive
  /** @server */
  CanPlayerSuicide: (this: void, player: Player) => boolean | Passive
  /** @server */
  CanPlayerUnfreeze: (this: void, player: Player, entity: Entity, phys: PhysObj) => boolean | Passive
  CanProperty: (this: void, ply: Player, property: string, ent: Entity) => boolean | Passive
  /** @server */
  CanUndo: (this: void, ply: Player, undo: LuaTable) => boolean | Passive
  /** @menu */
  CaptureVideo: (this: void) => Passive
  /** @client */
  ChatText: (this: void, index: number, name: string, text: string, type: string) => boolean | Passive
  /** @client */
  ChatTextChanged: (this: void, text: string) => Passive
  /** @server */
  CheckPassword: (this: void,
    steamID64: string,
    ipAddress: string,
    svPassword: string,
    clPassword: string,
    name: string,
  ) => HookMultiReturn<[boolean, string]> | Passive
  ClientSignOnStateChanged: (this: void, userID: number, oldState: number, newState: number) => Passive
  /**
   * @client
   * @menu
   */
  CloseDermaMenus: (this: void) => Passive
  /** @client */
  CreateClientsideRagdoll: (this: void, entity: Entity, ragdoll: Entity) => Passive
  /** @server */
  CreateEntityRagdoll: (this: void, owner: Entity, ragdoll: Entity) => Passive
  /** @client */
  CreateMove: (this: void, cmd: CUserCmd) => boolean | Passive
  CreateTeams: (this: void) => Passive
  DoAnimationEvent: (this: void, ply: Player, event: number, data: number) => number | Passive
  /** @server */
  DoPlayerDeath: (this: void, ply: Player, attacker: Entity, dmg: CTakeDamageInfo) => Passive
  /** @client */
  DrawDeathNotice: (this: void, x: number, y: number) => Passive
  /** @client */
  DrawMonitors: (this: void) => Passive
  /**
   * @client
   * @menu
   */
  DrawOverlay: (this: void) => Passive
  /** @client */
  DrawPhysgunBeam: (this: void,
    ply: Player,
    physgun: Weapon,
    enabled: boolean,
    target: Entity,
    physBone: number,
    hitPos: Vector,
  ) => boolean | Passive
  EndEntityDriving: (this: void, ent: Entity, ply: Player) => Passive
  EntityEmitSound: (this: void, data: EmitSoundInfo) => boolean | Passive
  EntityFireBullets: (this: void, entity: Entity, data: Bullet) => boolean | Passive
  EntityKeyValue: (this: void, ent: Entity, key: string, value: string) => string | Passive
  EntityNetworkedVarChanged: (this: void, ent: Entity, name: string, oldval: unknown, newval: unknown) => Passive
  EntityRemoved: (this: void, ent: Entity, fullUpdate: boolean) => Passive
  /** @server */
  EntityTakeDamage: (this: void, target: Entity, dmg: CTakeDamageInfo) => boolean | Passive
  FindUseEntity: (this: void, ply: Player, defaultEnt: Entity) => Entity | Passive
  /** @client */
  FinishChat: (this: void) => Passive
  FinishMove: (this: void, ply: Player, mv: CMoveData) => boolean | Passive
  /** @client */
  ForceDermaSkin: (this: void) => string | Passive
  /** @client */
  GUIMouseDoublePressed: (this: void, mouseCode: number, aimVector: Vector) => Passive
  /** @client */
  GUIMousePressed: (this: void, mouseCode: number, aimVector: Vector) => Passive
  /** @client */
  GUIMouseReleased: (this: void, mouseCode: number, aimVector: Vector) => Passive
  GameContentChanged: (this: void) => Passive
  /** @server */
  GetDeathNoticeEntityName: (this: void, name: string | Entity) => string | Passive
  /** @server */
  GetFallDamage: (this: void, ply: Player, speed: number) => number | Passive
  GetGameDescription: (this: void) => string | Passive
  /** @client */
  GetMotionBlurValues: (this: void,
    horizontal: number,
    vertical: number,
    forward: number,
    rotational: number,
  ) => HookMultiReturn<[number, number, number, number]> | Passive
  /** @server */
  GetPreferredCarryAngles: (this: void, ent: Entity, ply: Player) => Angle | Passive
  /** @client */
  GetTeamColor: (this: void, ent: Entity) => GameColor | Passive
  /** @client */
  GetTeamNumColor: (this: void, team: number) => GameColor | Passive
  GrabEarAnimation: (this: void, ply: Player) => Passive
  /** @server */
  GravGunOnDropped: (this: void, ply: Player, ent: Entity) => Passive
  /** @server */
  GravGunOnPickedUp: (this: void, ply: Player, ent: Entity) => Passive
  /** @server */
  GravGunPickupAllowed: (this: void, ply: Player, ent: Entity) => boolean | Passive
  GravGunPunt: (this: void, ply: Player, ent: Entity) => boolean | Passive
  /** @client */
  HUDAmmoPickedUp: (this: void, itemName: string, amount: number) => Passive
  /** @client */
  HUDDrawPickupHistory: (this: void) => Passive
  /** @client */
  HUDDrawScoreBoard: (this: void) => Passive
  /** @client */
  HUDDrawTargetID: (this: void) => boolean | Passive
  /** @client */
  HUDItemPickedUp: (this: void, itemName: string) => Passive
  /** @client */
  HUDPaint: (this: void) => Passive
  /** @client */
  HUDPaintBackground: (this: void) => Passive
  /** @client */
  HUDShouldDraw: (this: void, name: string) => boolean | Passive
  /** @client */
  HUDWeaponPickedUp: (this: void, weapon: Weapon) => Passive
  /** @server */
  HandlePlayerArmorReduction: (this: void, ply: Player, dmginfo: CTakeDamageInfo) => Passive
  HandlePlayerDriving: (this: void, ply: Player) => boolean | Passive
  HandlePlayerDucking: (this: void, ply: Player, velocity: Vector) => boolean | Passive
  HandlePlayerJumping: (this: void, ply: Player, velocity: Vector) => boolean | Passive
  HandlePlayerLanding: (this: void, ply: Player, velocity: Vector, onGround: boolean) => boolean | Passive
  HandlePlayerNoClipping: (this: void, ply: Player, velocity: Vector) => boolean | Passive
  HandlePlayerSwimming: (this: void, ply: Player, velocity: Vector) => boolean | Passive
  HandlePlayerVaulting: (this: void, ply: Player, velocity: Vector) => boolean | Passive
  /** @client */
  HideTeam: (this: void) => Passive
  InitPostEntity: (this: void) => Passive
  Initialize: (this: void) => Passive
  /** @client */
  InputMouseApply: (this: void, cmd: CUserCmd, x: number, y: number, ang: Angle) => boolean | Passive
  /** @server */
  IsSpawnpointSuitable: (this: void, ply: Player, spawnpoint: Entity, makeSuitable: boolean) => boolean | Passive
  KeyPress: (this: void, ply: Player, key: number) => Passive
  KeyRelease: (this: void, ply: Player, key: number) => Passive
  /** @server */
  LoadGModSave: (this: void, data: string, map: string, timestamp: number) => Passive
  /** @menu */
  LoadGModSaveFailed: (this: void, reason: string, workshopid: string) => Passive
  /** @menu */
  MenuStart: (this: void) => Passive
  MouthMoveAnimation: (this: void, ply: Player) => Passive
  Move: (this: void, ply: Player, mv: CMoveData) => boolean | Passive
  /** @client */
  NeedsDepthPass: (this: void) => boolean | Passive
  /** @client */
  NetworkEntityCreated: (this: void, ent: Entity) => Passive
  /** @server */
  NetworkIDValidated: (this: void, name: string, steamID: string, ownerID: string) => Passive
  /** @client */
  NotifyShouldTransmit: (this: void, entity: Entity, shouldtransmit: boolean) => Passive
  /** @client */
  OnAchievementAchieved: (this: void, ply: Player, achievement: number) => Passive
  /** @client */
  OnChatTab: (this: void, text: string) => string | Passive
  /** @client */
  OnCleanup: (this: void, name: string) => boolean | Passive
  /** @server */
  OnClientLuaError: (this: void, error: string, ply: Player, stack: LuaTable, name: string) => Passive
  /** @client */
  OnCloseCaptionEmit: (this: void,
    soundScript: string,
    duration: number,
    fromPlayer: boolean,
    fullText: string,
  ) => boolean | Passive
  /** @client */
  OnContextMenuClose: (this: void) => Passive
  /** @client */
  OnContextMenuOpen: (this: void) => Passive
  OnCrazyPhysics: (this: void, ent: Entity, physobj: PhysObj) => Passive
  /** @server */
  OnDamagedByExplosion: (this: void, ply: Player, dmginfo: CTakeDamageInfo) => Passive
  OnEntityCreated: (this: void, entity: Entity) => Passive
  /** @server */
  OnEntityWaterLevelChanged: (this: void, entity: Entity, old: number, new_: number) => Passive
  OnGamemodeLoaded: (this: void) => Passive
  OnLuaError: (this: void, error: string, realm: string, stack: LuaTable, name: string, id: string) => Passive
  /** @server */
  OnNPCDropItem: (this: void, npc: NPC, item: Entity) => Passive
  /** @server */
  OnNPCKilled: (this: void, npc: NPC, attacker: Entity, inflictor: Entity) => Passive
  /** @menu */
  OnNotifyAddonConflict: (this: void, addon1: string, addon2: string, fileName: string) => Passive
  /** @menu */
  OnPauseMenuBlockedTooManyTimes: (this: void) => Passive
  /** @client */
  OnPauseMenuShow: (this: void) => boolean | Passive
  /** @menu */
  OnPermissionsChanged: (this: void) => Passive
  /** @server */
  OnPhysgunFreeze: (this: void, weapon: Entity, physobj: PhysObj, ent: Entity, ply: Player) => boolean | Passive
  /** @server */
  OnPhysgunPickup: (this: void, ply: Player, ent: Entity) => Passive
  /** @server */
  OnPhysgunReload: (this: void, physgun: Weapon, ply: Player) => boolean | Passive
  /** @server */
  OnPlayerChangedTeam: (this: void, ply: Player, oldTeam: number, newTeam: number) => Passive
  /** @client */
  OnPlayerChat: (this: void, ply: Player, text: string, teamChat: boolean, isDead: boolean) => boolean | Passive
  OnPlayerHitGround: (this: void, player: Entity, inWater: boolean, onFloater: boolean, speed: number) => boolean | Passive
  OnPlayerJump: (this: void, player: Entity, speed: number) => Passive
  /** @server */
  OnPlayerPhysicsDrop: (this: void, ply: Player, ent: Entity, thrown: boolean) => Passive
  /** @server */
  OnPlayerPhysicsPickup: (this: void, ply: Player, ent: Entity) => Passive
  OnReloaded: (this: void) => Passive
  /** @client */
  OnScreenSizeChanged: (this: void, oldWidth: number, oldHeight: number, newWidth: number, newHeight: number) => Passive
  /** @client */
  OnSpawnMenuClose: (this: void) => Passive
  /** @client */
  OnSpawnMenuOpen: (this: void) => Passive
  /** @client */
  OnTextEntryGetFocus: (this: void, panel: Panel) => Passive
  /** @client */
  OnTextEntryLoseFocus: (this: void, panel: Panel) => Passive
  /** @client */
  OnUndo: (this: void, name: string, customText: string) => boolean | Passive
  OnViewModelChanged: (this: void, viewmodel: Entity, oldModel: string, newModel: string) => Passive
  PhysgunDrop: (this: void, player: Player, entity: Entity) => Passive
  PhysgunPickup: (this: void, player: Player, entity: Entity) => boolean | Passive
  PlayerAmmoChanged: (this: void, ply: Player, ammoID: number, oldCount: number, newCount: number) => Passive
  /** @server */
  PlayerAuthed: (this: void, ply: Player, steamid: string, uniqueid: string) => Passive
  /** @client */
  PlayerBindPress: (this: void, ply: Player, bind: string, pressed: boolean, code: number) => boolean | Passive
  PlayerButtonDown: (this: void, ply: Player, button: number) => Passive
  PlayerButtonUp: (this: void, ply: Player, button: number) => Passive
  /** @server */
  PlayerCanHearPlayersVoice: (this: void, listener: Player, talker: Player) => HookMultiReturn<[boolean, boolean]> | Passive
  /** @server */
  PlayerCanJoinTeam: (this: void, ply: Player, team: number) => boolean | Passive
  /** @server */
  PlayerCanPickupItem: (this: void, ply: Player, item: Entity) => boolean | Passive
  /** @server */
  PlayerCanPickupWeapon: (this: void, ply: Player, weapon: Weapon) => boolean | Passive
  /** @server */
  PlayerCanSeePlayersChat: (this: void, text: string, teamOnly: boolean, listener: Player, speaker: Player) => boolean | Passive
  /** @server */
  PlayerChangedTeam: (this: void, ply: Player, oldTeam: number, newTeam: number) => Passive
  PlayerCheckLimit: (this: void, ply: Player, limitName: string, current: number, defaultMax: number) => boolean | Passive
  /** @client */
  PlayerClassChanged: (this: void, ply: Player, newID: number) => Passive
  PlayerConnect: (this: void, name: string, ip: string) => Passive
  /** @server */
  PlayerDeath: (this: void, victim: Player, inflictor: Entity, attacker: Entity) => Passive
  /** @server */
  PlayerDeathSound: (this: void, ply: Player) => boolean | Passive
  /** @server */
  PlayerDeathThink: (this: void, ply: Player) => boolean | Passive
  /** @server */
  PlayerDisconnected: (this: void, ply: Player) => Passive
  PlayerDriveAnimate: (this: void, ply: Player) => Passive
  /** @server */
  PlayerDroppedWeapon: (this: void, owner: Player | NPC, wep: Weapon) => Passive
  /** @client */
  PlayerEndVoice: (this: void, ply: Player, plyIndex: number) => Passive
  /** @server */
  PlayerEnteredVehicle: (this: void, ply: Player, veh: Vehicle, role: number) => Passive
  /** @client */
  PlayerFireAnimationEvent: (this: void, ply: Player, pos: Vector, ang: Angle, event: number, name: string) => boolean | Passive
  PlayerFootstep: (this: void,
    ply: Player,
    pos: Vector,
    foot: number,
    sound: string,
    volume: number,
    filter: CRecipientFilter,
  ) => boolean | Passive
  /** @server */
  PlayerFrozeObject: (this: void, ply: Player, ent: Entity, physobj: PhysObj) => Passive
  /** @server */
  PlayerHandleAnimEvent: (this: void,
    ply: Player,
    event: number,
    eventTime: number,
    cycle: number,
    type: number,
    options: string,
  ) => Passive
  /** @server */
  PlayerHurt: (this: void, victim: Player, attacker: Entity, healthRemaining: number, damageTaken: number) => Passive
  /** @server */
  PlayerInitialSpawn: (this: void, player: Player, transition: boolean) => Passive
  /** @server */
  PlayerJoinTeam: (this: void, ply: Player, team: number) => Passive
  /** @server */
  PlayerLeaveVehicle: (this: void, ply: Player, veh: Vehicle) => Passive
  /** @server */
  PlayerLoadout: (this: void, ply: Player) => boolean | Passive
  PlayerNoClip: (this: void, ply: Player, desiredState: boolean) => boolean | Passive
  PlayerPostThink: (this: void, ply: Player) => Passive
  /** @server */
  PlayerRequestTeam: (this: void, ply: Player, team: number) => Passive
  /** @server */
  PlayerSay: (this: void, sender: Player, text: string, teamChat: boolean) => string | Passive
  /** @server */
  PlayerSelectSpawn: (this: void, ply: Player, transition: boolean) => Entity | Passive
  /** @server */
  PlayerSelectTeamSpawn: (this: void, team: number, ply: Player) => Entity | Passive
  /** @server */
  PlayerSetHandsModel: (this: void, ply: Player, ent: Entity) => Passive
  /** @server */
  PlayerSetModel: (this: void, ply: Player) => Passive
  /** @server */
  PlayerShouldTakeDamage: (this: void, ply: Player, attacker: Entity) => boolean | Passive
  /** @server */
  PlayerShouldTaunt: (this: void, ply: Player, act: number) => boolean | Passive
  /** @server */
  PlayerSilentDeath: (this: void, ply: Player) => Passive
  /** @server */
  PlayerSpawn: (this: void, player: Player, transition: boolean) => Passive
  /** @server */
  PlayerSpawnAsSpectator: (this: void, ply: Player) => Passive
  /** @server */
  PlayerSpray: (this: void, sprayer: Player) => boolean | Passive
  /** @server */
  PlayerStartTaunt: (this: void, ply: Player, act: number, length: number) => Passive
  /** @client */
  PlayerStartVoice: (this: void, ply: Player, plyIndex: number) => Passive
  PlayerStepSoundTime: (this: void, ply: Player, type: number, walking: boolean) => number | Passive
  /** @server */
  PlayerSwitchFlashlight: (this: void, ply: Player, enabled: boolean) => boolean | Passive
  PlayerSwitchWeapon: (this: void, player: Player, oldWeapon: Weapon, newWeapon: Weapon) => boolean | Passive
  PlayerTick: (this: void, player: Player, mv: CMoveData) => Passive
  PlayerTraceAttack: (this: void, ply: Player, dmginfo: CTakeDamageInfo, dir: Vector, trace: TraceResult) => boolean | Passive
  /** @server */
  PlayerUnfrozeObject: (this: void, ply: Player, ent: Entity, physobj: PhysObj) => Passive
  /** @server */
  PlayerUse: (this: void, ply: Player, ent: Entity) => boolean | Passive
  /** @client */
  PopulateMenuBar: (this: void, menubar: Panel) => Passive
  PostCleanupMap: (this: void) => Passive
  /** @client */
  PostDraw2DSkyBox: (this: void) => Passive
  /** @client */
  PostDrawEffects: (this: void) => Passive
  /** @client */
  PostDrawHUD: (this: void) => Passive
  /** @client */
  PostDrawOpaqueRenderables: (this: void, bDrawingDepth: boolean, bDrawingSkybox: boolean, isDraw3DSkybox: boolean) => Passive
  /** @client */
  PostDrawPlayerHands: (this: void, hands: Entity, vm: Entity, ply: Player, weapon: Weapon, flags: number) => Passive
  /** @client */
  PostDrawSkyBox: (this: void) => Passive
  /** @client */
  PostDrawTranslucentRenderables: (this: void, bDrawingDepth: boolean, bDrawingSkybox: boolean, isDraw3DSkybox: boolean) => Passive
  /** @client */
  PostDrawViewModel: (this: void, viewmodel: Entity, player: Player, weapon: Weapon, flags: number) => Passive
  PostEntityFireBullets: (this: void, entity: Entity, data: FiredBullet) => boolean | Passive
  /** @server */
  PostEntityTakeDamage: (this: void, ent: Entity, dmginfo: CTakeDamageInfo, wasDamageTaken: boolean) => Passive
  PostGamemodeLoaded: (this: void) => Passive
  /** @server */
  PostPlayerDeath: (this: void, ply: Player) => Passive
  /** @client */
  PostPlayerDraw: (this: void, ply: Player, flags: number) => Passive
  /** @client */
  PostProcessPermitted: (this: void, effect_name: string) => boolean | Passive
  /** @client */
  PostRender: (this: void) => Passive
  /** @client */
  PostRenderVGUI: (this: void) => Passive
  /** @server */
  PostUndo: (this: void, undo: LuaTable, count: number) => Passive
  PreCleanupMap: (this: void) => Passive
  /** @client */
  PreDrawEffects: (this: void) => Passive
  /** @client */
  PreDrawHUD: (this: void) => Passive
  /** @client */
  PreDrawHalos: (this: void) => Passive
  /** @client */
  PreDrawOpaqueRenderables: (this: void, isDrawingDepth: boolean, isDrawSkybox: boolean, isDraw3DSkybox: boolean) => boolean | Passive
  /** @client */
  PreDrawPlayerHands: (this: void, hands: Entity, vm: Entity, ply: Player, weapon: Weapon, flags: number) => boolean | Passive
  /** @client */
  PreDrawSkyBox: (this: void) => boolean | Passive
  /** @client */
  PreDrawTranslucentRenderables: (this: void, isDrawingDepth: boolean, isDrawSkybox: boolean, isDraw3DSkybox: boolean) => boolean | Passive
  /** @client */
  PreDrawViewModel: (this: void, vm: Entity, ply: Player, weapon: Weapon, flags: number) => boolean | Passive
  /** @client */
  PreDrawViewModels: (this: void) => Passive
  PreGamemodeLoaded: (this: void) => Passive
  /** @client */
  PrePlayerDraw: (this: void, player: Player, flags: number) => boolean | Passive
  PreRegisterSENT: (this: void, ent: LuaTable, class_: string) => boolean | Passive
  PreRegisterSWEP: (this: void, swep: LuaTable, class_: string) => boolean | Passive
  /** @client */
  PreRender: (this: void) => boolean | Passive
  /** @server */
  PreUndo: (this: void, undo: LuaTable) => boolean | Passive
  /** @client */
  PreventScreenClicks: (this: void) => boolean | Passive
  PropBreak: (this: void, attacker: Player, prop: Entity) => Passive
  /** @client */
  RenderScene: (this: void, origin: Vector, angles: Angle, fov: number) => boolean | Passive
  /** @client */
  RenderScreenspaceEffects: (this: void) => Passive
  Restored: (this: void) => Passive
  Saved: (this: void) => Passive
  /** @server */
  ScaleNPCDamage: (this: void, npc: NPC, hitgroup: number, dmginfo: CTakeDamageInfo) => Passive
  ScalePlayerDamage: (this: void, ply: Player, hitgroup: number, dmginfo: CTakeDamageInfo) => boolean | Passive
  /** @client */
  ScoreboardHide: (this: void) => Passive
  /** @client */
  ScoreboardShow: (this: void) => boolean | Passive
  /** @server */
  SendDeathNotice: (this: void,
    attacker: Entity | string | undefined,
    inflictor: string,
    victim: Entity | string,
    flags: number,
  ) => Passive
  SetPlayerSpeed: (this: void, ply: Player, walkSpeed: number, runSpeed: number) => Passive
  SetupMove: (this: void, ply: Player, mv: CMoveData, cmd: CUserCmd) => Passive
  /** @server */
  SetupPlayerVisibility: (this: void, ply: Player, viewEntity: Entity) => Passive
  /** @client */
  SetupSkyboxFog: (this: void, scale: number) => boolean | Passive
  /** @client */
  SetupWorldFog: (this: void) => boolean | Passive
  ShouldCollide: (this: void, ent1: Entity, ent2: Entity) => boolean | Passive
  /** @client */
  ShouldDrawLocalPlayer: (this: void, ply: Player) => boolean | Passive
  /** @server */
  ShowHelp: (this: void, ply: Player) => Passive
  /** @server */
  ShowSpare1: (this: void, ply: Player) => Passive
  /** @server */
  ShowSpare2: (this: void, ply: Player) => Passive
  /** @server */
  ShowTeam: (this: void, ply: Player) => Passive
  ShutDown: (this: void) => Passive
  /** @client */
  SpawnMenuCreated: (this: void) => Passive
  /** @client */
  SpawniconGenerated: (this: void, lastmodel: string, imagename: string, modelsleft: number) => Passive
  /** @client */
  StartChat: (this: void, isTeamChat: boolean) => boolean | Passive
  StartCommand: (this: void, ply: Player, ucmd: CUserCmd) => Passive
  StartEntityDriving: (this: void, ent: Entity, ply: Player) => Passive
  /** @menu */
  StartGame: (this: void) => Passive
  Think: (this: void) => Passive
  Tick: (this: void) => Passive
  TranslateActivity: (this: void, ply: Player, act: number) => number | Passive
  UpdateAnimation: (this: void, ply: Player, velocity: Vector, maxSeqGroundSpeed: number) => Passive
  /** @client */
  VGUIMousePressAllowed: (this: void, button: number) => boolean | Passive
  /**
   * @client
   * @menu
   */
  VGUIMousePressed: (this: void, pnl: Panel, mouseCode: number) => Passive
  /** @server */
  VariableEdited: (this: void, ent: Entity, ply: Player, key: string, val: string, editor: LuaTable) => Passive
  VehicleMove: (this: void, ply: Player, veh: Vehicle, mv: CMoveData) => Passive
  /** @server */
  WeaponEquip: (this: void, weapon: Weapon, owner: Player) => Passive
  /** @menu */
  WorkshopDownloadFile: (this: void, id: number, imageID: number, title: string, size: number) => Passive
  /** @menu */
  WorkshopDownloadProgress: (this: void, id: number, imageID: number, title: string, downloaded: number, expected: number) => Passive
  /** @menu */
  WorkshopDownloadTotals: (this: void, remain: number, total: number) => Passive
  /** @menu */
  WorkshopDownloadedFile: (this: void, id: number, title: string) => Passive
  /** @menu */
  WorkshopEnd: (this: void) => Passive
  /** @menu */
  WorkshopExtractProgress: (this: void, id: number, ImageID: number, title: string, percent: number) => Passive
  /** @menu */
  WorkshopStart: (this: void) => Passive
  /** @menu */
  WorkshopSubscriptionsChanged: (this: void) => Passive
  /** @menu */
  WorkshopSubscriptionsMessage: (this: void, message: string) => Passive
  /** @menu */
  WorkshopSubscriptionsProgress: (this: void, num: number, max: number) => Passive
}
export type CommandHandler = (this: void, player: Player, command: string, args: string[], text: string) => void
type Method<F> = <T extends F>(target: object, key: string, descriptor: TypedPropertyDescriptor<T>) => void
type Metadata = { name: string; version?: string }

/** Options for a scripted entity (SENT). */
export interface SentOptions {
  /** Required global engine class name, for example `myaddon_crate`. */
  name: string
  /** Engine base class, for example `base_gmodentity`. Defaults to it. */
  base?: string
  /** SENT type, one of `anim`, `point`, `brush`. Defaults to `anim`. */
  type?: string
}

/** Options for a weapon (SWEP). `name` must start with `weapon_`. */
export interface SwepOptions {
  /** Required global engine class name, must start with `weapon_`. */
  name: string
  /** Engine base class, for example `weapon_base`. Defaults to it. */
  base?: string
}

/** Engine base class table; methods take the instance explicitly (Lua `.` call). */
export interface EngineBase { [method: string]: (this: void, self: any, ...args: any[]) => any }

/**
 * Empty runtime base class for a scripted entity. Extend it so `this` inside
 * the class methods is typed as a GMod entity. It is a compile-time-empty
 * class: the engine, not Forge, creates the real entity from the registered
 * table.
 */
export class ForgeEntity {}
export interface ForgeEntity extends Entity {
  /** The engine base class table (`Base` option). Call as `this.BaseClass.Initialize(this)`. */
  BaseClass: EngineBase
}

/**
 * Empty runtime base class for a weapon (SWEP). Extend it so `this` inside the
 * class methods is typed as a GMod weapon. It is a compile-time-empty class;
 * the engine creates the real weapon from the registered table.
 */
export class ForgeWeapon {}
export interface ForgeWeapon extends Weapon {
  /** The engine base class table (`Base` option). Call as `this.BaseClass.Initialize(this)`. */
  BaseClass: EngineBase
}

export declare function Sent(options: SentOptions): ClassDecorator
export declare function Swep(options: SwepOptions): ClassDecorator

export declare function Addon(info: Metadata): ClassDecorator
export declare function Gamemode(info: Metadata): ClassDecorator
export declare function Service(info?: { provide: string; version: string }): ClassDecorator
export declare function Hook<K extends keyof HookMap>(name: K): Method<HookMap[K]>
export declare function Command(name: string): Method<CommandHandler>
export declare function Server(): MethodDecorator & ClassDecorator
export declare function Client(): MethodDecorator & ClassDecorator
export declare function Shared(): MethodDecorator & ClassDecorator
export declare function Inject(token: string, version: string, realm?: "server" | "client" | "shared"): ParameterDecorator
export declare function Optional(): ParameterDecorator

export namespace Logger {
  export function info(message: string) { print("[" + __forgeId + "] " + message) }
  export function warn(message: string) { print("[" + __forgeId + "] WARNING: " + message) }
  export function error(message: string) { ErrorNoHalt("[" + __forgeId + "] " + message + "\n") }
}

export namespace Timers {
  export function create(id: string, seconds: number, repetitions: number, fn: (this: void) => void) {
    const key = __forgeId + "." + id
    timer.Create(key, seconds, repetitions, fn)
    const stop = () => timer.Remove(key)
    __forgeCleanup(stop)
    return stop
  }
}

// TSTL's return-type marker makes this internal bridge return separate Lua
// values. It stays private to the SDK: users return HookMultiReturn tuples.
type TstlMultiReturn<T extends unknown[]> = T & { readonly __tstlMultiReturn: unknown }
declare function unpack(this: void, list: unknown[], i?: number, j?: number): TstlMultiReturn<unknown[]>
function noValues(): TstlMultiReturn<unknown[]> {
  return unpack({} as unknown[], 1, 0)
}

function wrapHook<F extends (this: void, ...args: any[]) => unknown>(fn: F): F {
  const wrapped = function(this: void, ...args: any[]): TstlMultiReturn<unknown[]> {
    const result: any = fn(...args)
    if (result === null || result === undefined) return noValues()
    if (typeof result === 'object' &&
      (result as {__forgeMultiReturn?: number}).__forgeMultiReturn !== undefined) {
      return unpack(result as unknown[], 1, (result as {__forgeMultiReturn: number}).__forgeMultiReturn)
    }
    return result
  }
  return wrapped as unknown as F
}

export namespace Hooks {
  export function add<K extends keyof HookMap>(name: K, id: string, fn: HookMap[K]) {
    const key = __forgeId + "." + id
    hook.Add(name, key, wrapHook(fn))
    const stop = () => hook.Remove(name, key)
    __forgeCleanup(stop)
    return stop
  }
}

type Listener<T> = (this: void, data: T) => void

/** Subscription changes take effect on the next emit. */
export class Signal<T> {
  private listeners: Listener<T>[] = []
  private depth = 0
  on(fn: Listener<T>) {
    if (this.depth === 0) {
      this.listeners.push(fn)
    } else {
      this.listeners = [...this.listeners, fn]
    }
    return () => { this.listeners = this.listeners.filter(f => f !== fn) }
  }
  emit(data: T) {
    this.depth++
    const listeners = this.listeners
    for (let i = 0; i < listeners.length; i++) listeners[i](data)
    this.depth--
  }
}
