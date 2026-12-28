/// <reference path="./native.d.ts" />

export interface GameColor {
  r: number
  g: number
  b: number
  a: number
  /**
   * Returns hue, saturation and brightness as three Lua return values.
   * Destructure the result (`const [h, s, v] = color.ToHSV()`); it is a
   * multi-return, not an array and not a property-style getter.
   */
  ToHSV(): [number, number, number] & { readonly __tstlMultiReturn: unknown }
}

// A GMod getter can be read as a property or called as a method. Both forms
// lower to the native colon call (player.Nick -> player:Nick(), player.Nick()
// -> player:Nick()). The hidden __weld_* methods carry the native name for
// TypeScriptToLua via @customName; the compiler rewrites property reads to them.
export type Accessor<T> = T & (() => T)

export interface MaterialHandle {
  /** @weldAccessor __weld_GetName */
  readonly GetName: Accessor<string>
  /** @customName GetName */
  __weld_GetName(): string
  /** @weldAccessor __weld_IsError */
  readonly IsError: Accessor<boolean>
  /** @customName IsError */
  __weld_IsError(): boolean
}
/**
 * Minimal GMod VMatrix interface returned by `Entity:GetBoneMatrix`.
 * It models the documented helpers needed to read a bone transform; other
 * VMatrix operations are not modelled and can be added by declaration merging.
 */
export interface VMatrix {
  /** @weldAccessor __weld_GetTranslation */
  readonly GetTranslation: Accessor<Vector>
  /** @customName GetTranslation */
  __weld_GetTranslation(): Vector
  /** @weldAccessor __weld_GetAngles */
  readonly GetAngles: Accessor<Angle>
  /** @customName GetAngles */
  __weld_GetAngles(): Angle
  /** @weldAccessor __weld_IsIdentity */
  readonly IsIdentity: Accessor<boolean>
  /** @customName IsIdentity */
  __weld_IsIdentity(): boolean
  /** @weldAccessor __weld_GetInverse */
  readonly GetInverse: Accessor<VMatrix | undefined>
  /** @customName GetInverse */
  __weld_GetInverse(): VMatrix | undefined
  /** Read a 1-based row/column element of the 4x4 matrix. */
  GetField(row: number, column: number): number
  SetTranslation(translation: Vector): void
}
export interface Vector {
  x: number
  y: number
  z: number
  Distance(other: Vector): number
  /** Dot product. Non-deprecated replacement for DotProduct. */
  Dot(otherVector: Vector): number
  /** @deprecated Use Dot. */
  DotProduct(otherVector: Vector): number
  Cross(otherVector: Vector): Vector
  /** Converts normalized RGB components (0–1) into a color. */
  ToColor(): GameColor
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
  /** @weldAccessor __weld_Length */
  readonly Length: Accessor<number>
  /** @customName Length */
  __weld_Length(): number
  /** @weldAccessor __weld_LengthSqr */
  readonly LengthSqr: Accessor<number>
  /** @customName LengthSqr */
  __weld_LengthSqr(): number
  /** @weldAccessor __weld_Length2D */
  readonly Length2D: Accessor<number>
  /** @customName Length2D */
  __weld_Length2D(): number
  /** @weldAccessor __weld_Length2DSqr */
  readonly Length2DSqr: Accessor<number>
  /** @customName Length2DSqr */
  __weld_Length2DSqr(): number
  /** @weldAccessor __weld_IsZero */
  readonly IsZero: Accessor<boolean>
  /** @customName IsZero */
  __weld_IsZero(): boolean
  /** @weldAccessor __weld_GetNormalized */
  readonly GetNormalized: Accessor<Vector>
  /** @customName GetNormalized */
  __weld_GetNormalized(): Vector
  /** @weldAccessor __weld_Angle */
  readonly Angle: Accessor<Angle>
  /** @customName Angle */
  __weld_Angle(): Angle
}
export interface Angle {
  p: number
  y: number
  r: number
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
  /** Snaps one component in place and returns this angle. */
  SnapTo(axis: "p" | "pitch" | "y" | "yaw" | "r" | "roll", degrees: number): Angle
  /** @weldAccessor __weld_IsZero */
  readonly IsZero: Accessor<boolean>
  /** @customName IsZero */
  __weld_IsZero(): boolean
  /** @weldAccessor __weld_Forward */
  readonly Forward: Accessor<Vector>
  /** @customName Forward */
  __weld_Forward(): Vector
  /** @weldAccessor __weld_Right */
  readonly Right: Accessor<Vector>
  /** @customName Right */
  __weld_Right(): Vector
  /** @weldAccessor __weld_Up */
  readonly Up: Accessor<Vector>
  /** @customName Up */
  __weld_Up(): Vector
}
export interface Entity {
  /** @weldAccessor __weld_IsValid */
  readonly IsValid: Accessor<boolean>
  /** @customName IsValid */
  __weld_IsValid(): boolean
  /** @weldAccessor __weld_EntIndex */
  readonly EntIndex: Accessor<number>
  /** @customName EntIndex */
  __weld_EntIndex(): number
  /** @weldAccessor __weld_GetClass */
  readonly GetClass: Accessor<string>
  /** @customName GetClass */
  __weld_GetClass(): string
  /** @weldAccessor __weld_Health */
  readonly Health: Accessor<number>
  /** @customName Health */
  __weld_Health(): number
  /** @weldAccessor __weld_GetMaxHealth */
  readonly GetMaxHealth: Accessor<number>
  /** @customName GetMaxHealth */
  __weld_GetMaxHealth(): number
  /** @weldAccessor __weld_GetPos */
  readonly GetPos: Accessor<Vector>
  /** @customName GetPos */
  __weld_GetPos(): Vector
  /** @weldAccessor __weld_GetAngles */
  readonly GetAngles: Accessor<Angle>
  /** @customName GetAngles */
  __weld_GetAngles(): Angle
  /** @weldAccessor __weld_GetModel */
  readonly GetModel: Accessor<string | undefined>
  /** @customName GetModel */
  __weld_GetModel(): string | undefined
  /** @weldAccessor __weld_GetModelScale */
  readonly GetModelScale: Accessor<number>
  /** @customName GetModelScale */
  __weld_GetModelScale(): number
  /** @weldAccessor __weld_GetColor */
  readonly GetColor: Accessor<GameColor>
  /** @customName GetColor */
  __weld_GetColor(): GameColor
  /** @weldAccessor __weld_GetMaterial */
  readonly GetMaterial: Accessor<string>
  /** @customName GetMaterial */
  __weld_GetMaterial(): string
  /** @weldAccessor __weld_GetCollisionGroup */
  readonly GetCollisionGroup: Accessor<number>
  /** @customName GetCollisionGroup */
  __weld_GetCollisionGroup(): number
  /** @weldAccessor __weld_GetSolid */
  readonly GetSolid: Accessor<number>
  /** @customName GetSolid */
  __weld_GetSolid(): number
  /** @weldAccessor __weld_GetGravity */
  readonly GetGravity: Accessor<number>
  /** @customName GetGravity */
  __weld_GetGravity(): number
  /** @weldAccessor __weld_GetVelocity */
  readonly GetVelocity: Accessor<Vector>
  /** @customName GetVelocity */
  __weld_GetVelocity(): Vector
  /** @weldAccessor __weld_GetMoveType */
  readonly GetMoveType: Accessor<number>
  /** @customName GetMoveType */
  __weld_GetMoveType(): number
  /** @weldAccessor __weld_GetParent */
  readonly GetParent: Accessor<Entity>
  /** @customName GetParent */
  __weld_GetParent(): Entity
  /** @weldAccessor __weld_GetOwner */
  readonly GetOwner: Accessor<Entity>
  /** @customName GetOwner */
  __weld_GetOwner(): Entity
  /** @weldAccessor __weld_GetPhysicsObject */
  readonly GetPhysicsObject: Accessor<PhysObj>
  /** @customName GetPhysicsObject */
  __weld_GetPhysicsObject(): PhysObj
  /** @weldAccessor __weld_GetPhysicsObjectCount */
  readonly GetPhysicsObjectCount: Accessor<number>
  /** @customName GetPhysicsObjectCount */
  __weld_GetPhysicsObjectCount(): number
  /** @weldAccessor __weld_WorldSpaceCenter */
  readonly WorldSpaceCenter: Accessor<Vector>
  /** @customName WorldSpaceCenter */
  __weld_WorldSpaceCenter(): Vector
  /** @weldAccessor __weld_EyeAngles */
  readonly EyeAngles: Accessor<Angle>
  /** @customName EyeAngles */
  __weld_EyeAngles(): Angle
  /** @weldAccessor __weld_EyePos */
  readonly EyePos: Accessor<Vector>
  /** @customName EyePos */
  __weld_EyePos(): Vector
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
  /** @weldGet __weld_Health */
  readonly health: number
}
export interface Weapon extends Entity {
  /** @weldAccessor __weld_Clip1 */
  readonly Clip1: Accessor<number>
  /** @customName Clip1 */
  __weld_Clip1(): number
  /** @weldAccessor __weld_Clip2 */
  readonly Clip2: Accessor<number>
  /** @customName Clip2 */
  __weld_Clip2(): number
  /** @weldAccessor __weld_GetPrimaryAmmoType */
  readonly GetPrimaryAmmoType: Accessor<number>
  /** @customName GetPrimaryAmmoType */
  __weld_GetPrimaryAmmoType(): number
  /** @weldAccessor __weld_GetMaxClip1 */
  readonly GetMaxClip1: Accessor<number>
  /** @customName GetMaxClip1 */
  __weld_GetMaxClip1(): number
  /** @weldAccessor __weld_GetPrintName */
  readonly GetPrintName: Accessor<string>
  /** @customName GetPrintName */
  __weld_GetPrintName(): string
  /** @weldAccessor __weld_GetHoldType */
  readonly GetHoldType: Accessor<string>
  /** @customName GetHoldType */
  __weld_GetHoldType(): string
  /** @weldAccessor __weld_GetNextPrimaryFire */
  readonly GetNextPrimaryFire: Accessor<number>
  /** @customName GetNextPrimaryFire */
  __weld_GetNextPrimaryFire(): number
  /** @weldAccessor __weld_GetNextSecondaryFire */
  readonly GetNextSecondaryFire: Accessor<number>
  /** @customName GetNextSecondaryFire */
  __weld_GetNextSecondaryFire(): number
  /** @weldAccessor __weld_GetSecondaryAmmoType */
  readonly GetSecondaryAmmoType: Accessor<number>
  /** @customName GetSecondaryAmmoType */
  __weld_GetSecondaryAmmoType(): number
  /** @weldAccessor __weld_GetMaxClip2 */
  readonly GetMaxClip2: Accessor<number>
  /** @customName GetMaxClip2 */
  __weld_GetMaxClip2(): number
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
  /** @weldAccessor __weld_Nick */
  readonly Nick: Accessor<string>
  /** @customName Nick */
  __weld_Nick(): string
  /** @weldAccessor __weld_SteamID64 */
  readonly SteamID64: Accessor<string>
  /** @customName SteamID64 */
  __weld_SteamID64(): string
  /** @weldAccessor __weld_Alive */
  readonly Alive: Accessor<boolean>
  /** @customName Alive */
  __weld_Alive(): boolean
  /** @weldAccessor __weld_Armor */
  readonly Armor: Accessor<number>
  /** @customName Armor */
  __weld_Armor(): number
  /** @weldAccessor __weld_GetMaxArmor */
  readonly GetMaxArmor: Accessor<number>
  /** @customName GetMaxArmor */
  __weld_GetMaxArmor(): number
  /** @weldAccessor __weld_GetActiveWeapon */
  readonly GetActiveWeapon: Accessor<Weapon>
  /** @customName GetActiveWeapon */
  __weld_GetActiveWeapon(): Weapon
  /** @weldAccessor __weld_Team */
  readonly Team: Accessor<number>
  /** @customName Team */
  __weld_Team(): number
  /** @weldAccessor __weld_IsAdmin */
  readonly IsAdmin: Accessor<boolean>
  /** @customName IsAdmin */
  __weld_IsAdmin(): boolean
  /** @weldAccessor __weld_IsSuperAdmin */
  readonly IsSuperAdmin: Accessor<boolean>
  /** @customName IsSuperAdmin */
  __weld_IsSuperAdmin(): boolean
  /** @weldAccessor __weld_IsBot */
  readonly IsBot: Accessor<boolean>
  /** @customName IsBot */
  __weld_IsBot(): boolean
  /**
   * @server
   * @weldAccessor __weld_IsConnected
   */
  readonly IsConnected: Accessor<boolean>
  /**
   * @server
   * @customName IsConnected
   */
  __weld_IsConnected(): boolean
  /**
   * @server
   * @weldAccessor __weld_IsTimingOut
   */
  readonly IsTimingOut: Accessor<boolean>
  /**
   * @server
   * @customName IsTimingOut
   */
  __weld_IsTimingOut(): boolean
  /** @weldAccessor __weld_UserID */
  readonly UserID: Accessor<number>
  /** @customName UserID */
  __weld_UserID(): number
  /** @weldAccessor __weld_SteamID */
  readonly SteamID: Accessor<string>
  /** @customName SteamID */
  __weld_SteamID(): string
  /** @weldAccessor __weld_Ping */
  readonly Ping: Accessor<number>
  /** @customName Ping */
  __weld_Ping(): number
  /**
   * @server
   * @weldAccessor __weld_TimeConnected
   */
  readonly TimeConnected: Accessor<number>
  /**
   * @server
   * @customName TimeConnected
   */
  __weld_TimeConnected(): number
  /** @weldAccessor __weld_GetEyeTrace */
  readonly GetEyeTrace: Accessor<TraceResult>
  /** @customName GetEyeTrace */
  __weld_GetEyeTrace(): TraceResult
  /** @weldAccessor __weld_GetEyeTraceNoCursor */
  readonly GetEyeTraceNoCursor: Accessor<TraceResult>
  /** @customName GetEyeTraceNoCursor */
  __weld_GetEyeTraceNoCursor(): TraceResult
  /** @weldAccessor __weld_GetAimVector */
  readonly GetAimVector: Accessor<Vector>
  /** @customName GetAimVector */
  __weld_GetAimVector(): Vector
  /** @weldAccessor __weld_GetFOV */
  readonly GetFOV: Accessor<number>
  /** @customName GetFOV */
  __weld_GetFOV(): number
  /** @weldAccessor __weld_IsFrozen */
  readonly IsFrozen: Accessor<boolean>
  /** @customName IsFrozen */
  __weld_IsFrozen(): boolean
  /** @weldAccessor __weld_GetUserGroup */
  readonly GetUserGroup: Accessor<string>
  /** @customName GetUserGroup */
  __weld_GetUserGroup(): string
  /** @weldAccessor __weld_GetWalkSpeed */
  readonly GetWalkSpeed: Accessor<number>
  /** @customName GetWalkSpeed */
  __weld_GetWalkSpeed(): number
  /** @weldAccessor __weld_GetRunSpeed */
  readonly GetRunSpeed: Accessor<number>
  /** @customName GetRunSpeed */
  __weld_GetRunSpeed(): number
  /** @weldAccessor __weld_GetCrouchedWalkSpeed */
  readonly GetCrouchedWalkSpeed: Accessor<number>
  /** @customName GetCrouchedWalkSpeed */
  __weld_GetCrouchedWalkSpeed(): number
  /** @weldAccessor __weld_GetMaxSpeed */
  readonly GetMaxSpeed: Accessor<number>
  /** @customName GetMaxSpeed */
  __weld_GetMaxSpeed(): number
  /** @weldAccessor __weld_GetJumpPower */
  readonly GetJumpPower: Accessor<number>
  /** @customName GetJumpPower */
  __weld_GetJumpPower(): number
  /** @weldAccessor __weld_GetObserverMode */
  readonly GetObserverMode: Accessor<number>
  /** @customName GetObserverMode */
  __weld_GetObserverMode(): number
  /** @weldAccessor __weld_GetWeapons */
  readonly GetWeapons: Accessor<Weapon[]>
  /** @customName GetWeapons */
  __weld_GetWeapons(): Weapon[]
  /** @weldAccessor __weld_GetHands */
  readonly GetHands: Accessor<Entity>
  /** @customName GetHands */
  __weld_GetHands(): Entity
  HasWeapon(id: string): boolean
  GetAmmoCount(ammo: number | string): number
  /** @server */
  Give(id: string, noAmmo?: boolean): Weapon | undefined
  /** @server */
  StripWeapons(): void
  /** @server */
  SetArmor(value: number): void
  ChatPrint(message: string): void
  /** @weldCall ChatPrint */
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
 * than one return value. Build it with `multi(...)`; Weld registers a wrapper
 * that unpacks it into separate Lua return values. It is not a Lua table in
 * the engine ABI.
 */
export type HookMultiReturn<T extends unknown[]> = T & { readonly __weldMultiReturn: number }
/**
 * Returns multiple values from a multi-return GM hook handler:
 * `return multi(activity, sequence)`. Returning nothing remains passive.
 */
export function multi<T extends unknown[]>(...values: T): HookMultiReturn<T> {
  const result = values as HookMultiReturn<T>
  const marker = result as { __weldMultiReturn: number }
  marker.__weldMultiReturn = values.length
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

export interface BulletCallbackResult {
  effects?: boolean
  damage?: boolean
}
/** Bullet data passed to EntityFireBullets. */
export interface Bullet {
  Attacker: Entity
  Inflictor?: Entity
  Callback?: (
    this: void,
    attacker: Entity,
    tr: TraceResult,
    dmgInfo: CTakeDamageInfo,
  ) => BulletCallbackResult | undefined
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
  /** @weldAccessor __weld_GetDamageCustom */
  readonly GetDamageCustom: Accessor<number>
  /** @customName GetDamageCustom */
  __weld_GetDamageCustom(): number
  SetDamageCustom(DamageType: number): void
  /** @weldAccessor __weld_GetDamageForce */
  readonly GetDamageForce: Accessor<Vector>
  /** @customName GetDamageForce */
  __weld_GetDamageForce(): Vector
  SetDamageForce(force: Vector): void
  /** @weldAccessor __weld_GetDamagePosition */
  readonly GetDamagePosition: Accessor<Vector>
  /** @customName GetDamagePosition */
  __weld_GetDamagePosition(): Vector
  SetDamagePosition(pos: Vector): void
  /** @weldAccessor __weld_GetReportedPosition */
  readonly GetReportedPosition: Accessor<Vector>
  /** @customName GetReportedPosition */
  __weld_GetReportedPosition(): Vector
  SetReportedPosition(pos: Vector): void
  /** @weldAccessor __weld_GetMaxDamage */
  readonly GetMaxDamage: Accessor<number>
  /** @customName GetMaxDamage */
  __weld_GetMaxDamage(): number
  SetMaxDamage(maxDamage: number): void
  /** @weldAccessor __weld_GetWeapon */
  readonly GetWeapon: Accessor<Entity>
  /** @customName GetWeapon */
  __weld_GetWeapon(): Entity
  SetWeapon(weapon: Entity): void
  /** @weldAccessor __weld_IsFallDamage */
  readonly IsFallDamage: Accessor<boolean>
  /** @customName IsFallDamage */
  __weld_IsFallDamage(): boolean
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
  /** @weldAccessor __weld_GetMouseX */
  readonly GetMouseX: Accessor<number>
  /** @customName GetMouseX */
  __weld_GetMouseX(): number
  SetMouseX(speed: number): void
  /** @weldAccessor __weld_GetMouseY */
  readonly GetMouseY: Accessor<number>
  /** @customName GetMouseY */
  __weld_GetMouseY(): number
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
  /** @weldAccessor __weld_GetOldAngles */
  readonly GetOldAngles: Accessor<Angle>
  /** @customName GetOldAngles */
  __weld_GetOldAngles(): Angle
  SetOldAngles(aimAng: Angle): void
  /** @weldAccessor __weld_GetButtons */
  readonly GetButtons: Accessor<number>
  /** @customName GetButtons */
  __weld_GetButtons(): number
  SetButtons(buttons: number): void
  /** @weldAccessor __weld_GetMoveAngles */
  readonly GetMoveAngles: Accessor<Angle>
  /** @customName GetMoveAngles */
  __weld_GetMoveAngles(): Angle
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
  /** @weldAccessor __weld_GetAngles */
  readonly GetAngles: Accessor<Angle>
  /** @customName GetAngles */
  __weld_GetAngles(): Angle
  SetAngles(angles: Angle): void
  /** @weldAccessor __weld_GetAngleVelocity */
  readonly GetAngleVelocity: Accessor<Vector>
  /** @customName GetAngleVelocity */
  __weld_GetAngleVelocity(): Vector
  SetAngleVelocity(angularVelocity: Vector): void
  AddAngleVelocity(angularVelocity: Vector): void
  /** @weldAccessor __weld_GetMassCenter */
  readonly GetMassCenter: Accessor<Vector>
  /** @customName GetMassCenter */
  __weld_GetMassCenter(): Vector
  ApplyForceOffset(impulse: Vector, position: Vector): void
  ApplyTorqueCenter(angularImpulse: Vector): void
  /** @weldAccessor __weld_GetEnergy */
  readonly GetEnergy: Accessor<number>
  /** @customName GetEnergy */
  __weld_GetEnergy(): number
  /**
   * Returns linear and angular damping as two Lua return values.
   * Destructure the result (`const [linear, angular] = phys.GetDamping()`).
   */
  GetDamping(): [number, number] & { readonly __tstlMultiReturn: unknown }
  SetDamping(linearDamping: number, angularDamping: number): void
  /** @weldAccessor __weld_GetMaterial */
  readonly GetMaterial: Accessor<string>
  /** @customName GetMaterial */
  __weld_GetMaterial(): string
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
   * @weldAccessor __weld_GetCount
   */
  readonly GetCount: Accessor<number>
  /**
   * @server
   * @customName GetCount
   */
  __weld_GetCount(): number
}
export interface Vehicle extends Entity {
  /** @weldAccessor __weld_GetDriver */
  readonly GetDriver: Accessor<Entity>
  /** @customName GetDriver */
  __weld_GetDriver(): Entity
  GetPassenger(passenger: number): Entity
  /** @weldAccessor __weld_GetVehicleClass */
  readonly GetVehicleClass: Accessor<string>
  /** @customName GetVehicleClass */
  __weld_GetVehicleClass(): string
  SetVehicleClass(className: string): void
  /**
   * @server
   * @weldAccessor __weld_GetWheelCount
   */
  readonly GetWheelCount: Accessor<number>
  /**
   * @server
   * @customName GetWheelCount
   */
  __weld_GetWheelCount(): number
}
export interface NPC extends Entity {
  /**
   * @server
   * @weldAccessor __weld_GetNPCState
   */
  readonly GetNPCState: Accessor<number>
  /**
   * @server
   * @customName GetNPCState
   */
  __weld_GetNPCState(): number
  /** @server */
  SetNPCState(state: number): void
  /**
   * @server
   * @weldAccessor __weld_GetTarget
   */
  readonly GetTarget: Accessor<Entity>
  /**
   * @server
   * @customName GetTarget
   */
  __weld_GetTarget(): Entity
  /** @server */
  SetTarget(entity: Entity): void
  /**
   * @server
   * @weldAccessor __weld_GetEnemy
   */
  readonly GetEnemy: Accessor<NPC>
  /**
   * @server
   * @customName GetEnemy
   */
  __weld_GetEnemy(): NPC
  /** @server */
  SetEnemy(enemy: Entity, newenemy: boolean): void
  /**
   * @server
   * @weldAccessor __weld_GetSquad
   */
  readonly GetSquad: Accessor<string>
  /**
   * @server
   * @customName GetSquad
   */
  __weld_GetSquad(): string
  /** @server */
  SetSquad(name?: string): void
  /**
   * @server
   * @weldAccessor __weld_GetActivity
   */
  readonly GetActivity: Accessor<number>
  /**
   * @server
   * @customName GetActivity
   */
  __weld_GetActivity(): number
  /**
   * @server
   * @weldAccessor __weld_GetMovementActivity
   */
  readonly GetMovementActivity: Accessor<number>
  /**
   * @server
   * @customName GetMovementActivity
   */
  __weld_GetMovementActivity(): number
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
   * @weldAccessor __weld_IsVisible
   */
  readonly IsVisible: Accessor<boolean>
  /**
   * @client
   * @customName IsVisible
   */
  __weld_IsVisible(): boolean
  /** @client */
  SetEnabled(enable: boolean): void
  /**
   * @client
   * @weldAccessor __weld_IsEnabled
   */
  readonly IsEnabled: Accessor<boolean>
  /**
   * @client
   * @customName IsEnabled
   */
  __weld_IsEnabled(): boolean
  /** @client */
  SetText(text: string): void
  /**
   * @client
   * @weldAccessor __weld_GetText
   */
  readonly GetText: Accessor<string>
  /**
   * @client
   * @customName GetText
   */
  __weld_GetText(): string
  /**
   * @client
   * @weldAccessor __weld_GetFont
   */
  readonly GetFont: Accessor<string>
  /**
   * @client
   * @customName GetFont
   */
  __weld_GetFont(): string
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
   * @weldAccessor __weld_GetZPos
   */
  readonly GetZPos: Accessor<number>
  /**
   * @client
   * @customName GetZPos
   */
  __weld_GetZPos(): number
  /** @client */
  SetTooltip(str?: string): void
  /**
   * @client
   * @weldAccessor __weld_GetTooltip
   */
  readonly GetTooltip: Accessor<string | undefined>
  /**
   * @client
   * @customName GetTooltip
   */
  __weld_GetTooltip(): string | undefined
  /** @client */
  SetMouseInputEnabled(mouseInput: boolean): void
  /**
   * @client
   * @weldAccessor __weld_IsMouseInputEnabled
   */
  readonly IsMouseInputEnabled: Accessor<boolean>
  /**
   * @client
   * @customName IsMouseInputEnabled
   */
  __weld_IsMouseInputEnabled(): boolean
  /** @client */
  RequestFocus(): void
  /**
   * @client
   * @weldAccessor __weld_HasFocus
   */
  readonly HasFocus: Accessor<boolean>
  /**
   * @client
   * @customName HasFocus
   */
  __weld_HasFocus(): boolean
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
  AcceptInput: (
    this: void,
    ent: Entity,
    input: string,
    activator: Entity,
    caller: Entity,
    value: unknown,
  ) => boolean | Passive
  /** @client */
  AddDeathNotice: (
    this: void,
    attacker: string,
    attackerTeam: number,
    inflictor: string,
    victim: string,
    victimTeam: number,
    flags: number,
  ) => boolean | Passive
  /** @client */
  AdjustMouseSensitivity: (
    this: void,
    defaultSensitivity: number,
    localFOV: number,
    defaultFOV: number,
  ) => number | Passive
  /** @server */
  AllowPlayerPickup: (this: void, ply: Player, ent: Entity) => boolean | Passive
  CalcMainActivity: (this: void, ply: Player, vel: Vector) => HookMultiReturn<[number, number]> | Passive
  /** @client */
  CalcVehicleView: (this: void, veh: Vehicle, ply: Player, view: CamData) => CamData | Passive
  /** @client */
  CalcView: (
    this: void,
    ply: Player,
    origin: Vector,
    angles: Angle,
    fov: number,
    znear: number,
    zfar: number,
  ) => CamData | Passive
  /** @client */
  CalcViewModelView: (
    this: void,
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
  CanEditVariable: (
    this: void,
    ent: Entity,
    ply: Player,
    key: string,
    value: string,
    editor: LuaTable,
  ) => boolean | Passive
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
  CheckPassword: (
    this: void,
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
  DrawPhysgunBeam: (
    this: void,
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
  EntityNetworkedVarChanged: (
    this: void,
    ent: Entity,
    name: string,
    oldval: unknown,
    newval: unknown,
  ) => Passive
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
  GetMotionBlurValues: (
    this: void,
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
  IsSpawnpointSuitable: (
    this: void,
    ply: Player,
    spawnpoint: Entity,
    makeSuitable: boolean,
  ) => boolean | Passive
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
  OnCloseCaptionEmit: (
    this: void,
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
  OnPhysgunFreeze: (
    this: void,
    weapon: Entity,
    physobj: PhysObj,
    ent: Entity,
    ply: Player,
  ) => boolean | Passive
  /** @server */
  OnPhysgunPickup: (this: void, ply: Player, ent: Entity) => Passive
  /** @server */
  OnPhysgunReload: (this: void, physgun: Weapon, ply: Player) => boolean | Passive
  /** @server */
  OnPlayerChangedTeam: (this: void, ply: Player, oldTeam: number, newTeam: number) => Passive
  /** @client */
  OnPlayerChat: (
    this: void,
    ply: Player,
    text: string,
    teamChat: boolean,
    isDead: boolean,
  ) => boolean | Passive
  OnPlayerHitGround: (
    this: void,
    player: Entity,
    inWater: boolean,
    onFloater: boolean,
    speed: number,
  ) => boolean | Passive
  OnPlayerJump: (this: void, player: Entity, speed: number) => Passive
  /** @server */
  OnPlayerPhysicsDrop: (this: void, ply: Player, ent: Entity, thrown: boolean) => Passive
  /** @server */
  OnPlayerPhysicsPickup: (this: void, ply: Player, ent: Entity) => Passive
  OnReloaded: (this: void) => Passive
  /** @client */
  OnScreenSizeChanged: (
    this: void,
    oldWidth: number,
    oldHeight: number,
    newWidth: number,
    newHeight: number,
  ) => Passive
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
  PlayerBindPress: (
    this: void,
    ply: Player,
    bind: string,
    pressed: boolean,
    code: number,
  ) => boolean | Passive
  PlayerButtonDown: (this: void, ply: Player, button: number) => Passive
  PlayerButtonUp: (this: void, ply: Player, button: number) => Passive
  /** @server */
  PlayerCanHearPlayersVoice: (
    this: void,
    listener: Player,
    talker: Player,
  ) => HookMultiReturn<[boolean, boolean]> | Passive
  /** @server */
  PlayerCanJoinTeam: (this: void, ply: Player, team: number) => boolean | Passive
  /** @server */
  PlayerCanPickupItem: (this: void, ply: Player, item: Entity) => boolean | Passive
  /** @server */
  PlayerCanPickupWeapon: (this: void, ply: Player, weapon: Weapon) => boolean | Passive
  /** @server */
  PlayerCanSeePlayersChat: (
    this: void,
    text: string,
    teamOnly: boolean,
    listener: Player,
    speaker: Player,
  ) => boolean | Passive
  /** @server */
  PlayerChangedTeam: (this: void, ply: Player, oldTeam: number, newTeam: number) => Passive
  PlayerCheckLimit: (
    this: void,
    ply: Player,
    limitName: string,
    current: number,
    defaultMax: number,
  ) => boolean | Passive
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
  PlayerFireAnimationEvent: (
    this: void,
    ply: Player,
    pos: Vector,
    ang: Angle,
    event: number,
    name: string,
  ) => boolean | Passive
  PlayerFootstep: (
    this: void,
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
  PlayerHandleAnimEvent: (
    this: void,
    ply: Player,
    event: number,
    eventTime: number,
    cycle: number,
    type: number,
    options: string,
  ) => Passive
  /** @server */
  PlayerHurt: (
    this: void,
    victim: Player,
    attacker: Entity,
    healthRemaining: number,
    damageTaken: number,
  ) => Passive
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
  PlayerTraceAttack: (
    this: void,
    ply: Player,
    dmginfo: CTakeDamageInfo,
    dir: Vector,
    trace: TraceResult,
  ) => boolean | Passive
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
  PostDrawOpaqueRenderables: (
    this: void,
    bDrawingDepth: boolean,
    bDrawingSkybox: boolean,
    isDraw3DSkybox: boolean,
  ) => Passive
  /** @client */
  PostDrawPlayerHands: (
    this: void,
    hands: Entity,
    vm: Entity,
    ply: Player,
    weapon: Weapon,
    flags: number,
  ) => Passive
  /** @client */
  PostDrawSkyBox: (this: void) => Passive
  /** @client */
  PostDrawTranslucentRenderables: (
    this: void,
    bDrawingDepth: boolean,
    bDrawingSkybox: boolean,
    isDraw3DSkybox: boolean,
  ) => Passive
  /** @client */
  PostDrawViewModel: (this: void, viewmodel: Entity, player: Player, weapon: Weapon, flags: number) => Passive
  PostEntityFireBullets: (this: void, entity: Entity, data: FiredBullet) => boolean | Passive
  /** @server */
  PostEntityTakeDamage: (
    this: void,
    ent: Entity,
    dmginfo: CTakeDamageInfo,
    wasDamageTaken: boolean,
  ) => Passive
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
  PreDrawOpaqueRenderables: (
    this: void,
    isDrawingDepth: boolean,
    isDrawSkybox: boolean,
    isDraw3DSkybox: boolean,
  ) => boolean | Passive
  /** @client */
  PreDrawPlayerHands: (
    this: void,
    hands: Entity,
    vm: Entity,
    ply: Player,
    weapon: Weapon,
    flags: number,
  ) => boolean | Passive
  /** @client */
  PreDrawSkyBox: (this: void) => boolean | Passive
  /** @client */
  PreDrawTranslucentRenderables: (
    this: void,
    isDrawingDepth: boolean,
    isDrawSkybox: boolean,
    isDraw3DSkybox: boolean,
  ) => boolean | Passive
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
  ScalePlayerDamage: (
    this: void,
    ply: Player,
    hitgroup: number,
    dmginfo: CTakeDamageInfo,
  ) => boolean | Passive
  /** @client */
  ScoreboardHide: (this: void) => Passive
  /** @client */
  ScoreboardShow: (this: void) => boolean | Passive
  /** @server */
  SendDeathNotice: (
    this: void,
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
  VariableEdited: (
    this: void,
    ent: Entity,
    ply: Player,
    key: string,
    val: string,
    editor: LuaTable,
  ) => Passive
  VehicleMove: (this: void, ply: Player, veh: Vehicle, mv: CMoveData) => Passive
  /** @server */
  WeaponEquip: (this: void, weapon: Weapon, owner: Player) => Passive
  /** @menu */
  WorkshopDownloadFile: (this: void, id: number, imageID: number, title: string, size: number) => Passive
  /** @menu */
  WorkshopDownloadProgress: (
    this: void,
    id: number,
    imageID: number,
    title: string,
    downloaded: number,
    expected: number,
  ) => Passive
  /** @menu */
  WorkshopDownloadTotals: (this: void, remain: number, total: number) => Passive
  /** @menu */
  WorkshopDownloadedFile: (this: void, id: number, title: string) => Passive
  /** @menu */
  WorkshopEnd: (this: void) => Passive
  /** @menu */
  WorkshopExtractProgress: (
    this: void,
    id: number,
    ImageID: number,
    title: string,
    percent: number,
  ) => Passive
  /** @menu */
  WorkshopStart: (this: void) => Passive
  /** @menu */
  WorkshopSubscriptionsChanged: (this: void) => Passive
  /** @menu */
  WorkshopSubscriptionsMessage: (this: void, message: string) => Passive
  /** @menu */
  WorkshopSubscriptionsProgress: (this: void, num: number, max: number) => Passive
}
export type CommandHandler = (
  this: void,
  player: Player,
  command: string,
  args: string[],
  text: string,
) => void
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
export interface EngineBase {
  [method: string]: (this: void, self: any, ...args: any[]) => any
}

/**
 * Empty runtime base class for a scripted entity. Extend it so `this` inside
 * the class methods is typed as a GMod entity. It is a compile-time-empty
 * class: the engine, not Weld, creates the real entity from the registered
 * table.
 */
export class WeldEntity {}
export interface WeldEntity extends Entity {
  /** The engine base class table (`Base` option). Call as `this.BaseClass.Initialize(this)`. */
  BaseClass: EngineBase
}

/**
 * Empty runtime base class for a weapon (SWEP). Extend it so `this` inside the
 * class methods is typed as a GMod weapon. It is a compile-time-empty class;
 * the engine creates the real weapon from the registered table.
 */
export class WeldWeapon {}
export interface WeldWeapon extends Weapon {
  /** The engine base class table (`Base` option). Call as `this.BaseClass.Initialize(this)`. */
  BaseClass: EngineBase
}

export declare function Sent(options: SentOptions): ClassDecorator
export declare function Swep(options: SwepOptions): ClassDecorator

export declare function Addon(info: Metadata): ClassDecorator
export declare function Gamemode(info: Metadata): ClassDecorator
export declare function Service(info?: { provide: string; version: string }): ClassDecorator
export declare function Hook<K extends keyof HookMap>(name: K): Method<HookMap[K]>
/** GameMethod overrides the GM table, unlike Hook which adds an independent
 * listener. Multi-return engine hooks are excluded until their base-call ABI
 * has an explicit typed lowering. */
export type GameMethodKey = {
  [K in keyof HookMap]: Extract<ReturnType<HookMap[K]>, { readonly __weldMultiReturn: number }> extends never
    ? K
    : never
}[keyof HookMap]
export type GameBase<K extends GameMethodKey> = (
  this: void,
  ...args: Parameters<HookMap[K]>
) => ReturnType<HookMap[K]> | undefined
export declare function GameMethod<K extends GameMethodKey>(
  name: K,
): Method<(this: void, base: GameBase<K>, ...args: Parameters<HookMap[K]>) => ReturnType<HookMap[K]>>
export declare function Command(name: string): Method<CommandHandler>
export declare function Server(): MethodDecorator & ClassDecorator
export declare function Client(): MethodDecorator & ClassDecorator
export declare function Shared(): MethodDecorator & ClassDecorator
export declare function Inject(
  token: string,
  version: string,
  realm?: "server" | "client" | "shared",
): ParameterDecorator
export declare function Optional(): ParameterDecorator

export namespace Logger {
  export function info(message: string) {
    print("[" + __weldId + "] " + message)
  }
  export function warn(message: string) {
    print("[" + __weldId + "] WARNING: " + message)
  }
  export function error(message: string) {
    ErrorNoHalt("[" + __weldId + "] " + message + "\n")
  }
}

export namespace Timers {
  export function create(id: string, seconds: number, repetitions: number, fn: (this: void) => void) {
    const key = __weldId + "." + id
    timer.Create(key, seconds, repetitions, fn)
    const stop = () => timer.Remove(key)
    __weldCleanup(stop)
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
  const wrapped = function (this: void, ...args: any[]): TstlMultiReturn<unknown[]> {
    const result: any = fn(...args)
    if (result === null || result === undefined) return noValues()
    if (
      typeof result === "object" &&
      (result as { __weldMultiReturn?: number }).__weldMultiReturn !== undefined
    ) {
      return unpack(result as unknown[], 1, (result as { __weldMultiReturn: number }).__weldMultiReturn)
    }
    return result
  }
  return wrapped as unknown as F
}

export namespace Hooks {
  export function add<K extends keyof HookMap>(name: K, id: string, fn: HookMap[K]) {
    const key = __weldId + "." + id
    hook.Add(name, key, wrapHook(fn))
    const stop = () => hook.Remove(name, key)
    __weldCleanup(stop)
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
    return () => {
      this.listeners = this.listeners.filter((f) => f !== fn)
    }
  }
  emit(data: T) {
    this.depth++
    const listeners = this.listeners
    for (let i = 0; i < listeners.length; i++) listeners[i](data)
    this.depth--
  }
}

/**
 * Handle returned by file.Open (wiki type file_class). All methods are shared
 * (client and server); the menu realm is not modeled.
 * https://wiki.facepunch.com/gmod/file_class
 */
export interface File {
  Close(): void
  EndOfFile(): boolean
  Flush(): void
  Read(length?: number): string
  ReadBool(): boolean
  ReadByte(): number
  ReadDouble(): number
  ReadFloat(): number
  ReadLine(): string
  ReadLong(): number
  ReadShort(): number
  ReadUInt64(): string
  ReadULong(): number
  ReadUShort(): number
  Seek(pos: number): void
  Size(): number
  Skip(amount: number): number
  Tell(): number
  Write(data: string): void
  WriteBool(value: boolean): void
  WriteByte(value: number): void
  WriteDouble(value: number): void
  WriteFloat(value: number): void
  WriteLong(value: number): void
  WriteShort(value: number): void
  WriteUInt64(value: string): void
  WriteULong(value: number): void
  WriteUShort(value: number): void
}

/**
 * Opaque pixel-visibility handle returned by util.GetPixelVisibleHandle and
 * passed to util.PixelVisible.
 */
export interface PixelVisHandle {}

// Roadmap 1.1 step 5: typed GMod classes/objects.
// Generated from the Facepunch GMod wiki class pages and method pages;
// see .weld-1-1/classes-report.md for counts, realm tags and skipped entries.

export interface Entity {
  Activate(): void
  AddCallback(hook: string, func: (this: void, ...args: unknown[]) => unknown): number
  AddEffects(effect: number): void
  AddEFlags(flag: number): void
  AddFlags(flag: number): void
  /** @server */
  AddGesture(activity: number, autokill?: boolean): number
  /** @server */
  AddGestureSequence(sequence: number, autokill?: boolean): number
  /** @server */
  AddLayeredSequence(sequence: number, priority: number): number
  AddSolidFlags(flags: number): void
  AddSpawnFlags(flag: number): void
  AddToMotionController(physObj: PhysObj): void
  AlignAngles(from: Angle, to: Angle): Angle
  /** @weldAccessor __weld_Alive */
  readonly Alive: Accessor<boolean>
  /** @customName Alive */
  __weld_Alive(): boolean
  /**
   * @client
   * @weldAccessor __weld_BecomeRagdollOnClient
   */
  readonly BecomeRagdollOnClient: Accessor<Entity>
  /**
   * @client
   * @customName BecomeRagdollOnClient
   */
  __weld_BecomeRagdollOnClient(): Entity
  /**
   * @client
   * @weldAccessor __weld_BeingLookedAtByLocalPlayer
   */
  readonly BeingLookedAtByLocalPlayer: Accessor<boolean>
  /**
   * @client
   * @customName BeingLookedAtByLocalPlayer
   */
  __weld_BeingLookedAtByLocalPlayer(): boolean
  /** @server */
  Blocked(entity: Entity): void
  /** @server */
  BodyTarget(origin: Vector, noisy?: boolean): Vector
  BoneHasFlag(boneID: number, flag: number): boolean
  BoneLength(boneID: number): number
  /** @weldAccessor __weld_BoundingRadius */
  readonly BoundingRadius: Accessor<number>
  /** @customName BoundingRadius */
  __weld_BoundingRadius(): number
  CallDTVarProxies(type: string, slot: number, newValue: unknown): void
  CallOnRemove(
    identifier: unknown,
    removeFunc: (this: void, ...args: unknown[]) => unknown,
    ...args: unknown[]
  ): void
  /** @server */
  ClearAllOutputs(outputName?: string): void
  ClearPoseParameters(): void
  CollisionRulesChanged(): void
  CopyBoneMatrix(boneID: number, data: VMatrix): void
  /** @server */
  CreateBoneFollowers(bone_whitelist?: LuaTable): void
  /** @weldAccessor __weld_CreatedByMap */
  readonly CreatedByMap: Accessor<boolean>
  /** @customName CreatedByMap */
  __weld_CreatedByMap(): boolean
  /** @client */
  CreateParticleEffect(particle: string, attachment: number, options?: LuaTable): CNewParticleEffect
  /** @client */
  CreateShadow(): void
  /** @server */
  DeleteOnRemove(entityToRemove: Entity): void
  /** @server */
  DestroyBoneFollowers(): void
  /** @client */
  DestroyShadow(): void
  /** @client */
  DisableMatrix(matrixType: string): void
  DispatchTraceAttack(damageInfo: CTakeDamageInfo, traceRes: LuaTable, dir?: Vector): void
  /** @server */
  Dissolve(type?: number, magnitude?: number, origin?: Vector, delay?: number): void
  /** @server */
  DontDeleteOnRemove(entityToUnremove: Entity): void
  /** @client */
  DrawModel(flags?: number): void
  DrawShadow(shouldDraw: boolean): void
  /** @server */
  DropToFloor(mask?: number, ignoreEnt?: Entity, maxDist?: number): void
  DTVar(type: string, slot: number, name: string): void
  DTVar(type: string, name: string): void
  EmitSound(
    soundName: string,
    soundLevel?: number,
    pitchPercent?: number,
    volume?: number,
    channel?: number,
    soundFlags?: number,
    dsp?: number,
    filter?: CRecipientFilter,
  ): void
  EmitStepSound(isLeftFoot: boolean, volume?: number): void
  /** @server */
  EnableConstraints(toggleConstraints: boolean): void
  EnableCustomCollisions(): void
  /** @client */
  EnableMatrix(matrixType: string, matrix: VMatrix): void
  /** @server */
  Extinguish(): void
  FindBodygroupByName(name: string): number
  /** @server */
  FindGestureLayer(activity: number): number
  /** @server */
  FindGestureSequenceLayer(sequenceID: number): number
  FindTransitionSequence(currentSequence: number, goalSequence: number): number
  /** @server */
  Fire(
    input: string,
    param?: string | number | boolean,
    delay?: number,
    activator?: Entity,
    caller?: Entity,
  ): void
  FireBullets(bulletInfo: Bullet, suppressHostEvents?: boolean): void
  FollowBone(parent: Entity | undefined, boneid: number): void
  ForcePlayerDrop(): void
  FrameAdvance(): void
  /** @weldAccessor __weld_GetAbsVelocity */
  readonly GetAbsVelocity: Accessor<Vector>
  /** @customName GetAbsVelocity */
  __weld_GetAbsVelocity(): Vector
  /** @weldAccessor __weld_GetAnimCount */
  readonly GetAnimCount: Accessor<number>
  /** @customName GetAnimCount */
  __weld_GetAnimCount(): number
  GetAnimInfo(animIndex: number): LuaTable | undefined
  /**
   * @client
   * @weldAccessor __weld_GetAnimTime
   */
  readonly GetAnimTime: Accessor<number>
  /**
   * @client
   * @customName GetAnimTime
   */
  __weld_GetAnimTime(): number
  /** @weldAccessor __weld_GetAnimTimeInterval */
  readonly GetAnimTimeInterval: Accessor<number>
  /** @customName GetAnimTimeInterval */
  __weld_GetAnimTimeInterval(): number
  GetAttachment(attachmentId: number): LuaTable | undefined
  /** @weldAccessor __weld_GetAttachments */
  readonly GetAttachments: Accessor<LuaTable>
  /** @customName GetAttachments */
  __weld_GetAttachments(): LuaTable
  /** @weldAccessor __weld_GetBaseVelocity */
  readonly GetBaseVelocity: Accessor<Vector>
  /** @customName GetBaseVelocity */
  __weld_GetBaseVelocity(): Vector
  /** @weldAccessor __weld_GetBloodColor */
  readonly GetBloodColor: Accessor<number>
  /** @customName GetBloodColor */
  __weld_GetBloodColor(): number
  GetBodygroup(bodyGroupId: number): number
  GetBodygroupCount(bodyGroupId: number): number
  GetBodygroupName(bodyGroupId: number): string
  /** @weldAccessor __weld_GetBodyGroups */
  readonly GetBodyGroups: Accessor<LuaTable>
  /** @customName GetBodyGroups */
  __weld_GetBodyGroups(): LuaTable
  GetBoneContents(bone: number): number
  GetBoneController(boneID: number): number
  /** @weldAccessor __weld_GetBoneCount */
  readonly GetBoneCount: Accessor<number>
  /** @customName GetBoneCount */
  __weld_GetBoneCount(): number
  GetBoneName(index: number): string
  GetBoneParent(bone: number): number
  GetBoneSurfaceProp(bone: number): string
  GetBrushPlane(id: number): [Vector, Vector, number] & { readonly __tstlMultiReturn: unknown }
  /** @weldAccessor __weld_GetBrushPlaneCount */
  readonly GetBrushPlaneCount: Accessor<number>
  /** @customName GetBrushPlaneCount */
  __weld_GetBrushPlaneCount(): number
  /** @weldAccessor __weld_GetBrushSurfaces */
  readonly GetBrushSurfaces: Accessor<LuaTable>
  /** @customName GetBrushSurfaces */
  __weld_GetBrushSurfaces(): LuaTable
  GetCallbacks(hook: string): LuaTable
  GetChildBones(boneid: number): LuaTable
  /** @weldAccessor __weld_GetChildren */
  readonly GetChildren: Accessor<LuaTable>
  /** @customName GetChildren */
  __weld_GetChildren(): LuaTable
  GetCollisionBounds(): [Vector, Vector] & { readonly __tstlMultiReturn: unknown }
  GetColor4Part(): [number, number, number, number] & { readonly __tstlMultiReturn: unknown }
  /** @server */
  GetConstrainedEntities(): [Entity, Entity] & { readonly __tstlMultiReturn: unknown }
  /** @server */
  GetConstrainedPhysObjects(): [PhysObj, PhysObj] & { readonly __tstlMultiReturn: unknown }
  /** @weldAccessor __weld_GetCreationID */
  readonly GetCreationID: Accessor<number>
  /** @customName GetCreationID */
  __weld_GetCreationID(): number
  /** @weldAccessor __weld_GetCreationTime */
  readonly GetCreationTime: Accessor<number>
  /** @customName GetCreationTime */
  __weld_GetCreationTime(): number
  /**
   * @server
   * @weldAccessor __weld_GetCreator
   */
  readonly GetCreator: Accessor<Player>
  /**
   * @server
   * @customName GetCreator
   */
  __weld_GetCreator(): Player
  /** @weldAccessor __weld_GetCustomCollisionCheck */
  readonly GetCustomCollisionCheck: Accessor<boolean>
  /** @customName GetCustomCollisionCheck */
  __weld_GetCustomCollisionCheck(): boolean
  /** @weldAccessor __weld_GetCycle */
  readonly GetCycle: Accessor<number>
  /** @customName GetCycle */
  __weld_GetCycle(): number
  GetDTAngle(key: number): Angle
  GetDTBool(key: number): boolean
  GetDTEntity(key: number): Entity
  GetDTFloat(key: number): number
  GetDTInt(key: number): number
  GetDTString(key: number): string
  GetDTVector(key: number): Vector
  /** @weldAccessor __weld_GetEditingData */
  readonly GetEditingData: Accessor<LuaTable>
  /** @customName GetEditingData */
  __weld_GetEditingData(): LuaTable
  /** @weldAccessor __weld_GetEffects */
  readonly GetEffects: Accessor<number>
  /** @customName GetEffects */
  __weld_GetEffects(): number
  /** @weldAccessor __weld_GetEFlags */
  readonly GetEFlags: Accessor<number>
  /** @customName GetEFlags */
  __weld_GetEFlags(): number
  /** @weldAccessor __weld_GetElasticity */
  readonly GetElasticity: Accessor<number>
  /** @customName GetElasticity */
  __weld_GetElasticity(): number
  /** @weldAccessor __weld_GetFlags */
  readonly GetFlags: Accessor<number>
  /** @customName GetFlags */
  __weld_GetFlags(): number
  GetFlexBounds(flex: number): [number, number] & { readonly __tstlMultiReturn: unknown }
  GetFlexIDByName(name: string): number
  GetFlexName(id: number): string
  /** @weldAccessor __weld_GetFlexNum */
  readonly GetFlexNum: Accessor<number>
  /** @customName GetFlexNum */
  __weld_GetFlexNum(): number
  /** @weldAccessor __weld_GetFlexScale */
  readonly GetFlexScale: Accessor<number>
  /** @customName GetFlexScale */
  __weld_GetFlexScale(): number
  GetFlexType(id: number): string
  GetFlexWeight(flex: number): number
  /** @weldAccessor __weld_GetForward */
  readonly GetForward: Accessor<Vector>
  /** @customName GetForward */
  __weld_GetForward(): Vector
  /** @weldAccessor __weld_GetFriction */
  readonly GetFriction: Accessor<number>
  /** @customName GetFriction */
  __weld_GetFriction(): number
  /** @weldAccessor __weld_GetGroundEntity */
  readonly GetGroundEntity: Accessor<Entity>
  /** @customName GetGroundEntity */
  __weld_GetGroundEntity(): Entity
  /**
   * @server
   * @weldAccessor __weld_GetGroundSpeedVelocity
   */
  readonly GetGroundSpeedVelocity: Accessor<Vector>
  /**
   * @server
   * @customName GetGroundSpeedVelocity
   */
  __weld_GetGroundSpeedVelocity(): Vector
  GetHitBoxBone(hitbox: number, hboxset: number): number
  GetHitBoxBounds(hitbox: number, set: number): [Vector, Vector] & { readonly __tstlMultiReturn: unknown }
  GetHitBoxCount(set: number): number
  GetHitBoxHitGroup(hitbox: number, hitboxset: number): number
  GetHitboxSet(): [number, string] & { readonly __tstlMultiReturn: unknown }
  /** @weldAccessor __weld_GetHitboxSetCount */
  readonly GetHitboxSetCount: Accessor<number>
  /** @customName GetHitboxSetCount */
  __weld_GetHitboxSetCount(): number
  GetInternalVariable(variableName: string): unknown
  /**
   * @server
   * @weldAccessor __weld_GetKeyValues
   */
  readonly GetKeyValues: Accessor<LuaTable>
  /**
   * @server
   * @customName GetKeyValues
   */
  __weld_GetKeyValues(): LuaTable
  GetLayerCycle(layerID: number): number
  GetLayerDuration(layerID: number): number
  GetLayerPlaybackRate(layerID: number): number
  GetLayerSequence(layerID: number): number
  GetLayerWeight(layerID: number): number
  /** @weldAccessor __weld_GetLifeState */
  readonly GetLifeState: Accessor<number>
  /** @customName GetLifeState */
  __weld_GetLifeState(): number
  /**
   * @server
   * @weldAccessor __weld_GetLightingOriginEntity
   */
  readonly GetLightingOriginEntity: Accessor<Entity>
  /**
   * @server
   * @customName GetLightingOriginEntity
   */
  __weld_GetLightingOriginEntity(): Entity
  /** @weldAccessor __weld_GetLocalAngles */
  readonly GetLocalAngles: Accessor<Angle>
  /** @customName GetLocalAngles */
  __weld_GetLocalAngles(): Angle
  /** @weldAccessor __weld_GetLocalAngularVelocity */
  readonly GetLocalAngularVelocity: Accessor<Angle>
  /** @customName GetLocalAngularVelocity */
  __weld_GetLocalAngularVelocity(): Angle
  /** @weldAccessor __weld_GetLocalPos */
  readonly GetLocalPos: Accessor<Vector>
  /** @customName GetLocalPos */
  __weld_GetLocalPos(): Vector
  GetManipulateBoneAngles(boneID: number): Angle
  GetManipulateBoneJiggle(boneID: number): number
  GetManipulateBonePosition(boneId: number): Vector
  GetManipulateBoneScale(boneID: number): Vector
  /** @weldAccessor __weld_GetMaterials */
  readonly GetMaterials: Accessor<LuaTable>
  /** @customName GetMaterials */
  __weld_GetMaterials(): LuaTable
  /**
   * @server
   * @weldAccessor __weld_GetMaterialType
   */
  readonly GetMaterialType: Accessor<number>
  /**
   * @server
   * @customName GetMaterialType
   */
  __weld_GetMaterialType(): number
  GetModelBounds(): [Vector, Vector] & { readonly __tstlMultiReturn: unknown }
  /** @weldAccessor __weld_GetModelContents */
  readonly GetModelContents: Accessor<number>
  /** @customName GetModelContents */
  __weld_GetModelContents(): number
  /**
   * @client
   * @weldAccessor __weld_GetModelPhysBoneCount
   */
  readonly GetModelPhysBoneCount: Accessor<number>
  /**
   * @client
   * @customName GetModelPhysBoneCount
   */
  __weld_GetModelPhysBoneCount(): number
  /** @weldAccessor __weld_GetModelRadius */
  readonly GetModelRadius: Accessor<number>
  /** @customName GetModelRadius */
  __weld_GetModelRadius(): number
  GetModelRenderBounds(): [Vector, Vector] & { readonly __tstlMultiReturn: unknown }
  /** @server */
  GetMomentaryRotButtonPos(turnAngle: Angle): number
  /** @weldAccessor __weld_GetMoveCollide */
  readonly GetMoveCollide: Accessor<number>
  /** @customName GetMoveCollide */
  __weld_GetMoveCollide(): number
  /** @weldAccessor __weld_GetMoveParent */
  readonly GetMoveParent: Accessor<Entity>
  /** @customName GetMoveParent */
  __weld_GetMoveParent(): Entity
  /**
   * @server
   * @weldAccessor __weld_GetName
   */
  readonly GetName: Accessor<string>
  /**
   * @server
   * @customName GetName
   */
  __weld_GetName(): string
  /**
   * @client
   * @weldAccessor __weld_GetNetworkAngles
   */
  readonly GetNetworkAngles: Accessor<Angle>
  /**
   * @client
   * @customName GetNetworkAngles
   */
  __weld_GetNetworkAngles(): Angle
  /** @weldAccessor __weld_GetNetworkOrigin */
  readonly GetNetworkOrigin: Accessor<Vector>
  /** @customName GetNetworkOrigin */
  __weld_GetNetworkOrigin(): Vector
  /** @weldAccessor __weld_GetNetworkVars */
  readonly GetNetworkVars: Accessor<LuaTable>
  /** @customName GetNetworkVars */
  __weld_GetNetworkVars(): LuaTable
  /** @weldAccessor __weld_GetNoDraw */
  readonly GetNoDraw: Accessor<boolean>
  /** @customName GetNoDraw */
  __weld_GetNoDraw(): boolean
  /** @weldAccessor __weld_GetNumBodyGroups */
  readonly GetNumBodyGroups: Accessor<number>
  /** @customName GetNumBodyGroups */
  __weld_GetNumBodyGroups(): number
  /** @weldAccessor __weld_GetNumPoseParameters */
  readonly GetNumPoseParameters: Accessor<number>
  /** @customName GetNumPoseParameters */
  __weld_GetNumPoseParameters(): number
  GetNW2Angle(key: string, fallback?: unknown): unknown
  GetNW2Bool(key: string, fallback?: unknown): unknown
  GetNW2Entity(key: string, fallback?: unknown): unknown
  GetNW2Float(key: string, fallback?: unknown): unknown
  GetNW2Int(key: string, fallback?: unknown): unknown
  GetNW2String(key: string, fallback?: unknown): unknown
  GetNW2Var(key: string, fallback?: unknown): unknown
  GetNW2VarProxy(key: unknown): (this: void, ...args: unknown[]) => unknown
  /** @weldAccessor __weld_GetNW2VarTable */
  readonly GetNW2VarTable: Accessor<LuaTable>
  /** @customName GetNW2VarTable */
  __weld_GetNW2VarTable(): LuaTable
  GetNW2Vector(key: string, fallback?: unknown): unknown
  GetNWAngle(key: string, fallback?: unknown): unknown
  /** @weldAccessor __weld_GetNWVarTable */
  readonly GetNWVarTable: Accessor<LuaTable>
  /** @customName GetNWVarTable */
  __weld_GetNWVarTable(): LuaTable
  /** @weldAccessor __weld_GetParentAttachment */
  readonly GetParentAttachment: Accessor<number>
  /** @customName GetParentAttachment */
  __weld_GetParentAttachment(): number
  /** @weldAccessor __weld_GetParentPhysNum */
  readonly GetParentPhysNum: Accessor<number>
  /** @customName GetParentPhysNum */
  __weld_GetParentPhysNum(): number
  /** @weldAccessor __weld_GetParentWorldTransformMatrix */
  readonly GetParentWorldTransformMatrix: Accessor<VMatrix>
  /** @customName GetParentWorldTransformMatrix */
  __weld_GetParentWorldTransformMatrix(): VMatrix
  /** @weldAccessor __weld_GetPersistent */
  readonly GetPersistent: Accessor<boolean>
  /** @customName GetPersistent */
  __weld_GetPersistent(): boolean
  /** @server */
  GetPhysicsAttacker(timeLimit?: number): Player
  GetPhysicsObjectNum(physNum: number): PhysObj
  /** @weldAccessor __weld_GetPlaybackRate */
  readonly GetPlaybackRate: Accessor<number>
  /** @customName GetPlaybackRate */
  __weld_GetPlaybackRate(): number
  GetPoseParameter(name: string | number): number
  GetPoseParameterName(id: number): string
  GetPoseParameterRange(id: number | string): [number, number] & { readonly __tstlMultiReturn: unknown }
  /**
   * @client
   * @weldAccessor __weld_GetPredictable
   */
  readonly GetPredictable: Accessor<boolean>
  /**
   * @client
   * @customName GetPredictable
   */
  __weld_GetPredictable(): boolean
  /** @weldAccessor __weld_GetRagdollOwner */
  readonly GetRagdollOwner: Accessor<Entity>
  /** @customName GetRagdollOwner */
  __weld_GetRagdollOwner(): Entity
  /**
   * @client
   * @weldAccessor __weld_GetRenderAngles
   */
  readonly GetRenderAngles: Accessor<Angle>
  /**
   * @client
   * @customName GetRenderAngles
   */
  __weld_GetRenderAngles(): Angle
  /** @client */
  GetRenderBounds(): [Vector, Vector] & { readonly __tstlMultiReturn: unknown }
  /** @weldAccessor __weld_GetRenderFX */
  readonly GetRenderFX: Accessor<number>
  /** @customName GetRenderFX */
  __weld_GetRenderFX(): number
  /**
   * @client
   * @weldAccessor __weld_GetRenderGroup
   */
  readonly GetRenderGroup: Accessor<number>
  /**
   * @client
   * @customName GetRenderGroup
   */
  __weld_GetRenderGroup(): number
  /** @weldAccessor __weld_GetRenderMode */
  readonly GetRenderMode: Accessor<number>
  /** @customName GetRenderMode */
  __weld_GetRenderMode(): number
  /**
   * @client
   * @weldAccessor __weld_GetRenderOrigin
   */
  readonly GetRenderOrigin: Accessor<Vector>
  /**
   * @client
   * @customName GetRenderOrigin
   */
  __weld_GetRenderOrigin(): Vector
  /** @weldAccessor __weld_GetRight */
  readonly GetRight: Accessor<Vector>
  /** @customName GetRight */
  __weld_GetRight(): Vector
  GetRotatedAABB(min: Vector, max: Vector): [Vector, Vector] & { readonly __tstlMultiReturn: unknown }
  GetSaveTable(showAll?: boolean): LuaTable
  /** @weldAccessor __weld_GetSequence */
  readonly GetSequence: Accessor<number>
  /** @customName GetSequence */
  __weld_GetSequence(): number
  GetSequenceActivity(seq: number): number
  GetSequenceActivityName(sequenceId: number): string
  /** @weldAccessor __weld_GetSequenceCount */
  readonly GetSequenceCount: Accessor<number>
  /** @customName GetSequenceCount */
  __weld_GetSequenceCount(): number
  GetSequenceGroundSpeed(sequenceId: number): number
  GetSequenceInfo(sequenceId: number): LuaTable
  /** @weldAccessor __weld_GetSequenceList */
  readonly GetSequenceList: Accessor<LuaTable>
  /** @customName GetSequenceList */
  __weld_GetSequenceList(): LuaTable
  GetSequenceMoveDist(sequenceId: number): number
  GetSequenceMovement(
    sequenceId: number,
    startCycle?: number,
    endCyclnde?: number,
  ): [boolean, Vector, Angle] & { readonly __tstlMultiReturn: unknown }
  /** @server */
  GetSequenceMoveYaw(seq: number): number
  GetSequenceName(index: number): string
  GetSequenceVelocity(sequenceId: number, cycle: number): Vector
  /** @weldAccessor __weld_GetShouldPlayPickupSound */
  readonly GetShouldPlayPickupSound: Accessor<boolean>
  /** @customName GetShouldPlayPickupSound */
  __weld_GetShouldPlayPickupSound(): boolean
  /** @weldAccessor __weld_GetShouldServerRagdoll */
  readonly GetShouldServerRagdoll: Accessor<boolean>
  /** @customName GetShouldServerRagdoll */
  __weld_GetShouldServerRagdoll(): boolean
  /** @weldAccessor __weld_GetSkin */
  readonly GetSkin: Accessor<number>
  /** @customName GetSkin */
  __weld_GetSkin(): number
  /** @weldAccessor __weld_GetSolidFlags */
  readonly GetSolidFlags: Accessor<number>
  /** @customName GetSolidFlags */
  __weld_GetSolidFlags(): number
  /** @weldAccessor __weld_GetSpawnEffect */
  readonly GetSpawnEffect: Accessor<boolean>
  /** @customName GetSpawnEffect */
  __weld_GetSpawnEffect(): boolean
  /** @weldAccessor __weld_GetSpawnFlags */
  readonly GetSpawnFlags: Accessor<number>
  /** @customName GetSpawnFlags */
  __weld_GetSpawnFlags(): number
  GetSubMaterial(index: number): string
  /** @weldAccessor __weld_GetSubModels */
  readonly GetSubModels: Accessor<LuaTable>
  /** @customName GetSubModels */
  __weld_GetSubModels(): LuaTable
  GetSurroundingBounds(): [Vector, Vector] & { readonly __tstlMultiReturn: unknown }
  /** @weldAccessor __weld_GetTable */
  readonly GetTable: Accessor<LuaTable>
  /** @customName GetTable */
  __weld_GetTable(): LuaTable
  /** @weldAccessor __weld_GetTouchTrace */
  readonly GetTouchTrace: Accessor<TraceResult>
  /** @customName GetTouchTrace */
  __weld_GetTouchTrace(): TraceResult
  /** @weldAccessor __weld_GetTransmitWithParent */
  readonly GetTransmitWithParent: Accessor<boolean>
  /** @customName GetTransmitWithParent */
  __weld_GetTransmitWithParent(): boolean
  /**
   * @server
   * @weldAccessor __weld_GetUnFreezable
   */
  readonly GetUnFreezable: Accessor<boolean>
  /**
   * @server
   * @customName GetUnFreezable
   */
  __weld_GetUnFreezable(): boolean
  /** @weldAccessor __weld_GetUp */
  readonly GetUp: Accessor<Vector>
  /** @customName GetUp */
  __weld_GetUp(): Vector
  GetVar(key: unknown, defaultValue?: unknown): unknown
  /** @weldAccessor __weld_GetWorldTransformMatrix */
  readonly GetWorldTransformMatrix: Accessor<VMatrix>
  /** @customName GetWorldTransformMatrix */
  __weld_GetWorldTransformMatrix(): VMatrix
  GibBreakClient(force: Vector, clr?: GameColor): void
  GibBreakServer(force: Vector): void
  /** @weldAccessor __weld_HasBoneManipulations */
  readonly HasBoneManipulations: Accessor<boolean>
  /** @customName HasBoneManipulations */
  __weld_HasBoneManipulations(): boolean
  /** @weldAccessor __weld_HasFlexManipulatior */
  readonly HasFlexManipulatior: Accessor<boolean>
  /** @customName HasFlexManipulatior */
  __weld_HasFlexManipulatior(): boolean
  HasSpawnFlags(spawnFlags: number): boolean
  /** @server */
  HeadTarget(origin: Vector): Vector
  /** @server */
  Ignite(length: number, radius?: number): void
  /** @server */
  Input(input: string, activator?: Entity, caller?: Entity, param?: string | number | boolean): void
  InstallDataTable(): void
  /** @client */
  InvalidateBoneCache(): void
  /** @weldAccessor __weld_IsConstrained */
  readonly IsConstrained: Accessor<boolean>
  /** @customName IsConstrained */
  __weld_IsConstrained(): boolean
  /**
   * @server
   * @weldAccessor __weld_IsConstraint
   */
  readonly IsConstraint: Accessor<boolean>
  /**
   * @server
   * @customName IsConstraint
   */
  __weld_IsConstraint(): boolean
  /** @weldAccessor __weld_IsDormant */
  readonly IsDormant: Accessor<boolean>
  /** @customName IsDormant */
  __weld_IsDormant(): boolean
  IsEffectActive(effect: number): boolean
  IsEFlagSet(flag: number): boolean
  IsFlagSet(flag: number): boolean
  /**
   * @server
   * @weldAccessor __weld_IsInWorld
   */
  readonly IsInWorld: Accessor<boolean>
  /**
   * @server
   * @customName IsInWorld
   */
  __weld_IsInWorld(): boolean
  /**
   * @server
   * @weldAccessor __weld_IsLagCompensated
   */
  readonly IsLagCompensated: Accessor<boolean>
  /**
   * @server
   * @customName IsLagCompensated
   */
  __weld_IsLagCompensated(): boolean
  IsLineOfSightClear(target: Vector): boolean
  /** @weldAccessor __weld_IsMarkedForDeletion */
  readonly IsMarkedForDeletion: Accessor<boolean>
  /** @customName IsMarkedForDeletion */
  __weld_IsMarkedForDeletion(): boolean
  /** @weldAccessor __weld_IsNextBot */
  readonly IsNextBot: Accessor<boolean>
  /** @customName IsNextBot */
  __weld_IsNextBot(): boolean
  /** @weldAccessor __weld_IsNPC */
  readonly IsNPC: Accessor<boolean>
  /** @customName IsNPC */
  __weld_IsNPC(): boolean
  /** @weldAccessor __weld_IsOnFire */
  readonly IsOnFire: Accessor<boolean>
  /** @customName IsOnFire */
  __weld_IsOnFire(): boolean
  /** @weldAccessor __weld_IsOnGround */
  readonly IsOnGround: Accessor<boolean>
  /** @customName IsOnGround */
  __weld_IsOnGround(): boolean
  /**
   * @server
   * @weldAccessor __weld_IsPlayerHolding
   */
  readonly IsPlayerHolding: Accessor<boolean>
  /**
   * @server
   * @customName IsPlayerHolding
   */
  __weld_IsPlayerHolding(): boolean
  /** @server */
  IsPlayingGesture(activity: number): boolean
  IsPointInBounds(point: Vector): boolean
  /** @weldAccessor __weld_IsRagdoll */
  readonly IsRagdoll: Accessor<boolean>
  /** @customName IsRagdoll */
  __weld_IsRagdoll(): boolean
  /** @weldAccessor __weld_IsScripted */
  readonly IsScripted: Accessor<boolean>
  /** @customName IsScripted */
  __weld_IsScripted(): boolean
  /** @weldAccessor __weld_IsSequenceFinished */
  readonly IsSequenceFinished: Accessor<boolean>
  /** @customName IsSequenceFinished */
  __weld_IsSequenceFinished(): boolean
  /** @weldAccessor __weld_IsSolid */
  readonly IsSolid: Accessor<boolean>
  /** @customName IsSolid */
  __weld_IsSolid(): boolean
  IsValidLayer(layerID: number): boolean
  /** @weldAccessor __weld_IsVehicle */
  readonly IsVehicle: Accessor<boolean>
  /** @customName IsVehicle */
  __weld_IsVehicle(): boolean
  /** @weldAccessor __weld_IsWeapon */
  readonly IsWeapon: Accessor<boolean>
  /** @customName IsWeapon */
  __weld_IsWeapon(): boolean
  /** @weldAccessor __weld_IsWidget */
  readonly IsWidget: Accessor<boolean>
  /** @customName IsWidget */
  __weld_IsWidget(): boolean
  /** @weldAccessor __weld_IsWorld */
  readonly IsWorld: Accessor<boolean>
  /** @customName IsWorld */
  __weld_IsWorld(): boolean
  LocalToWorld(lpos: Vector): Vector
  LocalToWorldAngles(ang: Angle): Angle
  LookupAttachment(attachmentName: string): number
  LookupPoseParameter(name: string): number
  LookupSequence(name: string): [number, number] & { readonly __tstlMultiReturn: unknown }
  MakePhysicsObjectAShadow(allowPhysicsMovement?: boolean, allowPhysicsRotation?: boolean): void
  ManipulateBoneAngles(boneID: number, ang: Angle, networking?: boolean): void
  ManipulateBoneJiggle(boneID: number, type: number): void
  ManipulateBonePosition(boneID: number, pos: Vector, networking?: boolean): void
  ManipulateBoneScale(boneID: number, scale: Vector): void
  /** @weldAccessor __weld_MapCreationID */
  readonly MapCreationID: Accessor<number>
  /** @customName MapCreationID */
  __weld_MapCreationID(): number
  /** @client */
  MarkShadowAsDirty(): void
  MuzzleFlash(): void
  NearestPoint(position: Vector): Vector
  NetworkVar(type: string, slot: number, name: string, extended?: LuaTable): void
  NetworkVar(type: string, name: string, extended?: LuaTable): void
  NetworkVarElement(type: string, slot: number, element: string, name: string, extended?: LuaTable): void
  NetworkVarElement(type: string, element: string, name: string, extended?: LuaTable): void
  NetworkVarNotify(name: string, callback: (this: void, ...args: unknown[]) => unknown): void
  NextThink(timestamp: number): void
  /** @weldAccessor __weld_OBBCenter */
  readonly OBBCenter: Accessor<Vector>
  /** @customName OBBCenter */
  __weld_OBBCenter(): Vector
  /** @weldAccessor __weld_OBBMaxs */
  readonly OBBMaxs: Accessor<Vector>
  /** @customName OBBMaxs */
  __weld_OBBMaxs(): Vector
  /** @weldAccessor __weld_OBBMins */
  readonly OBBMins: Accessor<Vector>
  /** @customName OBBMins */
  __weld_OBBMins(): Vector
  /** @weldAccessor __weld_ObjectCaps */
  readonly ObjectCaps: Accessor<number>
  /** @customName ObjectCaps */
  __weld_ObjectCaps(): number
  /** @weldAccessor __weld_OnGround */
  readonly OnGround: Accessor<boolean>
  /** @customName OnGround */
  __weld_OnGround(): boolean
  /** @server */
  PassesDamageFilter(dmg: CTakeDamageInfo): boolean
  /** @server */
  PassesFilter(caller: Entity, ent: Entity): boolean
  PhysicsDestroy(): void
  PhysicsFromMesh(vertices: LuaTable, surfaceprop?: string, massCenterOveride?: Vector): boolean
  PhysicsInit(solidType: number, massCenterOverride?: Vector): boolean
  PhysicsInitBox(mins: Vector, maxs: Vector, surfaceprop?: string, massCenterOverride?: Vector): boolean
  PhysicsInitConvex(points: LuaTable, surfaceprop?: string, massCenterOverride?: Vector): boolean
  PhysicsInitMultiConvex(vertices: LuaTable, surfaceprop?: string, massCenterOverride?: Vector): boolean
  PhysicsInitShadow(allowPhysicsMovement?: boolean, allowPhysicsRotation?: boolean): boolean
  PhysicsInitSphere(radius: number, physmat?: string): boolean
  PhysicsInitStatic(solidType: number): boolean
  PhysWake(): void
  /** @server */
  PlayScene(scene: string, delay?: number): [number, Entity] & { readonly __tstlMultiReturn: unknown }
  /** @server */
  PointAtEntity(target: Entity): void
  /**
   * @server
   * @weldAccessor __weld_PrecacheGibs
   */
  readonly PrecacheGibs: Accessor<number>
  /**
   * @server
   * @customName PrecacheGibs
   */
  __weld_PrecacheGibs(): number
  /** @server */
  RagdollSolve(): void
  /** @server */
  RagdollStopControlling(): void
  /** @server */
  RagdollUpdatePhysics(): void
  Remove(): void
  RemoveAllDecals(): void
  /** @server */
  RemoveAllGestures(): void
  RemoveCallback(hook: string, callbackid: number): void
  RemoveCallOnRemove(identifier: unknown): void
  RemoveEffects(effect: number): void
  RemoveEFlags(flag: number): void
  RemoveFlags(flag: number): void
  RemoveFromMotionController(physObj: PhysObj): void
  /** @server */
  RemoveGesture(activity: number): void
  /** @server */
  RemoveInternalConstraint(num?: number): void
  /** @server */
  RemoveLayer(layerID: number): void
  RemoveSolidFlags(flags: number): void
  RemoveSpawnFlags(flag: number): void
  ResetSequence(sequence: number | string): void
  ResetSequenceInfo(): void
  /** @server */
  Respawn(): void
  /** @server */
  RestartGesture(activity: number, addIfMissing?: boolean, autokill?: boolean): void
  RestoreNetworkVars(data: LuaTable): void
  SelectWeightedSequence(act: number): number
  SelectWeightedSequenceFromModifiers(act: number, modifiers: LuaTable): number
  SelectWeightedSequenceSeeded(act: number, seed: number): number
  SendViewModelMatchingSequence(seq: number): void
  SequenceDuration(seqid?: number): number
  SetAbsVelocity(velocity: Vector): void
  /** @client */
  SetAnimTime(time: number): void
  /** @server */
  SetBloodColor(bloodColor: number): void
  SetBodygroup(bodyGroupId: number, subModelId: number): void
  SetBodyGroups(subModelIds: string): void
  SetBoneController(boneControllerID: number, value: number): void
  SetBoneMatrix(boneid: number, matrix: VMatrix): void
  SetCollisionBounds(mins: Vector, maxs: Vector): void
  SetCollisionBoundsWS(vec1: Vector, vec2: Vector): void
  SetColor4Part(r: number, g: number, b: number, a: number): void
  /** @server */
  SetCreator(ply?: Player): void
  SetCustomCollisionCheck(enable: boolean): void
  SetCycle(value: number): void
  SetDTAngle(key: number, ang: Angle): void
  SetDTBool(key: number, bool: boolean): void
  SetDTEntity(key: number, ent: Entity): void
  SetDTFloat(key: number, float: number): void
  SetDTInt(key: number, integer: number): void
  SetDTString(key: number, str: string): void
  SetDTVector(key: number, vec: Vector): void
  SetElasticity(elasticity: number): void
  SetEntity(name: string, entity: Entity): void
  SetEyeTarget(pos: Vector): void
  SetFlexScale(scale: number): void
  SetFlexWeight(flex: number, weight: number): void
  SetFriction(friction: number): void
  SetGroundEntity(ground: Entity): void
  SetHitboxSet(id: number): void
  SetIK(useIK?: boolean): void
  SetKeyValue(key: string, value: string | number): void
  /** @server */
  SetLagCompensated(enable: boolean): void
  /** @server */
  SetLayerAutokill(layerID: number, autoKill: boolean): void
  SetLayerBlendIn(layerID: number, blendIn: number): void
  SetLayerBlendOut(layerID: number, blendOut: number): void
  SetLayerCycle(layerID: number, cycle: number): void
  SetLayerDuration(layerID: number, duration: number): void
  /** @server */
  SetLayerLooping(layerID: number, loop: boolean): void
  SetLayerPlaybackRate(layerID: number, rate: number): void
  /** @server */
  SetLayerPriority(layerID: number, priority: number): void
  SetLayerSequence(layerID: number, seq: number): void
  SetLayerWeight(layerID: number, weight: number): void
  /** @client */
  SetLegacyTransform(enabled: boolean): void
  /** @server */
  SetLightingOriginEntity(lightOrigin: Entity): void
  SetLocalAngles(ang: Angle): void
  SetLocalAngularVelocity(angVel: Angle): void
  SetLocalPos(pos: Vector): void
  SetLocalVelocity(velocity: Vector): void
  /** @client */
  SetLOD(lod?: number): void
  SetModelName(modelname: string): void
  SetMoveCollide(moveCollideType: number): void
  SetMoveParent(Parent: Entity): void
  /** @server */
  SetName(mappingName: string): void
  /** @client */
  SetNetworkAngles(angle: Angle): void
  SetNetworked2Float(key: string, value: number): void
  SetNetworked2VarProxy(name: string, callback: (this: void, ...args: unknown[]) => unknown): void
  /** @server */
  SetNetworkKeyValue(key: string, value: string): boolean
  SetNetworkOrigin(origin: Vector): void
  /** @server */
  SetNetworkVarsFromMapInput(name: string, param: string): boolean
  /** @client */
  SetNextClientThink(nextthink: number): void
  SetNotSolid(IsNotSolid: boolean): void
  SetNW2Angle(key: string, value: Angle): void
  SetNW2Bool(key: string, value: boolean): void
  SetNW2Entity(key: string, value: Entity): void
  SetNW2Float(key: string, value: number): void
  SetNW2Int(key: string, value: number): void
  SetNW2String(key: string, value: string): void
  SetNW2Var(key: string, value: unknown): void
  SetNW2VarProxy(key: string, callback: (this: void, ...args: unknown[]) => unknown): void
  SetNW2Vector(key: string, value: Vector): void
  SetNWAngle(key: string, value: Angle): void
  SetNWVarProxy(key: string, callback: (this: void, ...args: unknown[]) => unknown): void
  SetParentPhysNum(bone: number): void
  SetPersistent(persist: boolean): void
  /** @server */
  SetPhysConstraintObjects(Phys1: PhysObj, Phys2: PhysObj): void
  /** @server */
  SetPhysicsAttacker(ent: Player, timeLimit?: number): void
  SetPlaybackRate(fSpeed: number): void
  SetPoseParameter(poseName: string | number, poseValue: number): void
  /** @client */
  SetPredictable(setPredictable: boolean): void
  /** @server */
  SetPreventTransmit(player: Player | CRecipientFilter | LuaTable, stopTransmitting: boolean): void
  /** @server */
  SetRagdollAng(boneid: number, pos: Angle): void
  /** @server */
  SetRagdollBuildFunction(builder: (this: void, ...args: unknown[]) => unknown): void
  /** @server */
  SetRagdollPos(boneid: number, pos: Vector): void
  /** @client */
  SetRenderAngles(newAngles?: Angle | undefined): void
  /** @client */
  SetRenderBounds(mins: Vector, maxs: Vector, add?: Vector): void
  /** @client */
  SetRenderBoundsWS(mins: Vector, maxs: Vector, add?: Vector): void
  /** @client */
  SetRenderClipPlane(planeNormal: Vector, planePosition: number): void
  /** @client */
  SetRenderClipPlaneEnabled(enabled: boolean): void
  SetRenderFX(renderFX: number): void
  SetRenderMode(renderMode: number): void
  /** @client */
  SetRenderOrigin(newOrigin?: Vector | undefined): void
  SetSaveValue(name: string, value: unknown): boolean
  SetSequence(sequence: number | string): number
  SetShouldPlayPickupSound(playsound?: boolean): void
  SetShouldServerRagdoll(serverragdoll: boolean): void
  SetSkin(skinIndex: number): void
  SetSolidFlags(flags: number): void
  SetSpawnEffect(spawnEffect: boolean): void
  SetSpawnFlags(flags: number): void
  SetSubMaterial(index?: number, material?: string): void
  SetSurroundingBounds(min: Vector, max: Vector): void
  SetSurroundingBoundsType(bounds: number): void
  SetTable(tab: LuaTable): void
  SetTransmitWithParent(onoff: boolean): void
  /** @server */
  SetTrigger(maketrigger: boolean): void
  /** @server */
  SetUnFreezable(freezable?: boolean): void
  /** @client */
  SetupBones(): void
  /** @client */
  SetupPhonemeMappings(fileRoot: string): void
  /** @server */
  SetUseType(useType: number): void
  SetVar(key: unknown, value: unknown): void
  SetWeaponModel(viewModel: string, weapon?: Weapon): void
  /** @weldAccessor __weld_SkinCount */
  readonly SkinCount: Accessor<number>
  /** @customName SkinCount */
  __weld_SkinCount(): number
  /** @client */
  SnatchModelInstance(srcEntity: Entity): boolean
  Spawn(): void
  StartLoopingSound(sound: string): number
  StartMotionController(): void
  /** @client */
  StopAndDestroyParticles(): void
  StopLoopingSound(id: number): void
  StopMotionController(): void
  /** @client */
  StopParticleEmission(): void
  StopParticles(): void
  /** @client */
  StopParticlesNamed(name: string): void
  /** @client */
  StopParticlesWithNameAndAttachment(name: string, attachment: number): void
  StopSound(sound: string): void
  /** @server */
  TakeDamageInfo(damageInfo: CTakeDamageInfo): void
  /** @server */
  TakePhysicsDamage(dmginfo: CTakeDamageInfo): void
  /** @server */
  TestPVS(testPoint: Vector | Entity): boolean
  TranslateBoneToPhysBone(boneID: number): number
  TranslatePhysBoneToBone(physNum: number): number
  /** @server */
  UpdateBoneFollowers(): void
  /** @client */
  UpdateShadow(): void
  /** @server */
  Use(activator: Entity, caller?: Entity, useType?: number, value?: number): void
  UseClientSideAnimation(): void
  UseTriggerBounds(enable: boolean, boundSize?: number): void
  /** @weldAccessor __weld_ViewModelIndex */
  readonly ViewModelIndex: Accessor<number>
  /** @customName ViewModelIndex */
  __weld_ViewModelIndex(): number
  /** @server */
  Visible(target: Entity): boolean
  /** @server */
  VisibleVec(pos: Vector): boolean
  /** @weldAccessor __weld_WaterLevel */
  readonly WaterLevel: Accessor<number>
  /** @customName WaterLevel */
  __weld_WaterLevel(): number
  Weapon_SetActivity(act: number, duration: number): void
  Weapon_TranslateActivity(act: number): number
  WorldSpaceAABB(): [Vector, Vector] & { readonly __tstlMultiReturn: unknown }
  WorldToLocal(wpos: Vector): Vector
  WorldToLocalAngles(ang: Angle): Angle
}

export interface Player {
  /** @weldAccessor __weld_AccountID */
  readonly AccountID: Accessor<number>
  /** @customName AccountID */
  __weld_AccountID(): number
  /** @server */
  AddCleanup(type: string, ent: Entity): void
  AddCount(str: string, ent: Entity): void
  /** @server */
  AddDeaths(count: number): void
  /** @server */
  AddFrags(count: number): void
  /** @server */
  AddFrozenPhysicsObject(ent: Entity, physobj: PhysObj): void
  /** @client */
  AddPlayerOption(
    name: string,
    timeout: number,
    vote_callback: (this: void, ...args: unknown[]) => unknown,
    draw_callback: (this: void, ...args: unknown[]) => unknown,
  ): void
  AddVCDSequenceToGestureSlot(slot: number, sequenceId: number, cycle: number, autokill?: boolean): void
  /** @server */
  AllowImmediateDecalPainting(allow: boolean): void
  AnimResetGestureSlot(slot: number): void
  AnimRestartGesture(slot: number, activity: number, autokill?: boolean): void
  AnimRestartMainSequence(): void
  AnimSetGestureSequence(slot: number, sequenceID: number): void
  AnimSetGestureWeight(slot: number, weight: number): void
  /** @server */
  Ban(minutes: number, kick?: boolean): void
  /** @weldAccessor __weld_CanUseFlashlight */
  readonly CanUseFlashlight: Accessor<boolean>
  /** @customName CanUseFlashlight */
  __weld_CanUseFlashlight(): boolean
  CheckLimit(str: string): boolean
  ConCommand(command: string, skip_queue?: boolean): void
  /** @server */
  CreateRagdoll(): void
  /** @server */
  CrosshairDisable(): void
  /** @server */
  CrosshairEnable(): void
  /** @weldAccessor __weld_Crouching */
  readonly Crouching: Accessor<boolean>
  /** @customName Crouching */
  __weld_Crouching(): boolean
  /** @weldAccessor __weld_Deaths */
  readonly Deaths: Accessor<number>
  /** @customName Deaths */
  __weld_Deaths(): number
  DebugInfo(): void
  /** @server */
  DetonateTripmines(): void
  /** @server */
  DisableWorldClicking(disable: boolean): void
  DoAnimationEvent(data: number): void
  DoAttackEvent(): void
  DoCustomAnimEvent(event: number, data: number): void
  DoReloadEvent(): void
  DoSecondaryAttack(): void
  DrawViewModel(draw: boolean, vm?: number): void
  /** @server */
  DrawWorldModel(draw: boolean): void
  /** @server */
  DropNamedWeapon(className: string, target?: Vector, velocity?: Vector): void
  /** @server */
  DropObject(entity?: Entity): void
  /** @server */
  DropWeapon(weapon?: Weapon, target?: Vector, velocity?: Vector): void
  /** @server */
  EnterVehicle(vehicle: Vehicle): void
  /** @server */
  EquipSuit(playEffects?: boolean): void
  /** @server */
  ExitLadder(): void
  /** @server */
  ExitVehicle(): void
  /** @server */
  Flashlight(isOn: boolean): void
  /** @weldAccessor __weld_FlashlightIsOn */
  readonly FlashlightIsOn: Accessor<boolean>
  /** @customName FlashlightIsOn */
  __weld_FlashlightIsOn(): boolean
  /** @weldAccessor __weld_Frags */
  readonly Frags: Accessor<number>
  /** @customName Frags */
  __weld_Frags(): number
  /**
   * @server
   * @weldAccessor __weld_GetActivity
   */
  readonly GetActivity: Accessor<number>
  /**
   * @server
   * @customName GetActivity
   */
  __weld_GetActivity(): number
  /** @weldAccessor __weld_GetAllowFullRotation */
  readonly GetAllowFullRotation: Accessor<boolean>
  /** @customName GetAllowFullRotation */
  __weld_GetAllowFullRotation(): boolean
  /** @weldAccessor __weld_GetAllowWeaponsInVehicle */
  readonly GetAllowWeaponsInVehicle: Accessor<boolean>
  /** @customName GetAllowWeaponsInVehicle */
  __weld_GetAllowWeaponsInVehicle(): boolean
  /** @weldAccessor __weld_GetAmmo */
  readonly GetAmmo: Accessor<LuaTable>
  /** @customName GetAmmo */
  __weld_GetAmmo(): LuaTable
  /** @weldAccessor __weld_GetAvoidPlayers */
  readonly GetAvoidPlayers: Accessor<boolean>
  /** @customName GetAvoidPlayers */
  __weld_GetAvoidPlayers(): boolean
  /** @weldAccessor __weld_GetCanWalk */
  readonly GetCanWalk: Accessor<boolean>
  /** @customName GetCanWalk */
  __weld_GetCanWalk(): boolean
  /** @weldAccessor __weld_GetCanZoom */
  readonly GetCanZoom: Accessor<boolean>
  /** @customName GetCanZoom */
  __weld_GetCanZoom(): boolean
  /** @weldAccessor __weld_GetClassID */
  readonly GetClassID: Accessor<number>
  /** @customName GetClassID */
  __weld_GetClassID(): number
  GetCount(type: string, minus?: number): number
  /** @weldAccessor __weld_GetCurrentCommand */
  readonly GetCurrentCommand: Accessor<CUserCmd>
  /** @customName GetCurrentCommand */
  __weld_GetCurrentCommand(): CUserCmd
  /** @weldAccessor __weld_GetCurrentViewOffset */
  readonly GetCurrentViewOffset: Accessor<Vector>
  /** @customName GetCurrentViewOffset */
  __weld_GetCurrentViewOffset(): Vector
  /** @weldAccessor __weld_GetDrivingEntity */
  readonly GetDrivingEntity: Accessor<Entity>
  /** @customName GetDrivingEntity */
  __weld_GetDrivingEntity(): Entity
  /** @weldAccessor __weld_GetDrivingMode */
  readonly GetDrivingMode: Accessor<number>
  /** @customName GetDrivingMode */
  __weld_GetDrivingMode(): number
  /** @weldAccessor __weld_GetDuckSpeed */
  readonly GetDuckSpeed: Accessor<number>
  /** @customName GetDuckSpeed */
  __weld_GetDuckSpeed(): number
  /** @weldAccessor __weld_GetEntityInUse */
  readonly GetEntityInUse: Accessor<Entity>
  /** @customName GetEntityInUse */
  __weld_GetEntityInUse(): Entity
  /**
   * @client
   * @weldAccessor __weld_GetFlashlightColor
   */
  readonly GetFlashlightColor: Accessor<GameColor>
  /**
   * @client
   * @customName GetFlashlightColor
   */
  __weld_GetFlashlightColor(): GameColor
  /**
   * @client
   * @weldAccessor __weld_GetFriendStatus
   */
  readonly GetFriendStatus: Accessor<string>
  /**
   * @client
   * @customName GetFriendStatus
   */
  __weld_GetFriendStatus(): string
  /** @weldAccessor __weld_GetHoveredWidget */
  readonly GetHoveredWidget: Accessor<Entity>
  /** @customName GetHoveredWidget */
  __weld_GetHoveredWidget(): Entity
  GetHull(): [Vector, Vector] & { readonly __tstlMultiReturn: unknown }
  GetHullDuck(): [Vector, Vector] & { readonly __tstlMultiReturn: unknown }
  /** @weldAccessor __weld_GetLadderClimbSpeed */
  readonly GetLadderClimbSpeed: Accessor<number>
  /** @customName GetLadderClimbSpeed */
  __weld_GetLadderClimbSpeed(): number
  /** @weldAccessor __weld_GetLaggedMovementValue */
  readonly GetLaggedMovementValue: Accessor<number>
  /** @customName GetLaggedMovementValue */
  __weld_GetLaggedMovementValue(): number
  /** @weldAccessor __weld_GetNoCollideWithTeammates */
  readonly GetNoCollideWithTeammates: Accessor<boolean>
  /** @customName GetNoCollideWithTeammates */
  __weld_GetNoCollideWithTeammates(): boolean
  /** @weldAccessor __weld_GetObserverTarget */
  readonly GetObserverTarget: Accessor<Entity>
  /** @customName GetObserverTarget */
  __weld_GetObserverTarget(): Entity
  /** @weldAccessor __weld_GetPlayerColor */
  readonly GetPlayerColor: Accessor<Vector>
  /** @customName GetPlayerColor */
  __weld_GetPlayerColor(): Vector
  /** @weldAccessor __weld_GetPlayerInfo */
  readonly GetPlayerInfo: Accessor<LuaTable>
  /** @customName GetPlayerInfo */
  __weld_GetPlayerInfo(): LuaTable
  /** @server */
  GetPreferredCarryAngles(carryEnt: Entity): Angle
  /** @weldAccessor __weld_GetPressedWidget */
  readonly GetPressedWidget: Accessor<Entity>
  /** @customName GetPressedWidget */
  __weld_GetPressedWidget(): Entity
  /** @weldAccessor __weld_GetPreviousWeapon */
  readonly GetPreviousWeapon: Accessor<Entity>
  /** @customName GetPreviousWeapon */
  __weld_GetPreviousWeapon(): Entity
  /** @weldAccessor __weld_GetRagdollEntity */
  readonly GetRagdollEntity: Accessor<Entity>
  /** @customName GetRagdollEntity */
  __weld_GetRagdollEntity(): Entity
  /** @weldAccessor __weld_GetShootPos */
  readonly GetShootPos: Accessor<Vector>
  /** @customName GetShootPos */
  __weld_GetShootPos(): Vector
  /** @weldAccessor __weld_GetSlowWalkSpeed */
  readonly GetSlowWalkSpeed: Accessor<number>
  /** @customName GetSlowWalkSpeed */
  __weld_GetSlowWalkSpeed(): number
  /** @weldAccessor __weld_GetStepSize */
  readonly GetStepSize: Accessor<number>
  /** @customName GetStepSize */
  __weld_GetStepSize(): number
  /** @weldAccessor __weld_GetSuitPower */
  readonly GetSuitPower: Accessor<number>
  /** @customName GetSuitPower */
  __weld_GetSuitPower(): number
  /**
   * @server
   * @weldAccessor __weld_GetTimeoutSeconds
   */
  readonly GetTimeoutSeconds: Accessor<number>
  /**
   * @server
   * @customName GetTimeoutSeconds
   */
  __weld_GetTimeoutSeconds(): number
  GetTool(mode?: string): LuaTable
  /** @weldAccessor __weld_GetUnDuckSpeed */
  readonly GetUnDuckSpeed: Accessor<number>
  /** @customName GetUnDuckSpeed */
  __weld_GetUnDuckSpeed(): number
  /** @weldAccessor __weld_GetUseEntity */
  readonly GetUseEntity: Accessor<Entity>
  /** @customName GetUseEntity */
  __weld_GetUseEntity(): Entity
  /** @weldAccessor __weld_GetVehicle */
  readonly GetVehicle: Accessor<Vehicle>
  /** @customName GetVehicle */
  __weld_GetVehicle(): Vehicle
  /** @weldAccessor __weld_GetViewEntity */
  readonly GetViewEntity: Accessor<Entity>
  /** @customName GetViewEntity */
  __weld_GetViewEntity(): Entity
  /** @weldAccessor __weld_GetViewOffset */
  readonly GetViewOffset: Accessor<Vector>
  /** @customName GetViewOffset */
  __weld_GetViewOffset(): Vector
  /** @weldAccessor __weld_GetViewOffsetDucked */
  readonly GetViewOffsetDucked: Accessor<Vector>
  /** @customName GetViewOffsetDucked */
  __weld_GetViewOffsetDucked(): Vector
  /** @weldAccessor __weld_GetViewPunchAngles */
  readonly GetViewPunchAngles: Accessor<Angle>
  /** @customName GetViewPunchAngles */
  __weld_GetViewPunchAngles(): Angle
  /** @weldAccessor __weld_GetViewPunchVelocity */
  readonly GetViewPunchVelocity: Accessor<Angle>
  /** @customName GetViewPunchVelocity */
  __weld_GetViewPunchVelocity(): Angle
  /**
   * @client
   * @weldAccessor __weld_GetVoiceVolumeScale
   */
  readonly GetVoiceVolumeScale: Accessor<number>
  /**
   * @client
   * @customName GetVoiceVolumeScale
   */
  __weld_GetVoiceVolumeScale(): number
  /** @weldAccessor __weld_GetWeaponColor */
  readonly GetWeaponColor: Accessor<Vector>
  /** @customName GetWeaponColor */
  __weld_GetWeaponColor(): Vector
  /** @server */
  GodDisable(): void
  /** @server */
  GodEnable(): void
  /** @weldAccessor __weld_HasGodMode */
  readonly HasGodMode: Accessor<boolean>
  /** @customName HasGodMode */
  __weld_HasGodMode(): boolean
  /** @weldAccessor __weld_InVehicle */
  readonly InVehicle: Accessor<boolean>
  /** @customName InVehicle */
  __weld_InVehicle(): boolean
  /**
   * @server
   * @weldAccessor __weld_IPAddress
   */
  readonly IPAddress: Accessor<string>
  /**
   * @server
   * @customName IPAddress
   */
  __weld_IPAddress(): string
  /** @weldAccessor __weld_IsDrivingEntity */
  readonly IsDrivingEntity: Accessor<boolean>
  /** @customName IsDrivingEntity */
  __weld_IsDrivingEntity(): boolean
  /**
   * @server
   * @weldAccessor __weld_IsFullyAuthenticated
   */
  readonly IsFullyAuthenticated: Accessor<boolean>
  /**
   * @server
   * @customName IsFullyAuthenticated
   */
  __weld_IsFullyAuthenticated(): boolean
  /** @weldAccessor __weld_IsListenServerHost */
  readonly IsListenServerHost: Accessor<boolean>
  /** @customName IsListenServerHost */
  __weld_IsListenServerHost(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsMuted
   */
  readonly IsMuted: Accessor<boolean>
  /**
   * @client
   * @customName IsMuted
   */
  __weld_IsMuted(): boolean
  /** @weldAccessor __weld_IsPlayingTaunt */
  readonly IsPlayingTaunt: Accessor<boolean>
  /** @customName IsPlayingTaunt */
  __weld_IsPlayingTaunt(): boolean
  /** @weldAccessor __weld_IsSpeaking */
  readonly IsSpeaking: Accessor<boolean>
  /** @customName IsSpeaking */
  __weld_IsSpeaking(): boolean
  /** @weldAccessor __weld_IsSprinting */
  readonly IsSprinting: Accessor<boolean>
  /** @customName IsSprinting */
  __weld_IsSprinting(): boolean
  /** @weldAccessor __weld_IsSuitEquipped */
  readonly IsSuitEquipped: Accessor<boolean>
  /** @customName IsSuitEquipped */
  __weld_IsSuitEquipped(): boolean
  /** @weldAccessor __weld_IsTyping */
  readonly IsTyping: Accessor<boolean>
  /** @customName IsTyping */
  __weld_IsTyping(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsVoiceAudible
   */
  readonly IsVoiceAudible: Accessor<boolean>
  /**
   * @client
   * @customName IsVoiceAudible
   */
  __weld_IsVoiceAudible(): boolean
  /** @weldAccessor __weld_IsWalking */
  readonly IsWalking: Accessor<boolean>
  /** @customName IsWalking */
  __weld_IsWalking(): boolean
  /** @weldAccessor __weld_IsWorldClicking */
  readonly IsWorldClicking: Accessor<boolean>
  /** @customName IsWorldClicking */
  __weld_IsWorldClicking(): boolean
  /** @weldAccessor __weld_IsWorldClickingDisabled */
  readonly IsWorldClickingDisabled: Accessor<boolean>
  /** @customName IsWorldClickingDisabled */
  __weld_IsWorldClickingDisabled(): boolean
  KeyDown(key: number): boolean
  KeyDownLast(key: number): boolean
  KeyPressed(key: number): boolean
  KeyReleased(key: number): boolean
  /** @server */
  Kick(reason?: string): void
  LagCompensation(lagCompensation: boolean): void
  /**
   * @server
   * @weldAccessor __weld_LastHitGroup
   */
  readonly LastHitGroup: Accessor<number>
  /**
   * @server
   * @customName LastHitGroup
   */
  __weld_LastHitGroup(): number
  /** @server */
  LimitHit(type: string): void
  /** @weldAccessor __weld_LocalEyeAngles */
  readonly LocalEyeAngles: Accessor<Angle>
  /** @customName LocalEyeAngles */
  __weld_LocalEyeAngles(): Angle
  /** @server */
  Lock(): void
  MotionSensorPos(bone: number): Vector
  /**
   * @server
   * @weldAccessor __weld_OwnerSteamID64
   */
  readonly OwnerSteamID64: Accessor<string>
  /**
   * @server
   * @customName OwnerSteamID64
   */
  __weld_OwnerSteamID64(): string
  /** @weldAccessor __weld_PacketLoss */
  readonly PacketLoss: Accessor<number>
  /** @customName PacketLoss */
  __weld_PacketLoss(): number
  /** @weldAccessor __weld_PhysgunUnfreeze */
  readonly PhysgunUnfreeze: Accessor<number>
  /** @customName PhysgunUnfreeze */
  __weld_PhysgunUnfreeze(): number
  /** @server */
  PickupObject(entity: Entity): void
  /** @server */
  PickupWeapon(wep: Weapon, ammoOnly?: boolean): boolean
  /** @server */
  PlayStepSound(volume?: number): void
  PrintMessage(type: number, message: string): void
  /** @server */
  RemoveAllAmmo(): void
  /** @server */
  RemoveAllItems(): void
  /** @server */
  RemoveSuit(): void
  ResetHull(): void
  /** @server */
  RunConsoleCommand(command: string, ...args: unknown[]): void
  /** @server */
  Say(text: string, teamOnly?: boolean): void
  ScreenFade(flags: number, color: GameColor | undefined, fadeTime: number, fadeHold: number): void
  /** @server */
  SelectWeapon(className: string): void
  /** @server */
  SendHint(name: string, delay: number): void
  /** @server */
  SendLua(script: string): void
  /** @server */
  SetActivity(act: number): void
  SetAllowFullRotation(Allowed: boolean): void
  /** @server */
  SetAllowWeaponsInVehicle(allow: boolean): void
  SetAmmo(ammoCount: number, ammoType: unknown): void
  SetAvoidPlayers(avoidPlayers: boolean): void
  SetCanWalk(canWalk: boolean): void
  SetCanZoom(canZoom: boolean): void
  SetClassID(classID: number): void
  SetCurrentViewOffset(viewOffset: Vector): void
  /** @server */
  SetDeaths(deathCount: number): void
  SetDrivingEntity(drivingEntity: Entity | undefined, drivingMode: number): void
  SetDSP(dspEffectId: number, fastReset: boolean): void
  SetDuckSpeed(duckSpeed: number): void
  /** @client */
  SetFlashlightColor(color?: GameColor): void
  /** @server */
  SetFrags(fragCount: number): void
  SetHoveredWidget(widget?: Entity): void
  SetHull(mins: Vector, maxs: Vector): void
  SetHullDuck(mins: Vector, maxs: Vector): void
  SetLadderClimbSpeed(speed: number): void
  /** @server */
  SetLaggedMovementValue(timescale: number): void
  /** @server */
  SetLastHitGroup(hitgroup: number): void
  /** @server */
  SetMaxArmor(maxarmor: number): void
  /** @client */
  SetMuted(mute: boolean): void
  SetNoCollideWithTeammates(shouldNotCollide: boolean): void
  /** @server */
  SetNoTarget(visibility: boolean): void
  SetPlayerColor(Color: Vector): void
  SetPressedWidget(pressedWidget?: Entity): void
  SetSlowWalkSpeed(speed: number): void
  SetStepSize(stepHeight: number): void
  SetSuitPower(power: number): void
  SetSuppressPickupNotices(doSuppress: boolean): void
  SetUnDuckSpeed(UnDuckSpeed: number): void
  /** @server */
  SetupHands(ent?: Entity): void
  /** @server */
  SetViewEntity(viewEntity: Entity): void
  SetViewOffset(viewOffset: Vector): void
  SetViewOffsetDucked(viewOffset: Vector): void
  SetViewPunchAngles(punchAngle: Angle): void
  SetViewPunchVelocity(punchVel: Angle): void
  /** @client */
  SetVoiceVolumeScale(arg0: number): void
  SetWeaponColor(Color: Vector): void
  /**
   * @client
   * @weldAccessor __weld_ShouldDrawLocalPlayer
   */
  readonly ShouldDrawLocalPlayer: Accessor<boolean>
  /**
   * @client
   * @customName ShouldDrawLocalPlayer
   */
  __weld_ShouldDrawLocalPlayer(): boolean
  /** @server */
  ShouldDropWeapon(drop: boolean): void
  /** @client */
  ShowProfile(): void
  /** @server */
  SimulateGravGunDrop(ent: Entity): void
  /** @server */
  SimulateGravGunPickup(ent: Entity, lightning?: boolean): void
  /** @server */
  SpectateEntity(entity: Entity): void
  /** @server */
  SprayDecal(sprayOrigin: Vector, sprayEndPos: Vector): void
  /** @server */
  SprintDisable(): void
  /** @server */
  SprintEnable(): void
  /** @server */
  StopZooming(): void
  /** @server */
  StripWeapon(weapon: string): void
  /** @server */
  SuppressHint(name: string): void
  /** @server */
  SwitchToDefaultWeapon(): void
  /** @server */
  TraceHullAttack(
    startPos: Vector,
    endPos: Vector,
    mins: Vector,
    maxs: Vector,
    damage: number,
    damageFlags: number,
    damageForce: number,
    damageAllNPCs: boolean,
  ): Entity
  TranslateWeaponActivity(act: number): number
  UnfreezePhysicsObjects(): void
  UniqueIDTable(key: unknown): LuaTable
  /** @server */
  UnLock(): void
  /** @server */
  UnSpectate(): void
  ViewPunch(punchAngle: Angle): void
  ViewPunchReset(tolerance?: number): void
  /**
   * @client
   * @weldAccessor __weld_VoiceVolume
   */
  readonly VoiceVolume: Accessor<number>
  /**
   * @client
   * @customName VoiceVolume
   */
  __weld_VoiceVolume(): number
}

export interface Weapon {
  /** @weldAccessor __weld_AllowsAutoSwitchFrom */
  readonly AllowsAutoSwitchFrom: Accessor<boolean>
  /** @customName AllowsAutoSwitchFrom */
  __weld_AllowsAutoSwitchFrom(): boolean
  /** @weldAccessor __weld_AllowsAutoSwitchTo */
  readonly AllowsAutoSwitchTo: Accessor<boolean>
  /** @customName AllowsAutoSwitchTo */
  __weld_AllowsAutoSwitchTo(): boolean
  CallOnClient(functionName: string, data?: string): void
  DefaultReload(act: number): boolean
  /** @weldAccessor __weld_GetActivity */
  readonly GetActivity: Accessor<number>
  /** @customName GetActivity */
  __weld_GetActivity(): number
  /** @weldAccessor __weld_GetDeploySpeed */
  readonly GetDeploySpeed: Accessor<number>
  /** @customName GetDeploySpeed */
  __weld_GetDeploySpeed(): number
  /** @weldAccessor __weld_GetSlot */
  readonly GetSlot: Accessor<number>
  /** @customName GetSlot */
  __weld_GetSlot(): number
  /** @weldAccessor __weld_GetSlotPos */
  readonly GetSlotPos: Accessor<number>
  /** @customName GetSlotPos */
  __weld_GetSlotPos(): number
  /** @weldAccessor __weld_GetWeaponViewModel */
  readonly GetWeaponViewModel: Accessor<string>
  /** @customName GetWeaponViewModel */
  __weld_GetWeaponViewModel(): string
  /** @weldAccessor __weld_GetWeaponWorldModel */
  readonly GetWeaponWorldModel: Accessor<string>
  /** @customName GetWeaponWorldModel */
  __weld_GetWeaponWorldModel(): string
  /** @weldAccessor __weld_GetWeight */
  readonly GetWeight: Accessor<number>
  /** @customName GetWeight */
  __weld_GetWeight(): number
  /** @weldAccessor __weld_HasAmmo */
  readonly HasAmmo: Accessor<boolean>
  /** @customName HasAmmo */
  __weld_HasAmmo(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsCarriedByLocalPlayer
   */
  readonly IsCarriedByLocalPlayer: Accessor<boolean>
  /**
   * @client
   * @customName IsCarriedByLocalPlayer
   */
  __weld_IsCarriedByLocalPlayer(): boolean
  /** @weldAccessor __weld_IsWeaponVisible */
  readonly IsWeaponVisible: Accessor<boolean>
  /** @customName IsWeaponVisible */
  __weld_IsWeaponVisible(): boolean
  /** @weldAccessor __weld_LastShootTime */
  readonly LastShootTime: Accessor<number>
  /** @customName LastShootTime */
  __weld_LastShootTime(): number
  SetActivity(act: number): void
  SetLastShootTime(time?: number): void
}

export interface NPC {
  /** @server */
  AddEntityRelationship(target: Entity, disposition: number, priority?: number): void
  /** @server */
  AddRelationship(relationstring: string): void
  /** @server */
  AdvancePath(): void
  /** @server */
  AlertSound(): void
  /** @server */
  AutoMovement(interval: number, target?: Entity): boolean
  /** @server */
  BecomeRagdoll(info: CTakeDamageInfo): Entity
  /** @server */
  CanBuildRoute(
    endPos: Vector,
    startPos?: Vector,
    goalTolerance?: number,
    targetEnt?: Entity,
    bLocalGoodWithinTol?: boolean,
  ): boolean
  /** @server */
  CapabilitiesAdd(capabilities: number): void
  /** @server */
  CapabilitiesClear(): void
  /**
   * @server
   * @weldAccessor __weld_CapabilitiesGet
   */
  readonly CapabilitiesGet: Accessor<number>
  /**
   * @server
   * @customName CapabilitiesGet
   */
  __weld_CapabilitiesGet(): number
  /** @server */
  CapabilitiesHas(capabilities: number): void
  /** @server */
  CapabilitiesRemove(capabilities: number): void
  /**
   * @server
   * @weldAccessor __weld_Classify
   */
  readonly Classify: Accessor<number>
  /**
   * @server
   * @customName Classify
   */
  __weld_Classify(): number
  /** @server */
  ClearBlockingEntity(): void
  /** @server */
  ClearCondition(condition: number): void
  /** @server */
  ClearEnemyMemory(enemy?: Entity): void
  /** @server */
  ClearExpression(): void
  /** @server */
  ClearGoal(): void
  /** @server */
  ClearSchedule(): void
  /** @server */
  ConditionID(conditionName: string): number
  /** @server */
  ConditionName(cond: number): string
  /** @server */
  Disposition(ent: Entity): [number, number] & { readonly __tstlMultiReturn: unknown }
  /** @server */
  DropWeapon(weapon?: Weapon, target?: Vector, velocity?: Vector): void
  /** @server */
  ExitScriptedSequence(): void
  /** @server */
  FearSound(): void
  /** @server */
  ForgetUnreachable(ent: Entity): void
  /** @server */
  FoundEnemySound(): void
  /** @weldAccessor __weld_GetActiveWeapon */
  readonly GetActiveWeapon: Accessor<Entity>
  /** @customName GetActiveWeapon */
  __weld_GetActiveWeapon(): Entity
  /**
   * @server
   * @weldAccessor __weld_GetAimVector
   */
  readonly GetAimVector: Accessor<Vector>
  /**
   * @server
   * @customName GetAimVector
   */
  __weld_GetAimVector(): Vector
  /**
   * @server
   * @weldAccessor __weld_GetArrivalActivity
   */
  readonly GetArrivalActivity: Accessor<number>
  /**
   * @server
   * @customName GetArrivalActivity
   */
  __weld_GetArrivalActivity(): number
  /**
   * @server
   * @weldAccessor __weld_GetArrivalDirection
   */
  readonly GetArrivalDirection: Accessor<Vector>
  /**
   * @server
   * @customName GetArrivalDirection
   */
  __weld_GetArrivalDirection(): Vector
  /**
   * @server
   * @weldAccessor __weld_GetArrivalDistance
   */
  readonly GetArrivalDistance: Accessor<number>
  /**
   * @server
   * @customName GetArrivalDistance
   */
  __weld_GetArrivalDistance(): number
  /**
   * @server
   * @weldAccessor __weld_GetArrivalSequence
   */
  readonly GetArrivalSequence: Accessor<number>
  /**
   * @server
   * @customName GetArrivalSequence
   */
  __weld_GetArrivalSequence(): number
  /**
   * @server
   * @weldAccessor __weld_GetArrivalSpeed
   */
  readonly GetArrivalSpeed: Accessor<number>
  /**
   * @server
   * @customName GetArrivalSpeed
   */
  __weld_GetArrivalSpeed(): number
  /** @server */
  GetBestSoundHint(types: number): LuaTable
  /**
   * @server
   * @weldAccessor __weld_GetBlockingEntity
   */
  readonly GetBlockingEntity: Accessor<Entity>
  /**
   * @server
   * @customName GetBlockingEntity
   */
  __weld_GetBlockingEntity(): Entity
  /**
   * @server
   * @weldAccessor __weld_GetCurGoalType
   */
  readonly GetCurGoalType: Accessor<number>
  /**
   * @server
   * @customName GetCurGoalType
   */
  __weld_GetCurGoalType(): number
  /**
   * @server
   * @weldAccessor __weld_GetCurrentSchedule
   */
  readonly GetCurrentSchedule: Accessor<number>
  /**
   * @server
   * @customName GetCurrentSchedule
   */
  __weld_GetCurrentSchedule(): number
  /**
   * @server
   * @weldAccessor __weld_GetCurrentWeaponProficiency
   */
  readonly GetCurrentWeaponProficiency: Accessor<number>
  /**
   * @server
   * @customName GetCurrentWeaponProficiency
   */
  __weld_GetCurrentWeaponProficiency(): number
  /**
   * @server
   * @weldAccessor __weld_GetCurWaypointPos
   */
  readonly GetCurWaypointPos: Accessor<Vector>
  /**
   * @server
   * @customName GetCurWaypointPos
   */
  __weld_GetCurWaypointPos(): Vector
  /** @server */
  GetEnemyFirstTimeSeen(enemy?: Entity): number
  /** @server */
  GetEnemyLastKnownPos(enemy?: Entity): Vector
  /** @server */
  GetEnemyLastSeenPos(enemy?: Entity): Vector
  /** @server */
  GetEnemyLastTimeSeen(enemy?: Entity): number
  /**
   * @server
   * @weldAccessor __weld_GetExpression
   */
  readonly GetExpression: Accessor<string>
  /**
   * @server
   * @customName GetExpression
   */
  __weld_GetExpression(): string
  /**
   * @server
   * @weldAccessor __weld_GetEyeDirection
   */
  readonly GetEyeDirection: Accessor<Vector>
  /**
   * @server
   * @customName GetEyeDirection
   */
  __weld_GetEyeDirection(): Vector
  /**
   * @server
   * @weldAccessor __weld_GetFOV
   */
  readonly GetFOV: Accessor<number>
  /**
   * @server
   * @customName GetFOV
   */
  __weld_GetFOV(): number
  /**
   * @server
   * @weldAccessor __weld_GetGoalPos
   */
  readonly GetGoalPos: Accessor<Vector>
  /**
   * @server
   * @customName GetGoalPos
   */
  __weld_GetGoalPos(): Vector
  /**
   * @server
   * @weldAccessor __weld_GetGoalTarget
   */
  readonly GetGoalTarget: Accessor<Entity>
  /**
   * @server
   * @customName GetGoalTarget
   */
  __weld_GetGoalTarget(): Entity
  /**
   * @server
   * @weldAccessor __weld_GetGoalTolerance
   */
  readonly GetGoalTolerance: Accessor<number>
  /**
   * @server
   * @customName GetGoalTolerance
   */
  __weld_GetGoalTolerance(): number
  /**
   * @server
   * @weldAccessor __weld_GetHeadDirection
   */
  readonly GetHeadDirection: Accessor<Vector>
  /**
   * @server
   * @customName GetHeadDirection
   */
  __weld_GetHeadDirection(): Vector
  /**
   * @server
   * @weldAccessor __weld_GetHullType
   */
  readonly GetHullType: Accessor<number>
  /**
   * @server
   * @customName GetHullType
   */
  __weld_GetHullType(): number
  /**
   * @server
   * @weldAccessor __weld_GetIdealActivity
   */
  readonly GetIdealActivity: Accessor<number>
  /**
   * @server
   * @customName GetIdealActivity
   */
  __weld_GetIdealActivity(): number
  /**
   * @server
   * @weldAccessor __weld_GetIdealMoveAcceleration
   */
  readonly GetIdealMoveAcceleration: Accessor<number>
  /**
   * @server
   * @customName GetIdealMoveAcceleration
   */
  __weld_GetIdealMoveAcceleration(): number
  /**
   * @server
   * @weldAccessor __weld_GetIdealMoveSpeed
   */
  readonly GetIdealMoveSpeed: Accessor<number>
  /**
   * @server
   * @customName GetIdealMoveSpeed
   */
  __weld_GetIdealMoveSpeed(): number
  /**
   * @server
   * @weldAccessor __weld_GetIdealSequence
   */
  readonly GetIdealSequence: Accessor<number>
  /**
   * @server
   * @customName GetIdealSequence
   */
  __weld_GetIdealSequence(): number
  /**
   * @server
   * @weldAccessor __weld_GetIdealYaw
   */
  readonly GetIdealYaw: Accessor<number>
  /**
   * @server
   * @customName GetIdealYaw
   */
  __weld_GetIdealYaw(): number
  /**
   * @server
   * @weldAccessor __weld_GetKnownEnemies
   */
  readonly GetKnownEnemies: Accessor<LuaTable>
  /**
   * @server
   * @customName GetKnownEnemies
   */
  __weld_GetKnownEnemies(): LuaTable
  /**
   * @server
   * @weldAccessor __weld_GetKnownEnemyCount
   */
  readonly GetKnownEnemyCount: Accessor<number>
  /**
   * @server
   * @customName GetKnownEnemyCount
   */
  __weld_GetKnownEnemyCount(): number
  /**
   * @server
   * @weldAccessor __weld_GetLastDamageTime
   */
  readonly GetLastDamageTime: Accessor<number>
  /**
   * @server
   * @customName GetLastDamageTime
   */
  __weld_GetLastDamageTime(): number
  /**
   * @server
   * @weldAccessor __weld_GetLastPosition
   */
  readonly GetLastPosition: Accessor<Vector>
  /**
   * @server
   * @customName GetLastPosition
   */
  __weld_GetLastPosition(): Vector
  /** @server */
  GetLastTimeTookDamageFromEnemy(enemy?: Entity): number
  /**
   * @server
   * @weldAccessor __weld_GetMaxLookDistance
   */
  readonly GetMaxLookDistance: Accessor<number>
  /**
   * @server
   * @customName GetMaxLookDistance
   */
  __weld_GetMaxLookDistance(): number
  /**
   * @server
   * @weldAccessor __weld_GetMinMoveCheckDist
   */
  readonly GetMinMoveCheckDist: Accessor<number>
  /**
   * @server
   * @customName GetMinMoveCheckDist
   */
  __weld_GetMinMoveCheckDist(): number
  /** @server */
  GetMinMoveStopDist(minResult?: number): number
  /**
   * @server
   * @weldAccessor __weld_GetMoveDelay
   */
  readonly GetMoveDelay: Accessor<number>
  /**
   * @server
   * @customName GetMoveDelay
   */
  __weld_GetMoveDelay(): number
  /**
   * @server
   * @weldAccessor __weld_GetMoveInterval
   */
  readonly GetMoveInterval: Accessor<number>
  /**
   * @server
   * @customName GetMoveInterval
   */
  __weld_GetMoveInterval(): number
  /**
   * @server
   * @weldAccessor __weld_GetMovementSequence
   */
  readonly GetMovementSequence: Accessor<number>
  /**
   * @server
   * @customName GetMovementSequence
   */
  __weld_GetMovementSequence(): number
  /**
   * @server
   * @weldAccessor __weld_GetMoveVelocity
   */
  readonly GetMoveVelocity: Accessor<Vector>
  /**
   * @server
   * @customName GetMoveVelocity
   */
  __weld_GetMoveVelocity(): Vector
  /**
   * @server
   * @weldAccessor __weld_GetNavType
   */
  readonly GetNavType: Accessor<number>
  /**
   * @server
   * @customName GetNavType
   */
  __weld_GetNavType(): number
  /**
   * @server
   * @weldAccessor __weld_GetNearestSquadMember
   */
  readonly GetNearestSquadMember: Accessor<NPC>
  /**
   * @server
   * @customName GetNearestSquadMember
   */
  __weld_GetNearestSquadMember(): NPC
  /**
   * @server
   * @weldAccessor __weld_GetNextWaypointPos
   */
  readonly GetNextWaypointPos: Accessor<Vector>
  /**
   * @server
   * @customName GetNextWaypointPos
   */
  __weld_GetNextWaypointPos(): Vector
  /**
   * @server
   * @weldAccessor __weld_GetPathDistanceToGoal
   */
  readonly GetPathDistanceToGoal: Accessor<number>
  /**
   * @server
   * @customName GetPathDistanceToGoal
   */
  __weld_GetPathDistanceToGoal(): number
  /**
   * @server
   * @weldAccessor __weld_GetPathTimeToGoal
   */
  readonly GetPathTimeToGoal: Accessor<number>
  /**
   * @server
   * @customName GetPathTimeToGoal
   */
  __weld_GetPathTimeToGoal(): number
  /**
   * @server
   * @weldAccessor __weld_GetShootPos
   */
  readonly GetShootPos: Accessor<Vector>
  /**
   * @server
   * @customName GetShootPos
   */
  __weld_GetShootPos(): Vector
  /**
   * @server
   * @weldAccessor __weld_GetStepHeight
   */
  readonly GetStepHeight: Accessor<number>
  /**
   * @server
   * @customName GetStepHeight
   */
  __weld_GetStepHeight(): number
  /**
   * @server
   * @weldAccessor __weld_GetTaskStatus
   */
  readonly GetTaskStatus: Accessor<number>
  /**
   * @server
   * @customName GetTaskStatus
   */
  __weld_GetTaskStatus(): number
  /** @server */
  GetTimeEnemyLastReacquired(enemy?: Entity): number
  /**
   * @server
   * @weldAccessor __weld_GetViewOffset
   */
  readonly GetViewOffset: Accessor<Vector>
  /**
   * @server
   * @customName GetViewOffset
   */
  __weld_GetViewOffset(): Vector
  /** @server */
  GetWeapon(className: string): Weapon
  /**
   * @server
   * @weldAccessor __weld_GetWeapons
   */
  readonly GetWeapons: Accessor<LuaTable>
  /**
   * @server
   * @customName GetWeapons
   */
  __weld_GetWeapons(): LuaTable
  /** @server */
  Give(weapon: string): Weapon
  /** @server */
  HasCondition(condition: number): boolean
  /** @server */
  HasEnemyEluded(enemy?: Entity): boolean
  /** @server */
  HasEnemyMemory(enemy?: Entity): boolean
  /**
   * @server
   * @weldAccessor __weld_HasObstacles
   */
  readonly HasObstacles: Accessor<boolean>
  /**
   * @server
   * @customName HasObstacles
   */
  __weld_HasObstacles(): boolean
  /** @server */
  IdleSound(): void
  /** @server */
  IgnoreEnemyUntil(enemy: Entity, until: number): void
  /**
   * @server
   * @weldAccessor __weld_IsCrouching
   */
  readonly IsCrouching: Accessor<boolean>
  /**
   * @server
   * @customName IsCrouching
   */
  __weld_IsCrouching(): boolean
  /** @server */
  IsCurrentSchedule(schedule: number): boolean
  /**
   * @server
   * @weldAccessor __weld_IsCurWaypointGoal
   */
  readonly IsCurWaypointGoal: Accessor<boolean>
  /**
   * @server
   * @customName IsCurWaypointGoal
   */
  __weld_IsCurWaypointGoal(): boolean
  /**
   * @server
   * @weldAccessor __weld_IsFacingIdealYaw
   */
  readonly IsFacingIdealYaw: Accessor<boolean>
  /**
   * @server
   * @customName IsFacingIdealYaw
   */
  __weld_IsFacingIdealYaw(): boolean
  /**
   * @server
   * @weldAccessor __weld_IsGoalActive
   */
  readonly IsGoalActive: Accessor<boolean>
  /**
   * @server
   * @customName IsGoalActive
   */
  __weld_IsGoalActive(): boolean
  /** @server */
  IsInViewCone(position: Vector): boolean
  /** @server */
  IsInViewCone(ent: Entity): boolean
  /**
   * @server
   * @weldAccessor __weld_IsMoveYawLocked
   */
  readonly IsMoveYawLocked: Accessor<boolean>
  /**
   * @server
   * @customName IsMoveYawLocked
   */
  __weld_IsMoveYawLocked(): boolean
  /**
   * @server
   * @weldAccessor __weld_IsMoving
   */
  readonly IsMoving: Accessor<boolean>
  /**
   * @server
   * @customName IsMoving
   */
  __weld_IsMoving(): boolean
  /**
   * @server
   * @weldAccessor __weld_IsRunningBehavior
   */
  readonly IsRunningBehavior: Accessor<boolean>
  /**
   * @server
   * @customName IsRunningBehavior
   */
  __weld_IsRunningBehavior(): boolean
  /**
   * @server
   * @weldAccessor __weld_IsSquadLeader
   */
  readonly IsSquadLeader: Accessor<boolean>
  /**
   * @server
   * @customName IsSquadLeader
   */
  __weld_IsSquadLeader(): boolean
  /** @server */
  IsUnforgettable(enemy: Entity): boolean
  /** @server */
  IsUnreachable(testEntity: Entity): boolean
  /** @server */
  LostEnemySound(): void
  /** @server */
  MaintainActivity(): void
  /** @server */
  MarkEnemyAsEluded(enemy?: Entity): void
  /** @server */
  MarkTookDamageFromEnemy(enemy?: Entity): void
  /** @server */
  MoveClimbExec(destination: Vector, dir: Vector, distance: number, yaw: number, left: number): number
  /** @server */
  MoveClimbStart(destination: Vector, dir: Vector, distance: number, yaw: number): void
  /** @server */
  MoveClimbStop(): void
  /** @server */
  MoveGroundStep(
    pos: Vector,
    targetEntity?: Entity,
    yaw?: number,
    asFarAsCan?: boolean,
    testZ?: boolean,
  ): number
  /**
   * @server
   * @weldAccessor __weld_MoveJumpExec
   */
  readonly MoveJumpExec: Accessor<number>
  /**
   * @server
   * @customName MoveJumpExec
   */
  __weld_MoveJumpExec(): number
  /** @server */
  MoveJumpStart(vel: Vector): void
  /**
   * @server
   * @weldAccessor __weld_MoveJumpStop
   */
  readonly MoveJumpStop: Accessor<number>
  /**
   * @server
   * @customName MoveJumpStop
   */
  __weld_MoveJumpStop(): number
  /** @server */
  MoveOrder(position: Vector): void
  /** @server */
  MovePause(): void
  /** @server */
  MoveStart(): void
  /** @server */
  MoveStop(): void
  /** @server */
  NavSetGoal(pos: Vector, length: number, dir: Vector): boolean
  /** @server */
  NavSetGoalPos(pos: Vector): boolean
  /** @server */
  NavSetGoalTarget(target: Entity, offset?: Vector): boolean
  /** @server */
  NavSetRandomGoal(minPathLength: number, dir: Vector): boolean
  /** @server */
  NavSetWanderGoal(xOffset: number, yOffset: number): boolean
  /** @server */
  PickupWeapon(wep: Weapon): boolean
  /** @server */
  PlaySentence(sentence: string, delay: number, volume: number): number
  /** @server */
  RememberUnreachable(ent: Entity, time?: number): void
  /** @server */
  RemoveIgnoreConditions(conditions?: LuaTable): void
  /** @server */
  ResetIdealActivity(act: number): void
  /** @server */
  ResetMoveCalc(): void
  /** @server */
  RunEngineTask(taskID: number, taskData: number): void
  /** @server */
  SelectWeapon(weapon: string | Weapon): void
  /** @server */
  SentenceStop(): void
  /** @server */
  SetActivity(act: number): void
  /** @server */
  SetArrivalActivity(act: number): void
  /** @server */
  SetArrivalDirection(dir: Vector): void
  /** @server */
  SetArrivalDistance(dist: number): void
  /** @server */
  SetArrivalSequence(seq: number): void
  /** @server */
  SetArrivalSpeed(speed: number): void
  /** @server */
  SetCondition(condition: number): void
  /** @server */
  SetCurrentWeaponProficiency(proficiency: number): void
  /** @server */
  SetExpression(m_iszExpressionScene: string): number
  /** @server */
  SetForceCrouch(force: boolean): void
  /** @server */
  SetFOV(fov: number): void
  /** @server */
  SetGoalTolerance(tol: number): void
  /** @server */
  SetHullSizeNormal(): void
  /** @server */
  SetHullType(hullType: number): void
  /** @server */
  SetIdealActivity(arg0: number): void
  /** @server */
  SetIdealSequence(sequenceId: number): void
  /** @server */
  SetIdealYaw(angle: number): void
  /** @server */
  SetIdealYawAndUpdate(angle: number, speed?: number): void
  /** @server */
  SetIgnoreConditions(conditions: LuaTable, size: number): void
  /** @server */
  SetLastPosition(position: Vector): void
  /** @server */
  SetMaxLookDistance(dist: number): void
  /** @server */
  SetMaxRouteRebuildTime(time: number): void
  /** @server */
  SetMoveDelay(delay: number): void
  /** @server */
  SetMoveInterval(time: number): void
  /** @server */
  SetMovementSequence(sequenceId: number): void
  /** @server */
  SetMoveVelocity(vel: Vector): void
  /** @server */
  SetMoveYawLocked(lock: boolean): void
  /** @server */
  SetNavType(navtype: number): void
  /** @server */
  SetStepHeight(height: number): void
  /** @server */
  SetTaskStatus(status: number): void
  /** @server */
  SetUnforgettable(enemy: Entity, set?: boolean): void
  /** @server */
  SetViewOffset(arg0: Vector): void
  /** @server */
  StartEngineTask(task: number, taskData: number): void
  /** @server */
  StopMoving(immediate?: boolean): void
  /** @server */
  TargetOrder(target: Entity): void
  /** @server */
  TaskComplete(): void
  /** @server */
  TaskFail(failReason: string): void
  /** @server */
  UpdateEnemyMemory(enemy: Entity, pos: Vector): void
  /** @server */
  UpdateTurnActivity(): void
  /** @server */
  UpdateYaw(speed?: number): void
  /**
   * @server
   * @weldAccessor __weld_UseActBusyBehavior
   */
  readonly UseActBusyBehavior: Accessor<boolean>
  /**
   * @server
   * @customName UseActBusyBehavior
   */
  __weld_UseActBusyBehavior(): boolean
  /**
   * @server
   * @weldAccessor __weld_UseAssaultBehavior
   */
  readonly UseAssaultBehavior: Accessor<boolean>
  /**
   * @server
   * @customName UseAssaultBehavior
   */
  __weld_UseAssaultBehavior(): boolean
  /**
   * @server
   * @weldAccessor __weld_UseFollowBehavior
   */
  readonly UseFollowBehavior: Accessor<boolean>
  /**
   * @server
   * @customName UseFollowBehavior
   */
  __weld_UseFollowBehavior(): boolean
  /**
   * @server
   * @weldAccessor __weld_UseFuncTankBehavior
   */
  readonly UseFuncTankBehavior: Accessor<boolean>
  /**
   * @server
   * @customName UseFuncTankBehavior
   */
  __weld_UseFuncTankBehavior(): boolean
  /**
   * @server
   * @weldAccessor __weld_UseLeadBehavior
   */
  readonly UseLeadBehavior: Accessor<boolean>
  /**
   * @server
   * @customName UseLeadBehavior
   */
  __weld_UseLeadBehavior(): boolean
  /** @server */
  UseNoBehavior(): void
}

export interface Vehicle {
  /**
   * @server
   * @weldAccessor __weld_BoostTimeLeft
   */
  readonly BoostTimeLeft: Accessor<number>
  /**
   * @server
   * @customName BoostTimeLeft
   */
  __weld_BoostTimeLeft(): number
  /** @server */
  CheckExitPoint(yaw: number, distance: number): Vector
  /** @server */
  EnableEngine(enable: boolean): void
  /** @client */
  GetAmmo(): [number, number, number] & { readonly __tstlMultiReturn: unknown }
  /** @weldAccessor __weld_GetCameraDistance */
  readonly GetCameraDistance: Accessor<number>
  /** @customName GetCameraDistance */
  __weld_GetCameraDistance(): number
  /**
   * @server
   * @weldAccessor __weld_GetHLSpeed
   */
  readonly GetHLSpeed: Accessor<number>
  /**
   * @server
   * @customName GetHLSpeed
   */
  __weld_GetHLSpeed(): number
  /**
   * @server
   * @weldAccessor __weld_GetMaxSpeed
   */
  readonly GetMaxSpeed: Accessor<number>
  /**
   * @server
   * @customName GetMaxSpeed
   */
  __weld_GetMaxSpeed(): number
  /**
   * @server
   * @weldAccessor __weld_GetOperatingParams
   */
  readonly GetOperatingParams: Accessor<LuaTable>
  /**
   * @server
   * @customName GetOperatingParams
   */
  __weld_GetOperatingParams(): LuaTable
  /** @server */
  GetPassengerSeatPoint(role: number): [Vector, Angle] & { readonly __tstlMultiReturn: unknown }
  /**
   * @server
   * @weldAccessor __weld_GetRPM
   */
  readonly GetRPM: Accessor<number>
  /**
   * @server
   * @customName GetRPM
   */
  __weld_GetRPM(): number
  /**
   * @server
   * @weldAccessor __weld_GetSpeed
   */
  readonly GetSpeed: Accessor<number>
  /**
   * @server
   * @customName GetSpeed
   */
  __weld_GetSpeed(): number
  /**
   * @server
   * @weldAccessor __weld_GetSteering
   */
  readonly GetSteering: Accessor<number>
  /**
   * @server
   * @customName GetSteering
   */
  __weld_GetSteering(): number
  /**
   * @server
   * @weldAccessor __weld_GetSteeringDegrees
   */
  readonly GetSteeringDegrees: Accessor<number>
  /**
   * @server
   * @customName GetSteeringDegrees
   */
  __weld_GetSteeringDegrees(): number
  /** @weldAccessor __weld_GetThirdPersonMode */
  readonly GetThirdPersonMode: Accessor<boolean>
  /** @customName GetThirdPersonMode */
  __weld_GetThirdPersonMode(): boolean
  /**
   * @server
   * @weldAccessor __weld_GetThrottle
   */
  readonly GetThrottle: Accessor<number>
  /**
   * @server
   * @customName GetThrottle
   */
  __weld_GetThrottle(): number
  /**
   * @server
   * @weldAccessor __weld_GetVehicleParams
   */
  readonly GetVehicleParams: Accessor<LuaTable>
  /**
   * @server
   * @customName GetVehicleParams
   */
  __weld_GetVehicleParams(): LuaTable
  GetVehicleViewPosition(role?: number): [Vector, Angle, number] & { readonly __tstlMultiReturn: unknown }
  /** @server */
  GetWheel(wheel: number): PhysObj
  /** @server */
  GetWheelBaseHeight(wheel: number): number
  /** @server */
  GetWheelContactPoint(wheel: number): [Vector, number, boolean] & { readonly __tstlMultiReturn: unknown }
  /** @server */
  GetWheelTotalHeight(wheel: number): number
  /**
   * @server
   * @weldAccessor __weld_HasBoost
   */
  readonly HasBoost: Accessor<boolean>
  /**
   * @server
   * @customName HasBoost
   */
  __weld_HasBoost(): boolean
  /**
   * @server
   * @weldAccessor __weld_HasBrakePedal
   */
  readonly HasBrakePedal: Accessor<boolean>
  /**
   * @server
   * @customName HasBrakePedal
   */
  __weld_HasBrakePedal(): boolean
  /**
   * @server
   * @weldAccessor __weld_IsBoosting
   */
  readonly IsBoosting: Accessor<boolean>
  /**
   * @server
   * @customName IsBoosting
   */
  __weld_IsBoosting(): boolean
  /**
   * @server
   * @weldAccessor __weld_IsEngineEnabled
   */
  readonly IsEngineEnabled: Accessor<boolean>
  /**
   * @server
   * @customName IsEngineEnabled
   */
  __weld_IsEngineEnabled(): boolean
  /**
   * @server
   * @weldAccessor __weld_IsEngineStarted
   */
  readonly IsEngineStarted: Accessor<boolean>
  /**
   * @server
   * @customName IsEngineStarted
   */
  __weld_IsEngineStarted(): boolean
  /** @weldAccessor __weld_IsValidVehicle */
  readonly IsValidVehicle: Accessor<boolean>
  /** @customName IsValidVehicle */
  __weld_IsValidVehicle(): boolean
  /**
   * @server
   * @weldAccessor __weld_IsVehicleBodyInWater
   */
  readonly IsVehicleBodyInWater: Accessor<boolean>
  /**
   * @server
   * @customName IsVehicleBodyInWater
   */
  __weld_IsVehicleBodyInWater(): boolean
  /** @server */
  ReleaseHandbrake(): void
  /** @server */
  SetBoost(boost: number): void
  SetCameraDistance(distance: number): void
  /** @server */
  SetHandbrake(handbrake: boolean): void
  /** @server */
  SetHasBrakePedal(brakePedal: boolean): void
  /** @server */
  SetMaxReverseThrottle(maxRevThrottle: number): void
  /** @server */
  SetMaxThrottle(maxThrottle: number): void
  /** @server */
  SetSpringLength(wheel: number, length: number): void
  /** @server */
  SetSteering(front: number, rear: number): void
  /** @server */
  SetSteeringDegrees(steeringDegrees: number): void
  SetThirdPersonMode(enable: boolean): void
  /** @server */
  SetThrottle(throttle: number): void
  /** @server */
  SetVehicleEntryAnim(bOn: boolean): void
  /** @server */
  SetVehicleParams(params: LuaTable): void
  /** @server */
  SetWheelFriction(wheel: number, friction: number): void
  /** @server */
  StartEngine(start: boolean): void
}

export interface PhysObj {
  AddGameFlag(flags: number): void
  AlignAngles(from: Angle, to: Angle): Angle
  CalculateForceOffset(
    impulse: Vector,
    position: Vector,
  ): [Vector, Vector] & { readonly __tstlMultiReturn: unknown }
  CalculateVelocityOffset(
    impulse: Vector,
    position: Vector,
  ): [Vector, Vector] & { readonly __tstlMultiReturn: unknown }
  ClearGameFlag(flags: number): void
  ComputeShadowControl(shadowparams: LuaTable): void
  EnableCollisions(enable: boolean): void
  EnableDrag(enable: boolean): void
  EnableMotion(enable: boolean): void
  GetAABB(): [Vector | undefined, Vector] & { readonly __tstlMultiReturn: unknown }
  /** @weldAccessor __weld_GetBuoyancyRatio */
  readonly GetBuoyancyRatio: Accessor<number>
  /** @customName GetBuoyancyRatio */
  __weld_GetBuoyancyRatio(): number
  /** @weldAccessor __weld_GetContents */
  readonly GetContents: Accessor<number>
  /** @customName GetContents */
  __weld_GetContents(): number
  /** @weldAccessor __weld_GetEntity */
  readonly GetEntity: Accessor<Entity>
  /** @customName GetEntity */
  __weld_GetEntity(): Entity
  /**
   * @server
   * @weldAccessor __weld_GetFrictionSnapshot
   */
  readonly GetFrictionSnapshot: Accessor<LuaTable>
  /**
   * @server
   * @customName GetFrictionSnapshot
   */
  __weld_GetFrictionSnapshot(): LuaTable
  /** @weldAccessor __weld_GetIndex */
  readonly GetIndex: Accessor<number>
  /** @customName GetIndex */
  __weld_GetIndex(): number
  /** @weldAccessor __weld_GetInertia */
  readonly GetInertia: Accessor<Vector>
  /** @customName GetInertia */
  __weld_GetInertia(): Vector
  /** @weldAccessor __weld_GetInvInertia */
  readonly GetInvInertia: Accessor<Vector>
  /** @customName GetInvInertia */
  __weld_GetInvInertia(): Vector
  /** @weldAccessor __weld_GetInvMass */
  readonly GetInvMass: Accessor<number>
  /** @customName GetInvMass */
  __weld_GetInvMass(): number
  /** @weldAccessor __weld_GetMesh */
  readonly GetMesh: Accessor<LuaTable>
  /** @customName GetMesh */
  __weld_GetMesh(): LuaTable
  /** @weldAccessor __weld_GetMeshConvexes */
  readonly GetMeshConvexes: Accessor<LuaTable>
  /** @customName GetMeshConvexes */
  __weld_GetMeshConvexes(): LuaTable
  /** @weldAccessor __weld_GetName */
  readonly GetName: Accessor<string>
  /** @customName GetName */
  __weld_GetName(): string
  /** @weldAccessor __weld_GetPositionMatrix */
  readonly GetPositionMatrix: Accessor<VMatrix>
  /** @customName GetPositionMatrix */
  __weld_GetPositionMatrix(): VMatrix
  /** @weldAccessor __weld_GetRotDamping */
  readonly GetRotDamping: Accessor<number>
  /** @customName GetRotDamping */
  __weld_GetRotDamping(): number
  /** @weldAccessor __weld_GetShadowAngles */
  readonly GetShadowAngles: Accessor<Angle>
  /** @customName GetShadowAngles */
  __weld_GetShadowAngles(): Angle
  /** @weldAccessor __weld_GetShadowPos */
  readonly GetShadowPos: Accessor<Vector>
  /** @customName GetShadowPos */
  __weld_GetShadowPos(): Vector
  /** @weldAccessor __weld_GetSpeedDamping */
  readonly GetSpeedDamping: Accessor<number>
  /** @customName GetSpeedDamping */
  __weld_GetSpeedDamping(): number
  /** @server */
  GetStress(): [number, number] & { readonly __tstlMultiReturn: unknown }
  /** @weldAccessor __weld_GetSurfaceArea */
  readonly GetSurfaceArea: Accessor<number | undefined>
  /** @customName GetSurfaceArea */
  __weld_GetSurfaceArea(): number | undefined
  GetVelocityAtPoint(point: Vector): Vector
  /** @weldAccessor __weld_GetVolume */
  readonly GetVolume: Accessor<number | undefined>
  /** @customName GetVolume */
  __weld_GetVolume(): number | undefined
  HasGameFlag(flags: number): boolean
  /** @weldAccessor __weld_IsCollisionEnabled */
  readonly IsCollisionEnabled: Accessor<boolean>
  /** @customName IsCollisionEnabled */
  __weld_IsCollisionEnabled(): boolean
  /** @weldAccessor __weld_IsDragEnabled */
  readonly IsDragEnabled: Accessor<boolean>
  /** @customName IsDragEnabled */
  __weld_IsDragEnabled(): boolean
  /** @weldAccessor __weld_IsMotionEnabled */
  readonly IsMotionEnabled: Accessor<boolean>
  /** @customName IsMotionEnabled */
  __weld_IsMotionEnabled(): boolean
  /** @weldAccessor __weld_IsMoveable */
  readonly IsMoveable: Accessor<boolean>
  /** @customName IsMoveable */
  __weld_IsMoveable(): boolean
  /** @weldAccessor __weld_IsPenetrating */
  readonly IsPenetrating: Accessor<boolean>
  /** @customName IsPenetrating */
  __weld_IsPenetrating(): boolean
  /** @weldAccessor __weld_IsValid */
  readonly IsValid: Accessor<boolean>
  /** @customName IsValid */
  __weld_IsValid(): boolean
  LocalToWorld(vecLocal: Vector): Vector
  LocalToWorldVector(vecLocal: Vector): Vector
  OutputDebugInfo(): void
  RecheckCollisionFilter(): void
  RotateAroundAxis(dir: Vector, ang: number): Angle
  SetAngleDragCoefficient(coefficient: number): void
  SetAngleVelocityInstantaneous(angularVelocity: Vector): void
  SetBuoyancyRatio(buoyancy: number): void
  SetContents(contents: number): void
  SetDragCoefficient(drag: number): void
  SetInertia(angularInertia: Vector): void
  SetVelocityInstantaneous(velocity: Vector): void
  Sleep(): void
  UpdateShadow(targetPosition: Vector, targetAngles: Angle, frameTime: number): void
  WorldToLocal(vec: Vector): Vector
  WorldToLocalVector(vec: Vector): Vector
}

export interface NextBot extends Entity {
  /** @server */
  BecomeRagdoll(info: CTakeDamageInfo): Entity
  /** @server */
  BodyMoveXY(): void
  /** @server */
  ClearLastKnownArea(): void
  /** @server */
  FindSpot(type: string, options: LuaTable): Vector
  /** @server */
  FindSpots(specs: LuaTable): LuaTable
  /**
   * @server
   * @weldAccessor __weld_GetActivity
   */
  readonly GetActivity: Accessor<number>
  /**
   * @server
   * @customName GetActivity
   */
  __weld_GetActivity(): number
  /**
   * @server
   * @weldAccessor __weld_GetFOV
   */
  readonly GetFOV: Accessor<number>
  /**
   * @server
   * @customName GetFOV
   */
  __weld_GetFOV(): number
  /**
   * @server
   * @weldAccessor __weld_GetLastKnownArea
   */
  readonly GetLastKnownArea: Accessor<unknown>
  /**
   * @server
   * @customName GetLastKnownArea
   */
  __weld_GetLastKnownArea(): unknown
  /**
   * @server
   * @weldAccessor __weld_GetMaxVisionRange
   */
  readonly GetMaxVisionRange: Accessor<number>
  /**
   * @server
   * @customName GetMaxVisionRange
   */
  __weld_GetMaxVisionRange(): number
  /** @server */
  GetRangeSquaredTo(to: Vector): number
  /** @server */
  GetRangeTo(to: Vector): number
  /**
   * @server
   * @weldAccessor __weld_GetSolidMask
   */
  readonly GetSolidMask: Accessor<number>
  /**
   * @server
   * @customName GetSolidMask
   */
  __weld_GetSolidMask(): number
  /** @server */
  HandleStuck(): void
  /** @server */
  IsAbleToSee(ent: Entity, useFOV?: number): boolean
  /** @server */
  MoveToPos(pos: Vector, options: LuaTable): string
  /** @server */
  PlaySequenceAndWait(name: string, speed?: number): void
  /** @server */
  SetFOV(fov: number): void
  /** @server */
  SetMaxVisionRange(range: number): void
  /** @server */
  SetSolidMask(mask: number): void
  /** @server */
  StartActivity(activity: number): void
}

export interface CSoundPatch {
  ChangePitch(pitch: number, deltaTime?: number): void
  ChangeVolume(volume: number, deltaTime?: number): void
  FadeOut(seconds: number): void
  /** @weldAccessor __weld_GetDSP */
  readonly GetDSP: Accessor<number>
  /** @customName GetDSP */
  __weld_GetDSP(): number
  /** @weldAccessor __weld_GetPitch */
  readonly GetPitch: Accessor<number>
  /** @customName GetPitch */
  __weld_GetPitch(): number
  /** @weldAccessor __weld_GetSoundLevel */
  readonly GetSoundLevel: Accessor<number>
  /** @customName GetSoundLevel */
  __weld_GetSoundLevel(): number
  /** @weldAccessor __weld_GetSoundName */
  readonly GetSoundName: Accessor<string>
  /** @customName GetSoundName */
  __weld_GetSoundName(): string
  /** @weldAccessor __weld_GetVolume */
  readonly GetVolume: Accessor<number>
  /** @customName GetVolume */
  __weld_GetVolume(): number
  /** @weldAccessor __weld_IsPlaying */
  readonly IsPlaying: Accessor<boolean>
  /** @customName IsPlaying */
  __weld_IsPlaying(): boolean
  Play(): void
  PlayEx(volume: number, pitch: number): void
  SetDSP(dspEffectId: number): void
  SetSoundLevel(level: number): void
  Stop(): void
}

export interface CLuaEmitter {
  /** @client */
  Add(material: string, position: Vector): unknown
  /** @client */
  Draw(): void
  /** @client */
  Finish(): void
  /**
   * @client
   * @weldAccessor __weld_GetNumActiveParticles
   */
  readonly GetNumActiveParticles: Accessor<number>
  /**
   * @client
   * @customName GetNumActiveParticles
   */
  __weld_GetNumActiveParticles(): number
  /**
   * @client
   * @weldAccessor __weld_GetPos
   */
  readonly GetPos: Accessor<Vector>
  /**
   * @client
   * @customName GetPos
   */
  __weld_GetPos(): Vector
  /**
   * @client
   * @weldAccessor __weld_Is3D
   */
  readonly Is3D: Accessor<boolean>
  /**
   * @client
   * @customName Is3D
   */
  __weld_Is3D(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsValid
   */
  readonly IsValid: Accessor<boolean>
  /**
   * @client
   * @customName IsValid
   */
  __weld_IsValid(): boolean
  /** @client */
  SetBBox(mins: Vector, maxs: Vector): void
  /** @client */
  SetNearClip(distanceMin: number, distanceMax: number): void
  /** @client */
  SetNoDraw(noDraw: boolean): void
  /** @client */
  SetParticleCullRadius(radius: number): void
  /** @client */
  SetPos(position: Vector): void
}

export interface CNewParticleEffect {
  /** @client */
  AddControlPoint(
    cpID: number,
    ent: Entity,
    partAttachment: number,
    entAttachment?: string,
    offset?: Vector,
  ): void
  /**
   * @client
   * @weldAccessor __weld_GetAutoUpdateBBox
   */
  readonly GetAutoUpdateBBox: Accessor<boolean>
  /**
   * @client
   * @customName GetAutoUpdateBBox
   */
  __weld_GetAutoUpdateBBox(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetEffectName
   */
  readonly GetEffectName: Accessor<string>
  /**
   * @client
   * @customName GetEffectName
   */
  __weld_GetEffectName(): string
  /**
   * @client
   * @weldAccessor __weld_GetHighestControlPoint
   */
  readonly GetHighestControlPoint: Accessor<boolean>
  /**
   * @client
   * @customName GetHighestControlPoint
   */
  __weld_GetHighestControlPoint(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetOwner
   */
  readonly GetOwner: Accessor<Entity>
  /**
   * @client
   * @customName GetOwner
   */
  __weld_GetOwner(): Entity
  /** @client */
  GetRenderBounds(): [Vector, Vector] & { readonly __tstlMultiReturn: unknown }
  /**
   * @client
   * @weldAccessor __weld_GetShouldSimulate
   */
  readonly GetShouldSimulate: Accessor<boolean>
  /**
   * @client
   * @customName GetShouldSimulate
   */
  __weld_GetShouldSimulate(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsFinished
   */
  readonly IsFinished: Accessor<boolean>
  /**
   * @client
   * @customName IsFinished
   */
  __weld_IsFinished(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsValid
   */
  readonly IsValid: Accessor<boolean>
  /**
   * @client
   * @customName IsValid
   */
  __weld_IsValid(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsViewModelEffect
   */
  readonly IsViewModelEffect: Accessor<boolean>
  /**
   * @client
   * @customName IsViewModelEffect
   */
  __weld_IsViewModelEffect(): boolean
  /** @client */
  Render(): void
  /** @client */
  Restart(): void
  /** @client */
  SetControlPoint(cpID: number, value: Vector): void
  /** @client */
  SetControlPointEntity(cpID: number, parent: Entity): void
  /** @client */
  SetControlPointForwardVector(cpID: number, forward: Vector): void
  /** @client */
  SetControlPointOrientation(cpID: number, forward: Vector, right: Vector, up: Vector): void
  /** @client */
  SetControlPointParent(childID: number, parentID: number): void
  /** @client */
  SetControlPointRightVector(cpID: number, right: Vector): void
  /** @client */
  SetControlPointUpVector(cpID: number, upward: Vector): void
  /** @client */
  SetIsViewModelEffect(isViewModel: boolean): void
  /** @client */
  SetShouldDraw(should: boolean): void
  /** @client */
  SetShouldSimulate(simulate: boolean): void
  /** @client */
  SetSortOrigin(origin: Vector): void
  /** @client */
  StartEmission(infiniteOnly?: boolean): void
  /** @client */
  StopEmission(infiniteOnly?: boolean, removeAllParticles?: boolean, wakeOnStop?: boolean): void
  /** @client */
  StopEmissionAndDestroyImmediately(): void
}

export interface MaterialHandle {
  GetColor(x: number, y: number): GameColor
  GetFloat(materialFloat: string): number
  GetInt(materialInt: string): number
  /** @weldAccessor __weld_GetKeyValues */
  readonly GetKeyValues: Accessor<LuaTable>
  /** @customName GetKeyValues */
  __weld_GetKeyValues(): LuaTable
  GetMatrix(materialMatrix: string): VMatrix
  /** @weldAccessor __weld_GetShader */
  readonly GetShader: Accessor<string>
  /** @customName GetShader */
  __weld_GetShader(): string
  GetString(materialString: string): string
  GetTexture(param: string): ITexture
  GetVector(materialVector: string): Vector
  GetVector4D(name: string): [number, number, number, number] & { readonly __tstlMultiReturn: unknown }
  GetVectorLinear(materialVector: string): Vector
  /** @weldAccessor __weld_Height */
  readonly Height: Accessor<number>
  /** @customName Height */
  __weld_Height(): number
  Recompute(): void
  SetFloat(materialFloat: string, float: number): void
  SetInt(materialInt: string, int: number): void
  SetMatrix(materialMatrix: string, matrix: VMatrix): void
  SetString(materialString: string, string: string): void
  SetTexture(materialTexture: string, texture: ITexture | string): void
  SetUndefined(materialValueName: string): void
  SetVector(MaterialVector: string, vec: Vector): void
  SetVector4D(name: string, x: number, y: number, z: number, w: number): void
  /** @weldAccessor __weld_Width */
  readonly Width: Accessor<number>
  /** @customName Width */
  __weld_Width(): number
}

export type IMaterial = MaterialHandle

export interface ITexture {
  Download(): void
  GetColor(x: number, y: number): GameColor
  /** @weldAccessor __weld_GetMappingHeight */
  readonly GetMappingHeight: Accessor<number>
  /** @customName GetMappingHeight */
  __weld_GetMappingHeight(): number
  /** @weldAccessor __weld_GetMappingWidth */
  readonly GetMappingWidth: Accessor<number>
  /** @customName GetMappingWidth */
  __weld_GetMappingWidth(): number
  /** @weldAccessor __weld_GetName */
  readonly GetName: Accessor<string>
  /** @customName GetName */
  __weld_GetName(): string
  /** @weldAccessor __weld_GetNumAnimationFrames */
  readonly GetNumAnimationFrames: Accessor<number>
  /** @customName GetNumAnimationFrames */
  __weld_GetNumAnimationFrames(): number
  /** @weldAccessor __weld_Height */
  readonly Height: Accessor<number>
  /** @customName Height */
  __weld_Height(): number
  /** @weldAccessor __weld_IsError */
  readonly IsError: Accessor<boolean>
  /** @customName IsError */
  __weld_IsError(): boolean
  /** @weldAccessor __weld_IsErrorTexture */
  readonly IsErrorTexture: Accessor<boolean>
  /** @customName IsErrorTexture */
  __weld_IsErrorTexture(): boolean
  /** @weldAccessor __weld_Width */
  readonly Width: Accessor<number>
  /** @customName Width */
  __weld_Width(): number
}

export interface IMesh {
  /** @client */
  BuildFromTriangles(vertexes: LuaTable): void
  /** @client */
  Destroy(): void
  /** @client */
  Draw(): void
  /** @client */
  DrawSkinned(bones: LuaTable, multiply?: boolean): void
  /**
   * @client
   * @weldAccessor __weld_IsValid
   */
  readonly IsValid: Accessor<boolean>
  /**
   * @client
   * @customName IsValid
   */
  __weld_IsValid(): boolean
}

export interface VMatrix {
  Add(input: VMatrix): void
  /** @weldAccessor __weld_GetForward */
  readonly GetForward: Accessor<Vector>
  /** @customName GetForward */
  __weld_GetForward(): Vector
  /** @weldAccessor __weld_GetInverseTR */
  readonly GetInverseTR: Accessor<VMatrix>
  /** @customName GetInverseTR */
  __weld_GetInverseTR(): VMatrix
  /** @weldAccessor __weld_GetRight */
  readonly GetRight: Accessor<Vector>
  /** @customName GetRight */
  __weld_GetRight(): Vector
  /** @weldAccessor __weld_GetScale */
  readonly GetScale: Accessor<Vector>
  /** @customName GetScale */
  __weld_GetScale(): Vector
  /** @weldAccessor __weld_GetTransposed */
  readonly GetTransposed: Accessor<VMatrix>
  /** @customName GetTransposed */
  __weld_GetTransposed(): VMatrix
  /** @weldAccessor __weld_GetUp */
  readonly GetUp: Accessor<Vector>
  /** @customName GetUp */
  __weld_GetUp(): Vector
  Identity(): void
  /** @weldAccessor __weld_Invert */
  readonly Invert: Accessor<boolean>
  /** @customName Invert */
  __weld_Invert(): boolean
  InvertTR(): void
  /** @weldAccessor __weld_IsRotationMatrix */
  readonly IsRotationMatrix: Accessor<boolean>
  /** @customName IsRotationMatrix */
  __weld_IsRotationMatrix(): boolean
  /** @weldAccessor __weld_IsZero */
  readonly IsZero: Accessor<boolean>
  /** @customName IsZero */
  __weld_IsZero(): boolean
  Mul(input: VMatrix): void
  Rotate(rotation: Angle): void
  Scale(scale: Vector): void
  ScaleTranslation(scale: number): void
  Set(src: VMatrix): void
  SetAngles(angle: Angle): void
  SetField(row: number, column: number, value: number): void
  SetForward(forward: Vector): void
  SetRight(right: Vector): void
  SetScale(scale: Vector): void
  SetUnpacked(
    e11: number,
    e12: number,
    e13: number,
    e14: number,
    e21: number,
    e22: number,
    e23: number,
    e24: number,
    e31: number,
    e32: number,
    e33: number,
    e34: number,
    e41: number,
    e42: number,
    e43: number,
    e44: number,
  ): void
  SetUp(up: Vector): void
  Sub(input: VMatrix): void
  /** @weldAccessor __weld_ToTable */
  readonly ToTable: Accessor<LuaTable>
  /** @customName ToTable */
  __weld_ToTable(): LuaTable
  Translate(translation: Vector): void
  Unpack(): [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ] & { readonly __tstlMultiReturn: unknown }
  Zero(): void
}

// Roadmap 1.1: Derma/UI interfaces.
// Appended as declaration-merging blocks to packages/core/index.ts.

export interface Panel {
  /** @client */
  Add(object_: Panel): Panel
  /** @client */
  Add(class_: string): Panel
  /** @client */
  Add(table: LuaTable): Panel
  /** @client */
  AlignBottom(offset?: number): void
  /** @client */
  AlignLeft(offset?: number): void
  /** @client */
  AlignRight(offset?: number): void
  /** @client */
  AlignTop(offset?: number): void
  /** @client */
  AlphaTo(
    alpha: number,
    duration: number,
    delay?: number,
    callback?: (this: void, ...args: unknown[]) => unknown,
  ): void
  /**
   * @client
   * @weldAccessor __weld_AnimTail
   */
  readonly AnimTail: Accessor<number>
  /**
   * @client
   * @customName AnimTail
   */
  __weld_AnimTail(): number
  /** @client */
  AnimationThinkInternal(): void
  /** @client */
  AppendText(txt: string): void
  /** @client */
  AppendTextWithURLs(txt: string): void
  /** @client */
  ApplyGWEN(GWENTable: LuaTable): void
  /** @client */
  Center(): void
  /** @client */
  CenterHorizontal(fraction?: number): void
  /** @client */
  CenterVertical(fraction?: number): void
  /**
   * @client
   * @weldAccessor __weld_ChildCount
   */
  readonly ChildCount: Accessor<number>
  /**
   * @client
   * @customName ChildCount
   */
  __weld_ChildCount(): number
  /** @client */
  ChildrenSize(): [number, number] & { readonly __tstlMultiReturn: unknown }
  /** @client */
  Clear(): void
  /** @client */
  ColorTo(
    color: GameColor,
    length: number,
    delay?: number,
    callback?: (this: void, ...args: unknown[]) => unknown,
  ): void
  /** @client */
  ConVarChanged(newValue: string): void
  /** @client */
  ConVarNumberThink(): void
  /** @client */
  ConVarStringThink(): void
  /** @client */
  CopyBase(srcPanel: Panel): void
  /** @client */
  CopyBounds(base: Panel): void
  /** @client */
  CopyHeight(base: Panel): void
  /** @client */
  CopyPos(base: Panel): void
  /** @client */
  CopySelected(): void
  /** @client */
  CopyWidth(base: Panel): void
  /** @client */
  CursorPos(): [number, number] & { readonly __tstlMultiReturn: unknown }
  /** @client */
  CutSelected(): void
  /** @client */
  DeleteCookie(cookieName: string): void
  /** @client */
  DisableLerp(): void
  /** @client */
  Distance(tgtPanel: Panel): number
  /** @client */
  DistanceFrom(posX: number, posY: number): number
  /** @client */
  DoModal(): void
  /** @client */
  DragClick(mcode: number): boolean
  /** @client */
  DragHover(HoverTime: number): void
  /** @client */
  DragHoverEnd(): void
  /** @client */
  DragMousePress(mouseCode: number): void
  /** @client */
  DragMouseRelease(mouseCode: number): boolean
  /** @client */
  DrawDragHover(x: number, y: number, width: number, height: number): void
  /** @client */
  DrawFilledRect(): void
  /** @client */
  DrawOutlinedRect(): void
  /** @client */
  DrawSelections(): void
  /** @client */
  DrawTextEntryText(textCol: LuaTable, highlightCol: LuaTable, cursorCol: LuaTable): void
  /** @client */
  DrawTexturedRect(): void
  /** @client */
  Droppable(name: string): LuaTable
  /**
   * @client
   * @weldAccessor __weld_EndBoxSelection
   */
  readonly EndBoxSelection: Accessor<boolean>
  /**
   * @client
   * @customName EndBoxSelection
   */
  __weld_EndBoxSelection(): boolean
  /** @client */
  Exec(cmd: string): void
  /** @client */
  Find(panelName: string): Panel
  /** @client */
  FocusNext(): void
  /** @client */
  FocusPrevious(): void
  /** @client */
  GWEN_SetCheckboxText(txt: string): void
  /** @client */
  GWEN_SetControlName(name: string): void
  /** @client */
  GWEN_SetDock(dockState: string): void
  /** @client */
  GWEN_SetHorizontalAlign(hAlign: string): void
  /** @client */
  GWEN_SetMargin(margins: LuaTable): void
  /** @client */
  GWEN_SetMax(maxValue: number): void
  /** @client */
  GWEN_SetMin(minValue: number): void
  /** @client */
  GWEN_SetPosition(pos: LuaTable): void
  /** @client */
  GWEN_SetSize(size: LuaTable): void
  /** @client */
  GWEN_SetText(txt: string): void
  /**
   * @client
   * @weldAccessor __weld_GetAlpha
   */
  readonly GetAlpha: Accessor<number>
  /**
   * @client
   * @customName GetAlpha
   */
  __weld_GetAlpha(): number
  /**
   * @client
   * @weldAccessor __weld_GetBGColor
   */
  readonly GetBGColor: Accessor<GameColor>
  /**
   * @client
   * @customName GetBGColor
   */
  __weld_GetBGColor(): GameColor
  /** @client */
  GetBounds(): [number, number, number, number] & { readonly __tstlMultiReturn: unknown }
  /**
   * @client
   * @weldAccessor __weld_GetCaretPos
   */
  readonly GetCaretPos: Accessor<number>
  /**
   * @client
   * @customName GetCaretPos
   */
  __weld_GetCaretPos(): number
  /** @client */
  GetChild(childIndex: number): Panel
  /** @client */
  GetChildPosition(pnl: Panel): [number, number] & { readonly __tstlMultiReturn: unknown }
  /**
   * @client
   * @weldAccessor __weld_GetChildren
   */
  readonly GetChildren: Accessor<LuaTable>
  /**
   * @client
   * @customName GetChildren
   */
  __weld_GetChildren(): LuaTable
  /** @client */
  GetChildrenInRect(x: number, y: number, w: number, h: number): LuaTable
  /**
   * @client
   * @weldAccessor __weld_GetClassName
   */
  readonly GetClassName: Accessor<string>
  /**
   * @client
   * @customName GetClassName
   */
  __weld_GetClassName(): string
  /** @client */
  GetClosestChild(x: number, y: number): [Panel, number] & { readonly __tstlMultiReturn: unknown }
  /**
   * @client
   * @weldAccessor __weld_GetContentAlignment
   */
  readonly GetContentAlignment: Accessor<number>
  /**
   * @client
   * @customName GetContentAlignment
   */
  __weld_GetContentAlignment(): number
  /** @client */
  GetContentSize(): [number, number] & { readonly __tstlMultiReturn: unknown }
  /** @client */
  GetCookie(cookieName: string, default_: string): string
  /**
   * @client
   * @weldAccessor __weld_GetCookieName
   */
  readonly GetCookieName: Accessor<string>
  /**
   * @client
   * @customName GetCookieName
   */
  __weld_GetCookieName(): string
  /** @client */
  GetCookieNumber(cookieName: string, default_: number): number
  /**
   * @client
   * @weldAccessor __weld_GetDock
   */
  readonly GetDock: Accessor<number>
  /**
   * @client
   * @customName GetDock
   */
  __weld_GetDock(): number
  /** @client */
  GetDockMargin(): [number, number, number, number] & { readonly __tstlMultiReturn: unknown }
  /** @client */
  GetDockPadding(): [number, number, number, number] & { readonly __tstlMultiReturn: unknown }
  /**
   * @client
   * @weldAccessor __weld_GetFGColor
   */
  readonly GetFGColor: Accessor<GameColor>
  /**
   * @client
   * @customName GetFGColor
   */
  __weld_GetFGColor(): GameColor
  /**
   * @client
   * @weldAccessor __weld_GetHTMLMaterial
   */
  readonly GetHTMLMaterial: Accessor<IMaterial>
  /**
   * @client
   * @customName GetHTMLMaterial
   */
  __weld_GetHTMLMaterial(): IMaterial
  /**
   * @client
   * @weldAccessor __weld_GetLineHeight
   */
  readonly GetLineHeight: Accessor<number>
  /**
   * @client
   * @customName GetLineHeight
   */
  __weld_GetLineHeight(): number
  /**
   * @client
   * @weldAccessor __weld_GetMaximumCharCount
   */
  readonly GetMaximumCharCount: Accessor<number>
  /**
   * @client
   * @customName GetMaximumCharCount
   */
  __weld_GetMaximumCharCount(): number
  /**
   * @client
   * @weldAccessor __weld_GetNumLines
   */
  readonly GetNumLines: Accessor<number>
  /**
   * @client
   * @customName GetNumLines
   */
  __weld_GetNumLines(): number
  /** @client */
  GetScrollStartIndexes(): [number, number] & { readonly __tstlMultiReturn: unknown }
  /**
   * @client
   * @weldAccessor __weld_GetSelectedChildren
   */
  readonly GetSelectedChildren: Accessor<LuaTable>
  /**
   * @client
   * @customName GetSelectedChildren
   */
  __weld_GetSelectedChildren(): LuaTable
  /** @client */
  GetSelectedTextRange(): [number, number] & { readonly __tstlMultiReturn: unknown }
  /**
   * @client
   * @weldAccessor __weld_GetSelectionCanvas
   */
  readonly GetSelectionCanvas: Accessor<Panel>
  /**
   * @client
   * @customName GetSelectionCanvas
   */
  __weld_GetSelectionCanvas(): Panel
  /**
   * @client
   * @weldAccessor __weld_GetSkin
   */
  readonly GetSkin: Accessor<LuaTable>
  /**
   * @client
   * @customName GetSkin
   */
  __weld_GetSkin(): LuaTable
  /**
   * @client
   * @weldAccessor __weld_GetTable
   */
  readonly GetTable: Accessor<LuaTable>
  /**
   * @client
   * @customName GetTable
   */
  __weld_GetTable(): LuaTable
  /**
   * @client
   * @weldAccessor __weld_GetTall
   */
  readonly GetTall: Accessor<number>
  /**
   * @client
   * @customName GetTall
   */
  __weld_GetTall(): number
  /** @client */
  GetTextInset(): [number, number] & { readonly __tstlMultiReturn: unknown }
  /** @client */
  GetTextSize(): [number, number] & { readonly __tstlMultiReturn: unknown }
  /**
   * @client
   * @weldAccessor __weld_GetTooltipDelay
   */
  readonly GetTooltipDelay: Accessor<number>
  /**
   * @client
   * @customName GetTooltipDelay
   */
  __weld_GetTooltipDelay(): number
  /**
   * @client
   * @weldAccessor __weld_GetTooltipPanel
   */
  readonly GetTooltipPanel: Accessor<Panel>
  /**
   * @client
   * @customName GetTooltipPanel
   */
  __weld_GetTooltipPanel(): Panel
  /** @client */
  GetValidReceiverSlot(): [Panel, LuaTable] & { readonly __tstlMultiReturn: unknown }
  /**
   * @client
   * @weldAccessor __weld_GetValue
   */
  readonly GetValue: Accessor<unknown>
  /**
   * @client
   * @customName GetValue
   */
  __weld_GetValue(): unknown
  /**
   * @client
   * @weldAccessor __weld_GetWide
   */
  readonly GetWide: Accessor<number>
  /**
   * @client
   * @customName GetWide
   */
  __weld_GetWide(): number
  /**
   * @client
   * @weldAccessor __weld_GetX
   */
  readonly GetX: Accessor<number>
  /**
   * @client
   * @customName GetX
   */
  __weld_GetX(): number
  /**
   * @client
   * @weldAccessor __weld_GetY
   */
  readonly GetY: Accessor<number>
  /**
   * @client
   * @customName GetY
   */
  __weld_GetY(): number
  /** @client */
  GoBack(): void
  /** @client */
  GoForward(): void
  /** @client */
  GoToHistoryOffset(offset: number): void
  /** @client */
  GotoTextEnd(): void
  /** @client */
  GotoTextStart(): void
  /**
   * @client
   * @weldAccessor __weld_HasChildren
   */
  readonly HasChildren: Accessor<boolean>
  /**
   * @client
   * @customName HasChildren
   */
  __weld_HasChildren(): boolean
  /**
   * @client
   * @weldAccessor __weld_HasHierarchicalFocus
   */
  readonly HasHierarchicalFocus: Accessor<boolean>
  /**
   * @client
   * @customName HasHierarchicalFocus
   */
  __weld_HasHierarchicalFocus(): boolean
  /** @client */
  HasParent(parentPanel: Panel): boolean
  /** @client */
  Hide(): void
  /** @client */
  InsertClickableTextEnd(): void
  /** @client */
  InsertClickableTextStart(signalValue: string): void
  /** @client */
  InsertColorChange(r: number, g: number, b: number, a: number): void
  /** @client */
  InsertFade(sustain: number, length: number): void
  /** @client */
  InvalidateChildren(recursive?: boolean): void
  /** @client */
  InvalidateParent(layoutNow?: boolean): void
  /** @client */
  IsChildHovered(immediate?: boolean): boolean
  /**
   * @client
   * @weldAccessor __weld_IsDraggable
   */
  readonly IsDraggable: Accessor<boolean>
  /**
   * @client
   * @customName IsDraggable
   */
  __weld_IsDraggable(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsDragging
   */
  readonly IsDragging: Accessor<boolean>
  /**
   * @client
   * @customName IsDragging
   */
  __weld_IsDragging(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsHovered
   */
  readonly IsHovered: Accessor<boolean>
  /**
   * @client
   * @customName IsHovered
   */
  __weld_IsHovered(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsKeyboardInputEnabled
   */
  readonly IsKeyboardInputEnabled: Accessor<boolean>
  /**
   * @client
   * @customName IsKeyboardInputEnabled
   */
  __weld_IsKeyboardInputEnabled(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsLoading
   */
  readonly IsLoading: Accessor<boolean>
  /**
   * @client
   * @customName IsLoading
   */
  __weld_IsLoading(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsMarkedForDeletion
   */
  readonly IsMarkedForDeletion: Accessor<boolean>
  /**
   * @client
   * @customName IsMarkedForDeletion
   */
  __weld_IsMarkedForDeletion(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsModal
   */
  readonly IsModal: Accessor<boolean>
  /**
   * @client
   * @customName IsModal
   */
  __weld_IsModal(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsMultiline
   */
  readonly IsMultiline: Accessor<boolean>
  /**
   * @client
   * @customName IsMultiline
   */
  __weld_IsMultiline(): boolean
  /** @client */
  IsOurChild(childPanel: Panel): boolean
  /**
   * @client
   * @weldAccessor __weld_IsPopup
   */
  readonly IsPopup: Accessor<boolean>
  /**
   * @client
   * @customName IsPopup
   */
  __weld_IsPopup(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsSelectable
   */
  readonly IsSelectable: Accessor<boolean>
  /**
   * @client
   * @customName IsSelectable
   */
  __weld_IsSelectable(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsSelected
   */
  readonly IsSelected: Accessor<boolean>
  /**
   * @client
   * @customName IsSelected
   */
  __weld_IsSelected(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsSelectionCanvas
   */
  readonly IsSelectionCanvas: Accessor<unknown>
  /**
   * @client
   * @customName IsSelectionCanvas
   */
  __weld_IsSelectionCanvas(): unknown
  /**
   * @client
   * @weldAccessor __weld_IsWorldClicker
   */
  readonly IsWorldClicker: Accessor<boolean>
  /**
   * @client
   * @customName IsWorldClicker
   */
  __weld_IsWorldClicker(): boolean
  /** @client */
  KillFocus(): void
  /** @client */
  LerpPositions(speed: number, easeOut: boolean): void
  /** @client */
  LoadGWENFile(filename: string, path?: string): void
  /** @client */
  LoadGWENString(str: string): void
  /** @client */
  LocalCursorPos(): [number, number] & { readonly __tstlMultiReturn: unknown }
  /** @client */
  LocalToScreen(posX: number, posY: number): [number, number] & { readonly __tstlMultiReturn: unknown }
  /** @client */
  MouseCapture(doCapture: boolean): void
  /** @client */
  MoveAbove(panel: Panel, offset?: number): void
  /** @client */
  MoveBelow(panel: Panel, offset?: number): void
  /** @client */
  MoveBy(
    moveX: number,
    moveY: number,
    time: number,
    delay?: number,
    ease?: number,
    callback?: (this: void, ...args: unknown[]) => unknown,
  ): void
  /** @client */
  MoveLeftOf(panel: Panel, offset?: number): void
  /** @client */
  MoveRightOf(panel: Panel, offset?: number): void
  /** @client */
  MoveTo(
    posX: number,
    posY: number,
    time: number,
    delay?: number,
    ease?: number,
    callback?: (this: void, ...args: unknown[]) => unknown,
  ): void
  /** @client */
  MoveToAfter(siblingPanel: Panel): boolean
  /** @client */
  MoveToBack(): void
  /** @client */
  MoveToBefore(siblingPanel: Panel): boolean
  /** @client */
  MoveToFront(): void
  /** @client */
  NewAnimation(
    length: number,
    delay?: number,
    ease?: number,
    callback?: (this: void, ...args: unknown[]) => unknown,
  ): LuaTable
  /** @client */
  NewObject(objectName: string): void
  /** @client */
  NewObjectCallback(objectName: string, callbackName: string): void
  /** @client */
  NoClipping(disableClipping: boolean): void
  /**
   * @client
   * @weldAccessor __weld_NumSelectedChildren
   */
  readonly NumSelectedChildren: Accessor<number>
  /**
   * @client
   * @customName NumSelectedChildren
   */
  __weld_NumSelectedChildren(): number
  /** @client */
  OpenURL(URL: string): void
  /** @client */
  PaintAt(posX: number, posY: number): void
  /** @client */
  PaintManual(unclamp?: boolean): void
  /** @client */
  ParentToHUD(): void
  /** @client */
  PositionLabel(lblWidth: number, x: number, y: number, lbl: Panel, panelObj: Panel): number
  /** @client */
  Prepare(): void
  /** @client */
  Queue(): void
  /** @client */
  RebuildSpawnIcon(): void
  /** @client */
  RebuildSpawnIconEx(data: LuaTable): void
  /** @client */
  Receiver(name: string, func: (this: void, ...args: unknown[]) => unknown, menu?: LuaTable): void
  /** @client */
  Refresh(ignoreCache?: boolean): void
  /** @client */
  ResetAllFades(hold: boolean, expiredOnly: boolean, newSustain: number): void
  /** @client */
  RunJavascript(js: string): void
  /** @client */
  SaveUndoState(): void
  /** @client */
  ScreenToLocal(screenX: number, screenY: number): [number, number] & { readonly __tstlMultiReturn: unknown }
  /** @client */
  SelectAll(): void
  /** @client */
  SelectAllOnFocus(): void
  /** @client */
  SelectNone(): void
  /** @client */
  SetAchievement(id: number): void
  /** @client */
  SetAllowNonAsciiCharacters(allowed: boolean): void
  /** @client */
  SetAnimationEnabled(enable: boolean): void
  /** @client */
  SetAutoDelete(autoDelete: boolean): void
  /** @client */
  SetBGColor(r: number, g: number, b: number, a: number): void
  /** @client */
  SetBGColor(color: GameColor): void
  /** @client */
  SetBGColorEx(r: number, g: number, b: number, a: number): void
  /** @client */
  SetCaretPos(offset: number): void
  /** @client */
  SetConVar(convar: string): void
  /** @client */
  SetContentAlignment(alignment: number): void
  /** @client */
  SetCookie(cookieName: string, value: string): void
  /** @client */
  SetCookieName(name: string): void
  /** @client */
  SetDragParent(parent: Panel): void
  /** @client */
  SetDrawLanguageID(visible: boolean): void
  /** @client */
  SetDrawLanguageIDAtLeft(left: boolean): void
  /** @client */
  SetDrawOnTop(drawOnTop?: boolean): void
  /** @client */
  SetDropTarget(x: number, y: number, width: number, height: number): void
  /** @client */
  SetExpensiveShadow(distance: number, Color: GameColor): void
  /** @client */
  SetFGColor(r: number, g: number, b: number, a: number): void
  /** @client */
  SetFGColor(color: GameColor): void
  /** @client */
  SetFGColorEx(r: number, g: number, b: number, a: number): void
  /** @client */
  SetFocusTopLevel(state: boolean): void
  /** @client */
  SetFontInternal(fontName: string): void
  /** @client */
  SetHTML(HTML: string): void
  /** @client */
  SetHeight(height: number): void
  /** @client */
  SetKeyboardInputEnabled(enable: boolean): void
  /** @client */
  SetLineHeight(height: number): void
  /** @client */
  SetMaximumCharCount(maxChar: number): void
  /** @client */
  SetMinimumSize(minW?: number, minH?: number): void
  /** @client */
  SetModel(ModelPath: string, skin?: number, bodygroups?: string): void
  /** @client */
  SetMultiline(multiline: boolean): void
  /** @client */
  SetName(name: string): void
  /** @client */
  SetOpenLinksExternally(openExternally: boolean): void
  /** @client */
  SetPaintBorderEnabled(paintBorder: boolean): void
  /** @client */
  SetPaintedManually(paintedManually: boolean): void
  /** @client */
  SetPlayer(player: Player, size?: number): void
  /** @client */
  SetPopupStayAtBack(stayAtBack: boolean): void
  /** @client */
  SetRenderInScreenshots(renderInScreenshot: boolean): void
  /** @client */
  SetSelectable(selectable: boolean): void
  /** @client */
  SetSelected(selected?: boolean): void
  /** @client */
  SetSelectionCanvas(set_: boolean): void
  /** @client */
  SetSkin(skinName: string): void
  /** @client */
  SetSpawnIcon(icon: string): void
  /** @client */
  SetSteamID(steamid: string, size: number): void
  /** @client */
  SetTabPosition(position: number): void
  /** @client */
  SetTall(height: number): void
  /** @client */
  SetTerm(delay: number): void
  /** @client */
  SetTextHidden(arg0: boolean): void
  /** @client */
  SetTextInset(insetX: number, insetY: number): void
  /** @client */
  SetTextSelectionColors(textColor: GameColor, backgroundColor: GameColor): void
  /** @client */
  SetToFullHeight(): void
  /** @client */
  SetTooltipDelay(tooltip: number): void
  /** @client */
  SetTooltipPanel(tooltipPanel?: Panel): void
  /** @client */
  SetTooltipPanelOverride(override: string): void
  /** @client */
  SetURL(url: string): void
  /** @client */
  SetUnderlineFont(fontName: string): void
  /** @client */
  SetVerticalScrollbarEnabled(display?: boolean): void
  /** @client */
  SetWide(width: number): void
  /** @client */
  SetWidth(width: number): void
  /** @client */
  SetWorldClicker(enable: boolean): void
  /** @client */
  SetWrap(wrap: boolean): void
  /** @client */
  SetX(x: number): void
  /** @client */
  SetY(y: number): void
  /** @client */
  Show(): void
  /** @client */
  SizeTo(
    sizeW?: number,
    sizeH?: number,
    time?: number,
    delay?: number,
    ease?: number,
    callback?: (this: void, ...args: unknown[]) => unknown,
  ): LuaTable
  /** @client */
  SizeToChildren(sizeW?: boolean, sizeH?: boolean): void
  /** @client */
  SizeToContentsX(addVal?: number): void
  /** @client */
  SizeToContentsY(addVal?: number): void
  /** @client */
  SlideDown(Length: number): void
  /** @client */
  SlideUp(Length: number): void
  /** @client */
  StartBoxSelection(): void
  /** @client */
  Stop(): void
  /** @client */
  StopLoading(): void
  /** @client */
  StretchBottomTo(tgtPanel: Panel, offset?: number): void
  /** @client */
  StretchRightTo(tgtPanel: Panel, offset?: number): void
  /** @client */
  StretchToParent(offsetLeft?: number, offsetTop?: number, offsetRight?: number, offsetBottom?: number): void
  /** @client */
  ToggleSelection(): void
  /** @client */
  ToggleVisible(): void
  /** @client */
  Undo(): void
  /** @client */
  UnselectAll(): void
  /** @client */
  UpdateHTMLTexture(): void
}
export interface DFrame {
  /** @client */
  Close(): void
  /**
   * @client
   * @weldAccessor __weld_GetBackgroundBlur
   */
  readonly GetBackgroundBlur: Accessor<boolean>
  /**
   * @client
   * @customName GetBackgroundBlur
   */
  __weld_GetBackgroundBlur(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetDeleteOnClose
   */
  readonly GetDeleteOnClose: Accessor<boolean>
  /**
   * @client
   * @customName GetDeleteOnClose
   */
  __weld_GetDeleteOnClose(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetDraggable
   */
  readonly GetDraggable: Accessor<boolean>
  /**
   * @client
   * @customName GetDraggable
   */
  __weld_GetDraggable(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetIsMenu
   */
  readonly GetIsMenu: Accessor<boolean>
  /**
   * @client
   * @customName GetIsMenu
   */
  __weld_GetIsMenu(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetMinHeight
   */
  readonly GetMinHeight: Accessor<number>
  /**
   * @client
   * @customName GetMinHeight
   */
  __weld_GetMinHeight(): number
  /**
   * @client
   * @weldAccessor __weld_GetMinWidth
   */
  readonly GetMinWidth: Accessor<number>
  /**
   * @client
   * @customName GetMinWidth
   */
  __weld_GetMinWidth(): number
  /**
   * @client
   * @weldAccessor __weld_GetPaintShadow
   */
  readonly GetPaintShadow: Accessor<boolean>
  /**
   * @client
   * @customName GetPaintShadow
   */
  __weld_GetPaintShadow(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetScreenLock
   */
  readonly GetScreenLock: Accessor<boolean>
  /**
   * @client
   * @customName GetScreenLock
   */
  __weld_GetScreenLock(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetSizable
   */
  readonly GetSizable: Accessor<boolean>
  /**
   * @client
   * @customName GetSizable
   */
  __weld_GetSizable(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetTitle
   */
  readonly GetTitle: Accessor<string>
  /**
   * @client
   * @customName GetTitle
   */
  __weld_GetTitle(): string
  /**
   * @client
   * @weldAccessor __weld_IsActive
   */
  readonly IsActive: Accessor<boolean>
  /**
   * @client
   * @customName IsActive
   */
  __weld_IsActive(): boolean
  /** @client */
  OnClose(): void
  /** @client */
  SetBackgroundBlur(blur: boolean): void
  /** @client */
  SetDeleteOnClose(shouldDelete: boolean): void
  /** @client */
  SetIcon(path: string): void
  /** @client */
  SetIsMenu(isMenu: boolean): void
  /** @client */
  SetMinHeight(minH: number): void
  /** @client */
  SetMinWidth(minW: number): void
  /** @client */
  SetPaintShadow(shouldPaint: boolean): void
  /** @client */
  SetScreenLock(lock: boolean): void
  /** @client */
  ShowCloseButton(show: boolean): void
}
export interface DLabel {
  /** @client */
  DoClick(): void
  /** @client */
  DoClickInternal(): void
  /** @client */
  DoDoubleClick(): void
  /** @client */
  DoDoubleClickInternal(): void
  /** @client */
  DoMiddleClick(): void
  /** @client */
  DoRightClick(): void
  /**
   * @client
   * @weldAccessor __weld_GetAutoStretchVertical
   */
  readonly GetAutoStretchVertical: Accessor<boolean>
  /**
   * @client
   * @customName GetAutoStretchVertical
   */
  __weld_GetAutoStretchVertical(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetBright
   */
  readonly GetBright: Accessor<boolean>
  /**
   * @client
   * @customName GetBright
   */
  __weld_GetBright(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetColor
   */
  readonly GetColor: Accessor<GameColor>
  /**
   * @client
   * @customName GetColor
   */
  __weld_GetColor(): GameColor
  /**
   * @client
   * @weldAccessor __weld_GetDark
   */
  readonly GetDark: Accessor<boolean>
  /**
   * @client
   * @customName GetDark
   */
  __weld_GetDark(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetDoubleClickingEnabled
   */
  readonly GetDoubleClickingEnabled: Accessor<boolean>
  /**
   * @client
   * @customName GetDoubleClickingEnabled
   */
  __weld_GetDoubleClickingEnabled(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetFont
   */
  readonly GetFont: Accessor<string>
  /**
   * @client
   * @customName GetFont
   */
  __weld_GetFont(): string
  /**
   * @client
   * @weldAccessor __weld_GetHighlight
   */
  readonly GetHighlight: Accessor<boolean>
  /**
   * @client
   * @customName GetHighlight
   */
  __weld_GetHighlight(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetIsMenu
   */
  readonly GetIsMenu: Accessor<boolean>
  /**
   * @client
   * @customName GetIsMenu
   */
  __weld_GetIsMenu(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetIsToggle
   */
  readonly GetIsToggle: Accessor<boolean>
  /**
   * @client
   * @customName GetIsToggle
   */
  __weld_GetIsToggle(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetPaintBackground
   */
  readonly GetPaintBackground: Accessor<boolean>
  /**
   * @client
   * @customName GetPaintBackground
   */
  __weld_GetPaintBackground(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetTextColor
   */
  readonly GetTextColor: Accessor<GameColor>
  /**
   * @client
   * @customName GetTextColor
   */
  __weld_GetTextColor(): GameColor
  /**
   * @client
   * @weldAccessor __weld_GetTextStyleColor
   */
  readonly GetTextStyleColor: Accessor<GameColor>
  /**
   * @client
   * @customName GetTextStyleColor
   */
  __weld_GetTextStyleColor(): GameColor
  /**
   * @client
   * @weldAccessor __weld_GetToggle
   */
  readonly GetToggle: Accessor<boolean>
  /**
   * @client
   * @customName GetToggle
   */
  __weld_GetToggle(): boolean
  /** @client */
  OnDepressed(): void
  /** @client */
  OnReleased(): void
  /** @client */
  OnToggled(toggleState: boolean): void
  /** @client */
  SetAutoStretchVertical(stretch: boolean): void
  /** @client */
  SetBright(bright: boolean): void
  /** @client */
  SetColor(color: GameColor): void
  /** @client */
  SetDark(dark: boolean): void
  /** @client */
  SetDoubleClickingEnabled(enable: boolean): void
  /** @client */
  SetFont(fontName: string): void
  /** @client */
  SetHighlight(highlight: boolean): void
  /** @client */
  SetIsMenu(isMenu: boolean): void
  /** @client */
  SetIsToggle(allowToggle: boolean): void
  /** @client */
  SetPaintBackground(paint: boolean): void
  /** @client */
  SetTextColor(color: GameColor): void
  /** @client */
  SetTextStyleColor(color: GameColor): void
  /** @client */
  SetToggle(toggleState: boolean): void
  /** @client */
  Toggle(): void
  /** @client */
  UpdateColours(skin: LuaTable): void
  /** @client */
  UpdateFGColor(): void
}
export interface DButton extends DLabel {
  /**
   * @client
   * @weldAccessor __weld_IsDown
   */
  readonly IsDown: Accessor<boolean>
  /**
   * @client
   * @customName IsDown
   */
  __weld_IsDown(): boolean
  /** @client */
  SetConsoleCommand(command: string, args?: string): void
  /** @client */
  SetImage(img?: string): void
  /** @client */
  SetMaterial(img?: IMaterial): void
  /** @client */
  UpdateColours(skin: LuaTable): void
}
export interface DPanel {
  /**
   * @client
   * @weldAccessor __weld_GetBackgroundColor
   */
  readonly GetBackgroundColor: Accessor<GameColor>
  /**
   * @client
   * @customName GetBackgroundColor
   */
  __weld_GetBackgroundColor(): GameColor
  /**
   * @client
   * @weldAccessor __weld_GetIsMenu
   */
  readonly GetIsMenu: Accessor<boolean>
  /**
   * @client
   * @customName GetIsMenu
   */
  __weld_GetIsMenu(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetPaintBackground
   */
  readonly GetPaintBackground: Accessor<boolean>
  /**
   * @client
   * @customName GetPaintBackground
   */
  __weld_GetPaintBackground(): boolean
  /** @client */
  SetBackgroundColor(color: GameColor): void
  /** @client */
  SetIsMenu(isMenu: boolean): void
  /** @client */
  SetPaintBackground(paint: boolean): void
}
export interface DTextEntry extends Panel {
  /** @client */
  AddHistory(text: string): void
  /** @client */
  AllowInput(char: string): boolean
  /** @client */
  CheckNumeric(strValue: string): boolean
  /** @client */
  GetAutoComplete(inputText: string): LuaTable
  /**
   * @client
   * @weldAccessor __weld_GetCursorColor
   */
  readonly GetCursorColor: Accessor<GameColor>
  /**
   * @client
   * @customName GetCursorColor
   */
  __weld_GetCursorColor(): GameColor
  /**
   * @client
   * @weldAccessor __weld_GetEnterAllowed
   */
  readonly GetEnterAllowed: Accessor<boolean>
  /**
   * @client
   * @customName GetEnterAllowed
   */
  __weld_GetEnterAllowed(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetFloat
   */
  readonly GetFloat: Accessor<number>
  /**
   * @client
   * @customName GetFloat
   */
  __weld_GetFloat(): number
  /**
   * @client
   * @weldAccessor __weld_GetHighlightColor
   */
  readonly GetHighlightColor: Accessor<GameColor>
  /**
   * @client
   * @customName GetHighlightColor
   */
  __weld_GetHighlightColor(): GameColor
  /**
   * @client
   * @weldAccessor __weld_GetHistoryEnabled
   */
  readonly GetHistoryEnabled: Accessor<boolean>
  /**
   * @client
   * @customName GetHistoryEnabled
   */
  __weld_GetHistoryEnabled(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetInt
   */
  readonly GetInt: Accessor<number>
  /**
   * @client
   * @customName GetInt
   */
  __weld_GetInt(): number
  /**
   * @client
   * @weldAccessor __weld_GetNumeric
   */
  readonly GetNumeric: Accessor<boolean>
  /**
   * @client
   * @customName GetNumeric
   */
  __weld_GetNumeric(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetPaintBackground
   */
  readonly GetPaintBackground: Accessor<boolean>
  /**
   * @client
   * @customName GetPaintBackground
   */
  __weld_GetPaintBackground(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetPlaceholderColor
   */
  readonly GetPlaceholderColor: Accessor<GameColor>
  /**
   * @client
   * @customName GetPlaceholderColor
   */
  __weld_GetPlaceholderColor(): GameColor
  /**
   * @client
   * @weldAccessor __weld_GetPlaceholderText
   */
  readonly GetPlaceholderText: Accessor<string>
  /**
   * @client
   * @customName GetPlaceholderText
   */
  __weld_GetPlaceholderText(): string
  /**
   * @client
   * @weldAccessor __weld_GetTabbingDisabled
   */
  readonly GetTabbingDisabled: Accessor<boolean>
  /**
   * @client
   * @customName GetTabbingDisabled
   */
  __weld_GetTabbingDisabled(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetTextColor
   */
  readonly GetTextColor: Accessor<GameColor>
  /**
   * @client
   * @customName GetTextColor
   */
  __weld_GetTextColor(): GameColor
  /**
   * @client
   * @weldAccessor __weld_GetUpdateOnType
   */
  readonly GetUpdateOnType: Accessor<boolean>
  /**
   * @client
   * @customName GetUpdateOnType
   */
  __weld_GetUpdateOnType(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsEditing
   */
  readonly IsEditing: Accessor<boolean>
  /**
   * @client
   * @customName IsEditing
   */
  __weld_IsEditing(): boolean
  /** @client */
  OnChange(): void
  /** @client */
  OnEnter(value: string): void
  /** @client */
  OnGetFocus(): void
  /** @client */
  OnKeyCode(keyCode: number): void
  /** @client */
  OnLoseFocus(): void
  /** @client */
  OnTextChanged(noMenuRemoval: boolean): void
  /** @client */
  OnValueChange(value: string): void
  /** @client */
  OpenAutoComplete(tab: LuaTable): void
  /** @client */
  SetCursorColor(color: GameColor): void
  /** @client */
  SetEditable(enabled: boolean): void
  /** @client */
  SetEnterAllowed(allowEnter: boolean): void
  /** @client */
  SetFont(font: string): void
  /** @client */
  SetHighlightColor(color: GameColor): void
  /** @client */
  SetHistoryEnabled(enable: boolean): void
  /** @client */
  SetNumeric(numericOnly: boolean): void
  /** @client */
  SetPaintBackground(show: boolean): void
  /** @client */
  SetPlaceholderColor(color?: GameColor): void
  /** @client */
  SetPlaceholderText(text?: string): void
  /** @client */
  SetTabbingDisabled(enabled: boolean): void
  /** @client */
  SetTextColor(color: GameColor): void
  /** @client */
  SetUpdateOnType(updateOnType: boolean): void
  /** @client */
  SetValue(text: string): void
  /** @client */
  UpdateConvarValue(): void
  /** @client */
  UpdateFromHistory(): void
  /** @client */
  UpdateFromMenu(): void
}
export interface DListView extends DPanel {
  /** @client */
  AddColumn(column: string, position?: number): Panel
  /** @client */
  AddLine(...args: unknown[]): Panel
  /** @client */
  ClearSelection(): void
  /** @client */
  ColumnWidth(column: number): number
  /**
   * @client
   * @weldAccessor __weld_DataLayout
   */
  readonly DataLayout: Accessor<number>
  /**
   * @client
   * @customName DataLayout
   */
  __weld_DataLayout(): number
  /** @client */
  DisableScrollbar(): void
  /** @client */
  DoDoubleClick(lineID: number, line: Panel): void
  /** @client */
  FixColumnsLayout(): void
  /**
   * @client
   * @weldAccessor __weld_GetCanvas
   */
  readonly GetCanvas: Accessor<Panel>
  /**
   * @client
   * @customName GetCanvas
   */
  __weld_GetCanvas(): Panel
  /**
   * @client
   * @weldAccessor __weld_GetDataHeight
   */
  readonly GetDataHeight: Accessor<number>
  /**
   * @client
   * @customName GetDataHeight
   */
  __weld_GetDataHeight(): number
  /**
   * @client
   * @weldAccessor __weld_GetDirty
   */
  readonly GetDirty: Accessor<boolean>
  /**
   * @client
   * @customName GetDirty
   */
  __weld_GetDirty(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetHeaderHeight
   */
  readonly GetHeaderHeight: Accessor<number>
  /**
   * @client
   * @customName GetHeaderHeight
   */
  __weld_GetHeaderHeight(): number
  /**
   * @client
   * @weldAccessor __weld_GetHideHeaders
   */
  readonly GetHideHeaders: Accessor<boolean>
  /**
   * @client
   * @customName GetHideHeaders
   */
  __weld_GetHideHeaders(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetInnerTall
   */
  readonly GetInnerTall: Accessor<number>
  /**
   * @client
   * @customName GetInnerTall
   */
  __weld_GetInnerTall(): number
  /** @client */
  GetLine(id: number): Panel
  /**
   * @client
   * @weldAccessor __weld_GetLines
   */
  readonly GetLines: Accessor<LuaTable>
  /**
   * @client
   * @customName GetLines
   */
  __weld_GetLines(): LuaTable
  /**
   * @client
   * @weldAccessor __weld_GetMultiSelect
   */
  readonly GetMultiSelect: Accessor<boolean>
  /**
   * @client
   * @customName GetMultiSelect
   */
  __weld_GetMultiSelect(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetSelected
   */
  readonly GetSelected: Accessor<LuaTable>
  /**
   * @client
   * @customName GetSelected
   */
  __weld_GetSelected(): LuaTable
  /** @client */
  GetSelectedLine(): [number, Panel] & { readonly __tstlMultiReturn: unknown }
  /**
   * @client
   * @weldAccessor __weld_GetSortable
   */
  readonly GetSortable: Accessor<boolean>
  /**
   * @client
   * @customName GetSortable
   */
  __weld_GetSortable(): boolean
  /** @client */
  GetSortedID(lineId: number): number
  /** @client */
  OnClickLine(line: Panel, isSelected: boolean): void
  /** @client */
  OnRequestResize(column: Panel, size: number): void
  /** @client */
  OnRowRightClick(lineID: number, line: Panel): void
  /** @client */
  OnRowSelected(rowIndex: number, row: Panel): void
  /** @client */
  RemoveLine(line: number): void
  /** @client */
  SelectFirstItem(): void
  /** @client */
  SelectItem(Line: Panel): void
  /** @client */
  SetDataHeight(height: number): void
  /** @client */
  SetDirty(isDirty: boolean): void
  /** @client */
  SetHeaderHeight(height: number): void
  /** @client */
  SetHideHeaders(hide: boolean): void
  /** @client */
  SetMultiSelect(allowMultiSelect: boolean): void
  /** @client */
  SetSortable(isSortable: boolean): void
  /** @client */
  SortByColumn(columnIndex: number, descending?: boolean): void
  /** @client */
  SortByColumns(
    column1?: number,
    descrending1?: boolean,
    column2?: number,
    descrending2?: boolean,
    column3?: number,
    descrending3?: boolean,
    column4?: number,
    descrending4?: boolean,
  ): void
}
export interface DScrollPanel extends DPanel {
  /** @client */
  AddItem(pnl: Panel): void
  /**
   * @client
   * @weldAccessor __weld_GetCanvas
   */
  readonly GetCanvas: Accessor<Panel>
  /**
   * @client
   * @customName GetCanvas
   */
  __weld_GetCanvas(): Panel
  /**
   * @client
   * @weldAccessor __weld_GetVBar
   */
  readonly GetVBar: Accessor<Panel>
  /**
   * @client
   * @customName GetVBar
   */
  __weld_GetVBar(): Panel
  /**
   * @client
   * @weldAccessor __weld_InnerWidth
   */
  readonly InnerWidth: Accessor<number>
  /**
   * @client
   * @customName InnerWidth
   */
  __weld_InnerWidth(): number
  /** @client */
  PerformLayoutInternal(): void
  /** @client */
  Rebuild(): void
  /** @client */
  ScrollToChild(panel: Panel): void
  /** @client */
  SetCanvas(canvas: Panel): void
}
export interface DComboBox extends DButton {
  /** @client */
  AddChoice(value: string, data?: unknown, select?: boolean, icon?: string): number
  /** @client */
  AddSpacer(): void
  /** @client */
  CheckConVarChanges(): void
  /** @client */
  ChooseOption(value: string, index: number): void
  /** @client */
  ChooseOptionID(index: number): void
  /** @client */
  Clear(): void
  /** @client */
  CloseMenu(): void
  /** @client */
  GetOptionData(index: number): unknown
  /** @client */
  GetOptionText(index: number): string
  /** @client */
  GetOptionTextByData(data: string): string
  /** @client */
  GetSelected(): [string, unknown] & { readonly __tstlMultiReturn: unknown }
  /**
   * @client
   * @weldAccessor __weld_GetSelectedID
   */
  readonly GetSelectedID: Accessor<number>
  /**
   * @client
   * @customName GetSelectedID
   */
  __weld_GetSelectedID(): number
  /**
   * @client
   * @weldAccessor __weld_GetSortItems
   */
  readonly GetSortItems: Accessor<boolean>
  /**
   * @client
   * @customName GetSortItems
   */
  __weld_GetSortItems(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsMenuOpen
   */
  readonly IsMenuOpen: Accessor<boolean>
  /**
   * @client
   * @customName IsMenuOpen
   */
  __weld_IsMenuOpen(): boolean
  /** @client */
  OnMenuOpened(menu: Panel): void
  /** @client */
  OnSelect(index: number, value: string, data: unknown): void
  /** @client */
  OpenMenu(): void
  /** @client */
  RemoveChoice(index: number): [string, unknown] & { readonly __tstlMultiReturn: unknown }
  /** @client */
  SetSortItems(sort: boolean): void
  /** @client */
  SetValue(value: string): void
}
export interface DCheckBox extends DButton {
  /** @client */
  DoClick(): void
  /**
   * @client
   * @weldAccessor __weld_GetChecked
   */
  readonly GetChecked: Accessor<boolean>
  /**
   * @client
   * @customName GetChecked
   */
  __weld_GetChecked(): boolean
  /**
   * @client
   * @weldAccessor __weld_IsEditing
   */
  readonly IsEditing: Accessor<boolean>
  /**
   * @client
   * @customName IsEditing
   */
  __weld_IsEditing(): boolean
  /** @client */
  OnChange(bVal: boolean): void
  /** @client */
  SetChecked(checked: boolean): void
  /** @client */
  SetValue(checked: boolean): void
  /** @client */
  Toggle(): void
}
export interface DNumSlider extends Panel {
  /**
   * @client
   * @weldAccessor __weld_GetDecimals
   */
  readonly GetDecimals: Accessor<number>
  /**
   * @client
   * @customName GetDecimals
   */
  __weld_GetDecimals(): number
  /**
   * @client
   * @weldAccessor __weld_GetDefaultValue
   */
  readonly GetDefaultValue: Accessor<number>
  /**
   * @client
   * @customName GetDefaultValue
   */
  __weld_GetDefaultValue(): number
  /**
   * @client
   * @weldAccessor __weld_GetMax
   */
  readonly GetMax: Accessor<number>
  /**
   * @client
   * @customName GetMax
   */
  __weld_GetMax(): number
  /**
   * @client
   * @weldAccessor __weld_GetMin
   */
  readonly GetMin: Accessor<number>
  /**
   * @client
   * @customName GetMin
   */
  __weld_GetMin(): number
  /**
   * @client
   * @weldAccessor __weld_GetRange
   */
  readonly GetRange: Accessor<number>
  /**
   * @client
   * @customName GetRange
   */
  __weld_GetRange(): number
  /**
   * @client
   * @weldAccessor __weld_GetTextArea
   */
  readonly GetTextArea: Accessor<DTextEntry>
  /**
   * @client
   * @customName GetTextArea
   */
  __weld_GetTextArea(): DTextEntry
  /**
   * @client
   * @weldAccessor __weld_GetValue
   */
  readonly GetValue: Accessor<number>
  /**
   * @client
   * @customName GetValue
   */
  __weld_GetValue(): number
  /**
   * @client
   * @weldAccessor __weld_IsEditing
   */
  readonly IsEditing: Accessor<boolean>
  /**
   * @client
   * @customName IsEditing
   */
  __weld_IsEditing(): boolean
  /** @client */
  OnValueChanged(value: number): void
  /** @client */
  ResetToDefaultValue(): void
  /** @client */
  SetConVar(cvar: string): void
  /** @client */
  SetDark(dark: boolean): void
  /** @client */
  SetDecimals(decimals: number): void
  /** @client */
  SetDefaultValue(default_: number): void
  /** @client */
  SetMax(max: number): void
  /** @client */
  SetMin(min: number): void
  /** @client */
  SetMinMax(min: number, max: number): void
  /** @client */
  SetValue(val: number): void
  /** @client */
  TranslateSliderValues(x: number, y: number): [number, number] & { readonly __tstlMultiReturn: unknown }
  /** @client */
  UpdateNotches(): void
  /** @client */
  ValueChanged(value: number): void
}
export interface DPropertySheet extends Panel {
  /** @client */
  AddSheet(
    name: string,
    pnl: Panel,
    icon?: string,
    noStretchX?: boolean,
    noStretchY?: boolean,
    tooltip?: string,
  ): LuaTable
  /** @client */
  CloseTab(tab: Panel, removePanel: boolean): Panel
  /** @client */
  CrossFade(anim: LuaTable, delta: number, data: LuaTable): void
  /**
   * @client
   * @weldAccessor __weld_GetActiveTab
   */
  readonly GetActiveTab: Accessor<Panel>
  /**
   * @client
   * @customName GetActiveTab
   */
  __weld_GetActiveTab(): Panel
  /**
   * @client
   * @weldAccessor __weld_GetFadeTime
   */
  readonly GetFadeTime: Accessor<number>
  /**
   * @client
   * @customName GetFadeTime
   */
  __weld_GetFadeTime(): number
  /**
   * @client
   * @weldAccessor __weld_GetItems
   */
  readonly GetItems: Accessor<LuaTable>
  /**
   * @client
   * @customName GetItems
   */
  __weld_GetItems(): LuaTable
  /**
   * @client
   * @weldAccessor __weld_GetPadding
   */
  readonly GetPadding: Accessor<number>
  /**
   * @client
   * @customName GetPadding
   */
  __weld_GetPadding(): number
  /** @client */
  OnActiveTabChanged(old: Panel, new_: Panel): void
  /** @client */
  SetActiveTab(tab: Panel): void
  /** @client */
  SetFadeTime(time?: number): void
  /** @client */
  SetPadding(padding?: number): void
  /** @client */
  SetupCloseButton(func: (this: void, ...args: unknown[]) => unknown): void
  /** @client */
  SizeToContentWidth(): void
  /** @client */
  SwitchToName(name: string): void
}
export interface DModelPanel extends DButton {
  /** @client */
  DrawModel(): void
  /**
   * @client
   * @weldAccessor __weld_GetAmbientLight
   */
  readonly GetAmbientLight: Accessor<GameColor>
  /**
   * @client
   * @customName GetAmbientLight
   */
  __weld_GetAmbientLight(): GameColor
  /**
   * @client
   * @weldAccessor __weld_GetAnimSpeed
   */
  readonly GetAnimSpeed: Accessor<number>
  /**
   * @client
   * @customName GetAnimSpeed
   */
  __weld_GetAnimSpeed(): number
  /**
   * @client
   * @weldAccessor __weld_GetAnimated
   */
  readonly GetAnimated: Accessor<boolean>
  /**
   * @client
   * @customName GetAnimated
   */
  __weld_GetAnimated(): boolean
  /**
   * @client
   * @weldAccessor __weld_GetCamPos
   */
  readonly GetCamPos: Accessor<Vector>
  /**
   * @client
   * @customName GetCamPos
   */
  __weld_GetCamPos(): Vector
  /**
   * @client
   * @weldAccessor __weld_GetColor
   */
  readonly GetColor: Accessor<GameColor>
  /**
   * @client
   * @customName GetColor
   */
  __weld_GetColor(): GameColor
  /**
   * @client
   * @weldAccessor __weld_GetEntity
   */
  readonly GetEntity: Accessor<Entity>
  /**
   * @client
   * @customName GetEntity
   */
  __weld_GetEntity(): Entity
  /**
   * @client
   * @weldAccessor __weld_GetFOV
   */
  readonly GetFOV: Accessor<number>
  /**
   * @client
   * @customName GetFOV
   */
  __weld_GetFOV(): number
  /**
   * @client
   * @weldAccessor __weld_GetLookAng
   */
  readonly GetLookAng: Accessor<Angle>
  /**
   * @client
   * @customName GetLookAng
   */
  __weld_GetLookAng(): Angle
  /**
   * @client
   * @weldAccessor __weld_GetLookAt
   */
  readonly GetLookAt: Accessor<Vector>
  /**
   * @client
   * @customName GetLookAt
   */
  __weld_GetLookAt(): Vector
  /**
   * @client
   * @weldAccessor __weld_GetModel
   */
  readonly GetModel: Accessor<string>
  /**
   * @client
   * @customName GetModel
   */
  __weld_GetModel(): string
  /** @client */
  LayoutEntity(entity: Entity): void
  /** @client */
  PostDrawModel(ent: Entity): void
  /** @client */
  PreDrawModel(ent: Entity): boolean
  /** @client */
  RunAnimation(): void
  /** @client */
  SetAmbientLight(color: GameColor): void
  /** @client */
  SetAnimSpeed(animSpeed: number): void
  /** @client */
  SetAnimated(animated: boolean): void
  /** @client */
  SetCamPos(pos: Vector): void
  /** @client */
  SetColor(color: GameColor): void
  /** @client */
  SetDirectionalLight(direction: number, color: GameColor): void
  /** @client */
  SetEntity(ent: Entity): void
  /** @client */
  SetFOV(fov: number): void
  /** @client */
  SetLookAng(ang: Angle): void
  /** @client */
  SetLookAt(pos: Vector): void
  /** @client */
  SetModel(model: string): void
  /** @client */
  StartScene(path: string): void
}
export interface DHTML extends Panel {
  /** @client */
  AddFunction(library: string, name: string, callback: (this: void, ...args: unknown[]) => unknown): void
  /** @client */
  Call(js: string): void
  /**
   * @client
   * @weldAccessor __weld_GetAllowLua
   */
  readonly GetAllowLua: Accessor<boolean>
  /**
   * @client
   * @customName GetAllowLua
   */
  __weld_GetAllowLua(): boolean
  /** @client */
  QueueJavascript(js: string): void
  /** @client */
  SetAllowLua(allow?: boolean): void
}

export interface Vector {
  DistToSqr(otherVector: Vector): number
  AngleEx(up: Vector): Angle
}

export interface DImage extends DPanel {
  /** @client */
  DoLoadMaterial(): void
  /** @client */
  FixVertexLitMaterial(): void
  /** @client */
  GetFailsafeMatName(): string
  /** @client */
  GetImage(): string
  /** @client */
  GetImageColor(): GameColor
  /** @client */
  GetKeepAspect(): boolean
  /** @client */
  GetMaterial(): IMaterial
  /** @client */
  GetMatName(): string
  /** @client */
  LoadMaterial(): void
  /** @client */
  PaintAt(posX: number, posY: number, width?: number, height?: number): void
  /** @client */
  SetFailsafeMatName(backupMat: string): void
  /** @client */
  SetImage(strImage: string, strBackup?: string): void
  /** @client */
  SetImageColor(col: GameColor): void
  /** @client */
  SetKeepAspect(keep: boolean): void
  /** @client */
  SetMaterial(mat: IMaterial): void
  /** @client */
  SetMatName(mat: string): void
  /** @client */
  SetOnViewMaterial(mat: string, backupMat: string): void
  /** @client */
  Unloaded(): boolean
}

export interface DProgress extends Panel {
  /** @client */
  GetFraction(): number
  /** @client */
  SetFraction(fraction: number): void
}

export interface PanelDefinition<P extends Panel = Panel> {
  PaintOver?(this: P, width: number, height: number): void
}

export interface DScrollPanel {
  /**
   * @client
   * @weldAccessor __weld_GetPadding
   */
  readonly GetPadding: Accessor<number>
  /**
   * @client
   * @customName GetPadding
   */
  __weld_GetPadding(): number
  /** @client */
  SetPadding(padding?: number): void
}
