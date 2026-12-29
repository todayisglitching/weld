# Typed GMod hooks

> Start with the [hook guide](../website/hooks.md) for the searchable table. Native hooks are available without managed registration; the optional SDK supplies typed registration and teardown helpers.

The table follows the TypeScript signatures and realm tags in `HookMap`.
Each name links to the corresponding engine documentation. The original
bindings were adapted from the GMod Wiki on 2026-12-24. A dash indicates
no arguments or no active return value. Menu-only hooks run outside gameplay.

Hooks whose engine signature returns more than one value return a typed tuple built with
`multi` from `@weld/core`:

```ts
import {Hook, multi} from "@weld/core"

@Hook("CheckPassword")
checkPassword(steamID64: string, ipAddress: string, svPassword: string, clPassword: string, name: string) {
  if (!isAllowed(steamID64)) return multi(false, "#GameUI_ConnectionFailed")
}
```

Weld registers a wrapper that unpacks that tuple into separate Lua return values, so do
not return a table or array directly. Returning nothing (or `undefined`) keeps the handler
passive and leaves GMod's default behavior in place. `Hooks.add` uses the same handler
contract. Register multi-return hooks through `@Hook` or `Hooks.add`: a raw `hook.Add`
receives the handler directly and does not install the unpacking wrapper. A custom
multi-return hook added by declaration merging uses the `HookMultiReturn<[...]> | Passive`
return type.

To add custom hooks, augment `HookMap` with the same `@client` and `@server`
tags. To update the built-in reference after an SDK change, edit `scripts/core/hooks.ts.in` and run `pnpm sdk:generate`.

<!-- weld-hooks:start -->
| Hook | Realm | Arguments → return |
| --- | --- | --- |
| [AcceptInput](https://wiki.facepunch.com/gmod/GM:AcceptInput) | Server | ent: Entity, input: string, activator: Entity, caller: Entity, value: LuaValue → boolean |
| [AddDeathNotice](https://wiki.facepunch.com/gmod/GM:AddDeathNotice) | Client | attacker: string, attackerTeam: number, inflictor: string, victim: string, victimTeam: number, flags: number → boolean |
| [AdjustMouseSensitivity](https://wiki.facepunch.com/gmod/GM:AdjustMouseSensitivity) | Client | defaultSensitivity: number, localFOV: number, defaultFOV: number → number |
| [AllowPlayerPickup](https://wiki.facepunch.com/gmod/GM:AllowPlayerPickup) | Server | ply: Player, ent: Entity → boolean |
| [CalcMainActivity](https://wiki.facepunch.com/gmod/GM:CalcMainActivity) | Shared | ply: Player, vel: Vector → number, number |
| [CalcVehicleView](https://wiki.facepunch.com/gmod/GM:CalcVehicleView) | Client | veh: Vehicle, ply: Player, view: CamData → CamData |
| [CalcView](https://wiki.facepunch.com/gmod/GM:CalcView) | Client | ply: Player, origin: Vector, angles: Angle, fov: number, znear: number, zfar: number → CamData |
| [CalcViewModelView](https://wiki.facepunch.com/gmod/GM:CalcViewModelView) | Client | wep: Weapon, vm: Entity, oldPos: Vector, oldAng: Angle, pos: Vector, ang: Angle → Vector, Angle |
| [CanCreateUndo](https://wiki.facepunch.com/gmod/GM:CanCreateUndo) | Server | ply: Player, undo: LuaTable → boolean |
| [CanEditVariable](https://wiki.facepunch.com/gmod/GM:CanEditVariable) | Server | ent: Entity, ply: Player, key: string, value: string, editor: LuaTable → boolean |
| [CanExitVehicle](https://wiki.facepunch.com/gmod/GM:CanExitVehicle) | Server | veh: Vehicle, ply: Player → boolean |
| [CanPlayerEnterVehicle](https://wiki.facepunch.com/gmod/GM:CanPlayerEnterVehicle) | Server | player: Player, vehicle: Vehicle, role: number → boolean |
| [CanPlayerSuicide](https://wiki.facepunch.com/gmod/GM:CanPlayerSuicide) | Server | player: Player → boolean |
| [CanPlayerUnfreeze](https://wiki.facepunch.com/gmod/GM:CanPlayerUnfreeze) | Server | player: Player, entity: Entity, phys: PhysObj → boolean |
| [CanProperty](https://wiki.facepunch.com/gmod/GM:CanProperty) | Shared | ply: Player, property: string, ent: Entity → boolean |
| [CanUndo](https://wiki.facepunch.com/gmod/GM:CanUndo) | Server | ply: Player, undo: LuaTable → boolean |
| [CaptureVideo](https://wiki.facepunch.com/gmod/GM:CaptureVideo) | Menu | — → — |
| [ChatText](https://wiki.facepunch.com/gmod/GM:ChatText) | Client | index: number, name: string, text: string, type: string → boolean |
| [ChatTextChanged](https://wiki.facepunch.com/gmod/GM:ChatTextChanged) | Client | text: string → — |
| [CheckPassword](https://wiki.facepunch.com/gmod/GM:CheckPassword) | Server | steamID64: string, ipAddress: string, svPassword: string, clPassword: string, name: string → boolean, string |
| [ClientSignOnStateChanged](https://wiki.facepunch.com/gmod/GM:ClientSignOnStateChanged) | Shared | userID: number, oldState: number, newState: number → — |
| [CloseDermaMenus](https://wiki.facepunch.com/gmod/GM:CloseDermaMenus) | Client and Menu | — → — |
| [CreateClientsideRagdoll](https://wiki.facepunch.com/gmod/GM:CreateClientsideRagdoll) | Client | entity: Entity, ragdoll: Entity → — |
| [CreateEntityRagdoll](https://wiki.facepunch.com/gmod/GM:CreateEntityRagdoll) | Server | owner: Entity, ragdoll: Entity → — |
| [CreateMove](https://wiki.facepunch.com/gmod/GM:CreateMove) | Client | cmd: CUserCmd → boolean |
| [CreateTeams](https://wiki.facepunch.com/gmod/GM:CreateTeams) | Shared | — → — |
| [DoAnimationEvent](https://wiki.facepunch.com/gmod/GM:DoAnimationEvent) | Shared | ply: Player, event: number, data: number → number |
| [DoPlayerDeath](https://wiki.facepunch.com/gmod/GM:DoPlayerDeath) | Server | ply: Player, attacker: Entity, dmg: CTakeDamageInfo → — |
| [DrawDeathNotice](https://wiki.facepunch.com/gmod/GM:DrawDeathNotice) | Client | x: number, y: number → — |
| [DrawMonitors](https://wiki.facepunch.com/gmod/GM:DrawMonitors) | Client | — → — |
| [DrawOverlay](https://wiki.facepunch.com/gmod/GM:DrawOverlay) | Client and Menu | — → — |
| [DrawPhysgunBeam](https://wiki.facepunch.com/gmod/GM:DrawPhysgunBeam) | Client | ply: Player, physgun: Weapon, enabled: boolean, target: Entity, physBone: number, hitPos: Vector → boolean |
| [EndEntityDriving](https://wiki.facepunch.com/gmod/GM:EndEntityDriving) | Shared | ent: Entity, ply: Player → — |
| [EntityEmitSound](https://wiki.facepunch.com/gmod/GM:EntityEmitSound) | Shared | data: EmitSoundInfo → boolean |
| [EntityFireBullets](https://wiki.facepunch.com/gmod/GM:EntityFireBullets) | Shared | entity: Entity, data: Bullet → boolean |
| [EntityKeyValue](https://wiki.facepunch.com/gmod/GM:EntityKeyValue) | Shared | ent: Entity, key: string, value: string → string |
| [EntityNetworkedVarChanged](https://wiki.facepunch.com/gmod/GM:EntityNetworkedVarChanged) | Shared | ent: Entity, name: string, oldval: NetworkValue \| undefined, newval: NetworkValue \| undefined → — |
| [EntityRemoved](https://wiki.facepunch.com/gmod/GM:EntityRemoved) | Shared | ent: Entity, fullUpdate: boolean → — |
| [EntityTakeDamage](https://wiki.facepunch.com/gmod/GM:EntityTakeDamage) | Server | target: Entity, dmg: CTakeDamageInfo → boolean |
| [FindUseEntity](https://wiki.facepunch.com/gmod/GM:FindUseEntity) | Shared | ply: Player, defaultEnt: Entity → Entity |
| [FinishChat](https://wiki.facepunch.com/gmod/GM:FinishChat) | Client | — → — |
| [FinishMove](https://wiki.facepunch.com/gmod/GM:FinishMove) | Shared | ply: Player, mv: CMoveData → boolean |
| [ForceDermaSkin](https://wiki.facepunch.com/gmod/GM:ForceDermaSkin) | Client | — → string |
| [GUIMouseDoublePressed](https://wiki.facepunch.com/gmod/GM:GUIMouseDoublePressed) | Client | mouseCode: number, aimVector: Vector → — |
| [GUIMousePressed](https://wiki.facepunch.com/gmod/GM:GUIMousePressed) | Client | mouseCode: number, aimVector: Vector → — |
| [GUIMouseReleased](https://wiki.facepunch.com/gmod/GM:GUIMouseReleased) | Client | mouseCode: number, aimVector: Vector → — |
| [GameContentChanged](https://wiki.facepunch.com/gmod/GM:GameContentChanged) | Shared and Menu | — → — |
| [GetDeathNoticeEntityName](https://wiki.facepunch.com/gmod/GM:GetDeathNoticeEntityName) | Server | name: string \| Entity → string |
| [GetFallDamage](https://wiki.facepunch.com/gmod/GM:GetFallDamage) | Server | ply: Player, speed: number → number |
| [GetGameDescription](https://wiki.facepunch.com/gmod/GM:GetGameDescription) | Shared | — → string |
| [GetMotionBlurValues](https://wiki.facepunch.com/gmod/GM:GetMotionBlurValues) | Client | horizontal: number, vertical: number, forward: number, rotational: number → number, number, number, number |
| [GetPreferredCarryAngles](https://wiki.facepunch.com/gmod/GM:GetPreferredCarryAngles) | Server | ent: Entity, ply: Player → Angle |
| [GetTeamColor](https://wiki.facepunch.com/gmod/GM:GetTeamColor) | Client | ent: Entity → GameColor |
| [GetTeamNumColor](https://wiki.facepunch.com/gmod/GM:GetTeamNumColor) | Client | team: number → GameColor |
| [GrabEarAnimation](https://wiki.facepunch.com/gmod/GM:GrabEarAnimation) | Shared | ply: Player → — |
| [GravGunOnDropped](https://wiki.facepunch.com/gmod/GM:GravGunOnDropped) | Server | ply: Player, ent: Entity → — |
| [GravGunOnPickedUp](https://wiki.facepunch.com/gmod/GM:GravGunOnPickedUp) | Server | ply: Player, ent: Entity → — |
| [GravGunPickupAllowed](https://wiki.facepunch.com/gmod/GM:GravGunPickupAllowed) | Server | ply: Player, ent: Entity → boolean |
| [GravGunPunt](https://wiki.facepunch.com/gmod/GM:GravGunPunt) | Shared | ply: Player, ent: Entity → boolean |
| [HUDAmmoPickedUp](https://wiki.facepunch.com/gmod/GM:HUDAmmoPickedUp) | Client | itemName: string, amount: number → — |
| [HUDDrawPickupHistory](https://wiki.facepunch.com/gmod/GM:HUDDrawPickupHistory) | Client | — → — |
| [HUDDrawScoreBoard](https://wiki.facepunch.com/gmod/GM:HUDDrawScoreBoard) | Client | — → — |
| [HUDDrawTargetID](https://wiki.facepunch.com/gmod/GM:HUDDrawTargetID) | Client | — → boolean |
| [HUDItemPickedUp](https://wiki.facepunch.com/gmod/GM:HUDItemPickedUp) | Client | itemName: string → — |
| [HUDPaint](https://wiki.facepunch.com/gmod/GM:HUDPaint) | Client | — → — |
| [HUDPaintBackground](https://wiki.facepunch.com/gmod/GM:HUDPaintBackground) | Client | — → — |
| [HUDShouldDraw](https://wiki.facepunch.com/gmod/GM:HUDShouldDraw) | Client | name: string → boolean |
| [HUDWeaponPickedUp](https://wiki.facepunch.com/gmod/GM:HUDWeaponPickedUp) | Client | weapon: Weapon → — |
| [HandlePlayerArmorReduction](https://wiki.facepunch.com/gmod/GM:HandlePlayerArmorReduction) | Server | ply: Player, dmginfo: CTakeDamageInfo → — |
| [HandlePlayerDriving](https://wiki.facepunch.com/gmod/GM:HandlePlayerDriving) | Shared | ply: Player → boolean |
| [HandlePlayerDucking](https://wiki.facepunch.com/gmod/GM:HandlePlayerDucking) | Shared | ply: Player, velocity: Vector → boolean |
| [HandlePlayerJumping](https://wiki.facepunch.com/gmod/GM:HandlePlayerJumping) | Shared | ply: Player, velocity: Vector → boolean |
| [HandlePlayerLanding](https://wiki.facepunch.com/gmod/GM:HandlePlayerLanding) | Shared | ply: Player, velocity: Vector, onGround: boolean → boolean |
| [HandlePlayerNoClipping](https://wiki.facepunch.com/gmod/GM:HandlePlayerNoClipping) | Shared | ply: Player, velocity: Vector → boolean |
| [HandlePlayerSwimming](https://wiki.facepunch.com/gmod/GM:HandlePlayerSwimming) | Shared | ply: Player, velocity: Vector → boolean |
| [HandlePlayerVaulting](https://wiki.facepunch.com/gmod/GM:HandlePlayerVaulting) | Shared | ply: Player, velocity: Vector → boolean |
| [HideTeam](https://wiki.facepunch.com/gmod/GM:HideTeam) | Client | — → — |
| [InitPostEntity](https://wiki.facepunch.com/gmod/GM:InitPostEntity) | Shared | — → — |
| [Initialize](https://wiki.facepunch.com/gmod/GM:Initialize) | Shared | — → — |
| [InputMouseApply](https://wiki.facepunch.com/gmod/GM:InputMouseApply) | Client | cmd: CUserCmd, x: number, y: number, ang: Angle → boolean |
| [IsSpawnpointSuitable](https://wiki.facepunch.com/gmod/GM:IsSpawnpointSuitable) | Server | ply: Player, spawnpoint: Entity, makeSuitable: boolean → boolean |
| [KeyPress](https://wiki.facepunch.com/gmod/GM:KeyPress) | Shared | ply: Player, key: number → — |
| [KeyRelease](https://wiki.facepunch.com/gmod/GM:KeyRelease) | Shared | ply: Player, key: number → — |
| [LoadGModSave](https://wiki.facepunch.com/gmod/GM:LoadGModSave) | Server | data: string, map: string, timestamp: number → — |
| [LoadGModSaveFailed](https://wiki.facepunch.com/gmod/GM:LoadGModSaveFailed) | Menu | reason: string, workshopid: string → — |
| [MenuStart](https://wiki.facepunch.com/gmod/GM:MenuStart) | Menu | — → — |
| [MouthMoveAnimation](https://wiki.facepunch.com/gmod/GM:MouthMoveAnimation) | Shared | ply: Player → — |
| [Move](https://wiki.facepunch.com/gmod/GM:Move) | Shared | ply: Player, mv: CMoveData → boolean |
| [NeedsDepthPass](https://wiki.facepunch.com/gmod/GM:NeedsDepthPass) | Client | — → boolean |
| [NetworkEntityCreated](https://wiki.facepunch.com/gmod/GM:NetworkEntityCreated) | Client | ent: Entity → — |
| [NetworkIDValidated](https://wiki.facepunch.com/gmod/GM:NetworkIDValidated) | Server | name: string, steamID: string, ownerID: string → — |
| [NotifyShouldTransmit](https://wiki.facepunch.com/gmod/GM:NotifyShouldTransmit) | Client | entity: Entity, shouldtransmit: boolean → — |
| [OnAchievementAchieved](https://wiki.facepunch.com/gmod/GM:OnAchievementAchieved) | Client | ply: Player, achievement: number → — |
| [OnChatTab](https://wiki.facepunch.com/gmod/GM:OnChatTab) | Client | text: string → string |
| [OnCleanup](https://wiki.facepunch.com/gmod/GM:OnCleanup) | Client | name: string → boolean |
| [OnClientLuaError](https://wiki.facepunch.com/gmod/GM:OnClientLuaError) | Server | error: string, ply: Player, stack: LuaTable, name: string → — |
| [OnCloseCaptionEmit](https://wiki.facepunch.com/gmod/GM:OnCloseCaptionEmit) | Client | soundScript: string, duration: number, fromPlayer: boolean, fullText: string → boolean |
| [OnContextMenuClose](https://wiki.facepunch.com/gmod/GM:OnContextMenuClose) | Client | — → — |
| [OnContextMenuOpen](https://wiki.facepunch.com/gmod/GM:OnContextMenuOpen) | Client | — → — |
| [OnCrazyPhysics](https://wiki.facepunch.com/gmod/GM:OnCrazyPhysics) | Shared | ent: Entity, physobj: PhysObj → — |
| [OnDamagedByExplosion](https://wiki.facepunch.com/gmod/GM:OnDamagedByExplosion) | Server | ply: Player, dmginfo: CTakeDamageInfo → — |
| [OnEntityCreated](https://wiki.facepunch.com/gmod/GM:OnEntityCreated) | Shared | entity: Entity → — |
| [OnEntityWaterLevelChanged](https://wiki.facepunch.com/gmod/GM:OnEntityWaterLevelChanged) | Server | entity: Entity, old: number, new_: number → — |
| [OnGamemodeLoaded](https://wiki.facepunch.com/gmod/GM:OnGamemodeLoaded) | Shared | — → — |
| [OnLuaError](https://wiki.facepunch.com/gmod/GM:OnLuaError) | Shared and Menu | error: string, realm: string, stack: LuaTable, name: string, id: string → — |
| [OnNPCDropItem](https://wiki.facepunch.com/gmod/GM:OnNPCDropItem) | Server | npc: NPC, item: Entity → — |
| [OnNPCKilled](https://wiki.facepunch.com/gmod/GM:OnNPCKilled) | Server | npc: NPC, attacker: Entity, inflictor: Entity → — |
| [OnNotifyAddonConflict](https://wiki.facepunch.com/gmod/GM:OnNotifyAddonConflict) | Menu | addon1: string, addon2: string, fileName: string → — |
| [OnPauseMenuBlockedTooManyTimes](https://wiki.facepunch.com/gmod/GM:OnPauseMenuBlockedTooManyTimes) | Menu | — → — |
| [OnPauseMenuShow](https://wiki.facepunch.com/gmod/GM:OnPauseMenuShow) | Client | — → boolean |
| [OnPermissionsChanged](https://wiki.facepunch.com/gmod/GM:OnPermissionsChanged) | Menu | — → — |
| [OnPhysgunFreeze](https://wiki.facepunch.com/gmod/GM:OnPhysgunFreeze) | Server | weapon: Entity, physobj: PhysObj, ent: Entity, ply: Player → boolean |
| [OnPhysgunPickup](https://wiki.facepunch.com/gmod/GM:OnPhysgunPickup) | Server | ply: Player, ent: Entity → — |
| [OnPhysgunReload](https://wiki.facepunch.com/gmod/GM:OnPhysgunReload) | Server | physgun: Weapon, ply: Player → boolean |
| [OnPlayerChangedTeam](https://wiki.facepunch.com/gmod/GM:OnPlayerChangedTeam) | Server | ply: Player, oldTeam: number, newTeam: number → — |
| [OnPlayerChat](https://wiki.facepunch.com/gmod/GM:OnPlayerChat) | Client | ply: Player, text: string, teamChat: boolean, isDead: boolean → boolean |
| [OnPlayerHitGround](https://wiki.facepunch.com/gmod/GM:OnPlayerHitGround) | Shared | player: Entity, inWater: boolean, onFloater: boolean, speed: number → boolean |
| [OnPlayerJump](https://wiki.facepunch.com/gmod/GM:OnPlayerJump) | Shared | player: Entity, speed: number → — |
| [OnPlayerPhysicsDrop](https://wiki.facepunch.com/gmod/GM:OnPlayerPhysicsDrop) | Server | ply: Player, ent: Entity, thrown: boolean → — |
| [OnPlayerPhysicsPickup](https://wiki.facepunch.com/gmod/GM:OnPlayerPhysicsPickup) | Server | ply: Player, ent: Entity → — |
| [OnReloaded](https://wiki.facepunch.com/gmod/GM:OnReloaded) | Shared | — → — |
| [OnScreenSizeChanged](https://wiki.facepunch.com/gmod/GM:OnScreenSizeChanged) | Client | oldWidth: number, oldHeight: number, newWidth: number, newHeight: number → — |
| [OnSpawnMenuClose](https://wiki.facepunch.com/gmod/GM:OnSpawnMenuClose) | Client | — → — |
| [OnSpawnMenuOpen](https://wiki.facepunch.com/gmod/GM:OnSpawnMenuOpen) | Client | — → — |
| [OnTextEntryGetFocus](https://wiki.facepunch.com/gmod/GM:OnTextEntryGetFocus) | Client | panel: Panel → — |
| [OnTextEntryLoseFocus](https://wiki.facepunch.com/gmod/GM:OnTextEntryLoseFocus) | Client | panel: Panel → — |
| [OnUndo](https://wiki.facepunch.com/gmod/GM:OnUndo) | Client | name: string, customText: string → boolean |
| [OnViewModelChanged](https://wiki.facepunch.com/gmod/GM:OnViewModelChanged) | Shared | viewmodel: Entity, oldModel: string, newModel: string → — |
| [PhysgunDrop](https://wiki.facepunch.com/gmod/GM:PhysgunDrop) | Shared | player: Player, entity: Entity → — |
| [PhysgunPickup](https://wiki.facepunch.com/gmod/GM:PhysgunPickup) | Shared | player: Player, entity: Entity → boolean |
| [PlayerAmmoChanged](https://wiki.facepunch.com/gmod/GM:PlayerAmmoChanged) | Shared | ply: Player, ammoID: number, oldCount: number, newCount: number → — |
| [PlayerAuthed](https://wiki.facepunch.com/gmod/GM:PlayerAuthed) | Server | ply: Player, steamid: string, uniqueid: string → — |
| [PlayerBindPress](https://wiki.facepunch.com/gmod/GM:PlayerBindPress) | Client | ply: Player, bind: string, pressed: boolean, code: number → boolean |
| [PlayerButtonDown](https://wiki.facepunch.com/gmod/GM:PlayerButtonDown) | Shared | ply: Player, button: number → — |
| [PlayerButtonUp](https://wiki.facepunch.com/gmod/GM:PlayerButtonUp) | Shared | ply: Player, button: number → — |
| [PlayerCanHearPlayersVoice](https://wiki.facepunch.com/gmod/GM:PlayerCanHearPlayersVoice) | Server | listener: Player, talker: Player → boolean, boolean |
| [PlayerCanJoinTeam](https://wiki.facepunch.com/gmod/GM:PlayerCanJoinTeam) | Server | ply: Player, team: number → boolean |
| [PlayerCanPickupItem](https://wiki.facepunch.com/gmod/GM:PlayerCanPickupItem) | Server | ply: Player, item: Entity → boolean |
| [PlayerCanPickupWeapon](https://wiki.facepunch.com/gmod/GM:PlayerCanPickupWeapon) | Server | ply: Player, weapon: Weapon → boolean |
| [PlayerCanSeePlayersChat](https://wiki.facepunch.com/gmod/GM:PlayerCanSeePlayersChat) | Server | text: string, teamOnly: boolean, listener: Player, speaker: Player → boolean |
| [PlayerChangedTeam](https://wiki.facepunch.com/gmod/GM:PlayerChangedTeam) | Server | ply: Player, oldTeam: number, newTeam: number → — |
| [PlayerCheckLimit](https://wiki.facepunch.com/gmod/GM:PlayerCheckLimit) | Shared | ply: Player, limitName: string, current: number, defaultMax: number → boolean |
| [PlayerClassChanged](https://wiki.facepunch.com/gmod/GM:PlayerClassChanged) | Client | ply: Player, newID: number → — |
| [PlayerConnect](https://wiki.facepunch.com/gmod/GM:PlayerConnect) | Shared | name: string, ip: string → — |
| [PlayerDeath](https://wiki.facepunch.com/gmod/GM:PlayerDeath) | Server | victim: Player, inflictor: Entity, attacker: Entity → — |
| [PlayerDeathSound](https://wiki.facepunch.com/gmod/GM:PlayerDeathSound) | Server | ply: Player → boolean |
| [PlayerDeathThink](https://wiki.facepunch.com/gmod/GM:PlayerDeathThink) | Server | ply: Player → boolean |
| [PlayerDisconnected](https://wiki.facepunch.com/gmod/GM:PlayerDisconnected) | Server | ply: Player → — |
| [PlayerDriveAnimate](https://wiki.facepunch.com/gmod/GM:PlayerDriveAnimate) | Shared | ply: Player → — |
| [PlayerDroppedWeapon](https://wiki.facepunch.com/gmod/GM:PlayerDroppedWeapon) | Server | owner: Player \| NPC, wep: Weapon → — |
| [PlayerEndVoice](https://wiki.facepunch.com/gmod/GM:PlayerEndVoice) | Client | ply: Player, plyIndex: number → — |
| [PlayerEnteredVehicle](https://wiki.facepunch.com/gmod/GM:PlayerEnteredVehicle) | Server | ply: Player, veh: Vehicle, role: number → — |
| [PlayerFireAnimationEvent](https://wiki.facepunch.com/gmod/GM:PlayerFireAnimationEvent) | Client | ply: Player, pos: Vector, ang: Angle, event: number, name: string → boolean |
| [PlayerFootstep](https://wiki.facepunch.com/gmod/GM:PlayerFootstep) | Shared | ply: Player, pos: Vector, foot: number, sound: string, volume: number, filter: CRecipientFilter → boolean |
| [PlayerFrozeObject](https://wiki.facepunch.com/gmod/GM:PlayerFrozeObject) | Server | ply: Player, ent: Entity, physobj: PhysObj → — |
| [PlayerHandleAnimEvent](https://wiki.facepunch.com/gmod/GM:PlayerHandleAnimEvent) | Server | ply: Player, event: number, eventTime: number, cycle: number, type: number, options: string → — |
| [PlayerHurt](https://wiki.facepunch.com/gmod/GM:PlayerHurt) | Server | victim: Player, attacker: Entity, healthRemaining: number, damageTaken: number → — |
| [PlayerInitialSpawn](https://wiki.facepunch.com/gmod/GM:PlayerInitialSpawn) | Server | player: Player, transition: boolean → — |
| [PlayerJoinTeam](https://wiki.facepunch.com/gmod/GM:PlayerJoinTeam) | Server | ply: Player, team: number → — |
| [PlayerLeaveVehicle](https://wiki.facepunch.com/gmod/GM:PlayerLeaveVehicle) | Server | ply: Player, veh: Vehicle → — |
| [PlayerLoadout](https://wiki.facepunch.com/gmod/GM:PlayerLoadout) | Server | ply: Player → boolean |
| [PlayerNoClip](https://wiki.facepunch.com/gmod/GM:PlayerNoClip) | Shared | ply: Player, desiredState: boolean → boolean |
| [PlayerPostThink](https://wiki.facepunch.com/gmod/GM:PlayerPostThink) | Shared | ply: Player → — |
| [PlayerRequestTeam](https://wiki.facepunch.com/gmod/GM:PlayerRequestTeam) | Server | ply: Player, team: number → — |
| [PlayerSay](https://wiki.facepunch.com/gmod/GM:PlayerSay) | Server | sender: Player, text: string, teamChat: boolean → string |
| [PlayerSelectSpawn](https://wiki.facepunch.com/gmod/GM:PlayerSelectSpawn) | Server | ply: Player, transition: boolean → Entity |
| [PlayerSelectTeamSpawn](https://wiki.facepunch.com/gmod/GM:PlayerSelectTeamSpawn) | Server | team: number, ply: Player → Entity |
| [PlayerSetHandsModel](https://wiki.facepunch.com/gmod/GM:PlayerSetHandsModel) | Server | ply: Player, ent: Entity → — |
| [PlayerSetModel](https://wiki.facepunch.com/gmod/GM:PlayerSetModel) | Server | ply: Player → — |
| [PlayerShouldTakeDamage](https://wiki.facepunch.com/gmod/GM:PlayerShouldTakeDamage) | Server | ply: Player, attacker: Entity → boolean |
| [PlayerShouldTaunt](https://wiki.facepunch.com/gmod/GM:PlayerShouldTaunt) | Server | ply: Player, act: number → boolean |
| [PlayerSilentDeath](https://wiki.facepunch.com/gmod/GM:PlayerSilentDeath) | Server | ply: Player → — |
| [PlayerSpawn](https://wiki.facepunch.com/gmod/GM:PlayerSpawn) | Server | player: Player, transition: boolean → — |
| [PlayerSpawnAsSpectator](https://wiki.facepunch.com/gmod/GM:PlayerSpawnAsSpectator) | Server | ply: Player → — |
| [PlayerSpray](https://wiki.facepunch.com/gmod/GM:PlayerSpray) | Server | sprayer: Player → boolean |
| [PlayerStartTaunt](https://wiki.facepunch.com/gmod/GM:PlayerStartTaunt) | Server | ply: Player, act: number, length: number → — |
| [PlayerStartVoice](https://wiki.facepunch.com/gmod/GM:PlayerStartVoice) | Client | ply: Player, plyIndex: number → — |
| [PlayerStepSoundTime](https://wiki.facepunch.com/gmod/GM:PlayerStepSoundTime) | Shared | ply: Player, type: number, walking: boolean → number |
| [PlayerSwitchFlashlight](https://wiki.facepunch.com/gmod/GM:PlayerSwitchFlashlight) | Server | ply: Player, enabled: boolean → boolean |
| [PlayerSwitchWeapon](https://wiki.facepunch.com/gmod/GM:PlayerSwitchWeapon) | Shared | player: Player, oldWeapon: Weapon, newWeapon: Weapon → boolean |
| [PlayerTick](https://wiki.facepunch.com/gmod/GM:PlayerTick) | Shared | player: Player, mv: CMoveData → — |
| [PlayerTraceAttack](https://wiki.facepunch.com/gmod/GM:PlayerTraceAttack) | Shared | ply: Player, dmginfo: CTakeDamageInfo, dir: Vector, trace: TraceResult → boolean |
| [PlayerUnfrozeObject](https://wiki.facepunch.com/gmod/GM:PlayerUnfrozeObject) | Server | ply: Player, ent: Entity, physobj: PhysObj → — |
| [PlayerUse](https://wiki.facepunch.com/gmod/GM:PlayerUse) | Server | ply: Player, ent: Entity → boolean |
| [PopulateMenuBar](https://wiki.facepunch.com/gmod/GM:PopulateMenuBar) | Client | menubar: Panel → — |
| [PostCleanupMap](https://wiki.facepunch.com/gmod/GM:PostCleanupMap) | Shared | — → — |
| [PostDraw2DSkyBox](https://wiki.facepunch.com/gmod/GM:PostDraw2DSkyBox) | Client | — → — |
| [PostDrawEffects](https://wiki.facepunch.com/gmod/GM:PostDrawEffects) | Client | — → — |
| [PostDrawHUD](https://wiki.facepunch.com/gmod/GM:PostDrawHUD) | Client | — → — |
| [PostDrawOpaqueRenderables](https://wiki.facepunch.com/gmod/GM:PostDrawOpaqueRenderables) | Client | bDrawingDepth: boolean, bDrawingSkybox: boolean, isDraw3DSkybox: boolean → — |
| [PostDrawPlayerHands](https://wiki.facepunch.com/gmod/GM:PostDrawPlayerHands) | Client | hands: Entity, vm: Entity, ply: Player, weapon: Weapon, flags: number → — |
| [PostDrawSkyBox](https://wiki.facepunch.com/gmod/GM:PostDrawSkyBox) | Client | — → — |
| [PostDrawTranslucentRenderables](https://wiki.facepunch.com/gmod/GM:PostDrawTranslucentRenderables) | Client | bDrawingDepth: boolean, bDrawingSkybox: boolean, isDraw3DSkybox: boolean → — |
| [PostDrawViewModel](https://wiki.facepunch.com/gmod/GM:PostDrawViewModel) | Client | viewmodel: Entity, player: Player, weapon: Weapon, flags: number → — |
| [PostEntityFireBullets](https://wiki.facepunch.com/gmod/GM:PostEntityFireBullets) | Shared | entity: Entity, data: FiredBullet → boolean |
| [PostEntityTakeDamage](https://wiki.facepunch.com/gmod/GM:PostEntityTakeDamage) | Server | ent: Entity, dmginfo: CTakeDamageInfo, wasDamageTaken: boolean → — |
| [PostGamemodeLoaded](https://wiki.facepunch.com/gmod/GM:PostGamemodeLoaded) | Shared | — → — |
| [PostPlayerDeath](https://wiki.facepunch.com/gmod/GM:PostPlayerDeath) | Server | ply: Player → — |
| [PostPlayerDraw](https://wiki.facepunch.com/gmod/GM:PostPlayerDraw) | Client | ply: Player, flags: number → — |
| [PostProcessPermitted](https://wiki.facepunch.com/gmod/GM:PostProcessPermitted) | Client | effect_name: string → boolean |
| [PostRender](https://wiki.facepunch.com/gmod/GM:PostRender) | Client | — → — |
| [PostRenderVGUI](https://wiki.facepunch.com/gmod/GM:PostRenderVGUI) | Client | — → — |
| [PostUndo](https://wiki.facepunch.com/gmod/GM:PostUndo) | Server | undo: LuaTable, count: number → — |
| [PreCleanupMap](https://wiki.facepunch.com/gmod/GM:PreCleanupMap) | Shared | — → — |
| [PreDrawEffects](https://wiki.facepunch.com/gmod/GM:PreDrawEffects) | Client | — → — |
| [PreDrawHUD](https://wiki.facepunch.com/gmod/GM:PreDrawHUD) | Client | — → — |
| [PreDrawHalos](https://wiki.facepunch.com/gmod/GM:PreDrawHalos) | Client | — → — |
| [PreDrawOpaqueRenderables](https://wiki.facepunch.com/gmod/GM:PreDrawOpaqueRenderables) | Client | isDrawingDepth: boolean, isDrawSkybox: boolean, isDraw3DSkybox: boolean → boolean |
| [PreDrawPlayerHands](https://wiki.facepunch.com/gmod/GM:PreDrawPlayerHands) | Client | hands: Entity, vm: Entity, ply: Player, weapon: Weapon, flags: number → boolean |
| [PreDrawSkyBox](https://wiki.facepunch.com/gmod/GM:PreDrawSkyBox) | Client | — → boolean |
| [PreDrawTranslucentRenderables](https://wiki.facepunch.com/gmod/GM:PreDrawTranslucentRenderables) | Client | isDrawingDepth: boolean, isDrawSkybox: boolean, isDraw3DSkybox: boolean → boolean |
| [PreDrawViewModel](https://wiki.facepunch.com/gmod/GM:PreDrawViewModel) | Client | vm: Entity, ply: Player, weapon: Weapon, flags: number → boolean |
| [PreDrawViewModels](https://wiki.facepunch.com/gmod/GM:PreDrawViewModels) | Client | — → — |
| [PreGamemodeLoaded](https://wiki.facepunch.com/gmod/GM:PreGamemodeLoaded) | Shared | — → — |
| [PrePlayerDraw](https://wiki.facepunch.com/gmod/GM:PrePlayerDraw) | Client | player: Player, flags: number → boolean |
| [PreRegisterSENT](https://wiki.facepunch.com/gmod/GM:PreRegisterSENT) | Shared | ent: LuaTable, class_: string → boolean |
| [PreRegisterSWEP](https://wiki.facepunch.com/gmod/GM:PreRegisterSWEP) | Shared | swep: LuaTable, class_: string → boolean |
| [PreRender](https://wiki.facepunch.com/gmod/GM:PreRender) | Client | — → boolean |
| [PreUndo](https://wiki.facepunch.com/gmod/GM:PreUndo) | Server | undo: LuaTable → boolean |
| [PreventScreenClicks](https://wiki.facepunch.com/gmod/GM:PreventScreenClicks) | Client | — → boolean |
| [PropBreak](https://wiki.facepunch.com/gmod/GM:PropBreak) | Shared | attacker: Player, prop: Entity → — |
| [RenderScene](https://wiki.facepunch.com/gmod/GM:RenderScene) | Client | origin: Vector, angles: Angle, fov: number → boolean |
| [RenderScreenspaceEffects](https://wiki.facepunch.com/gmod/GM:RenderScreenspaceEffects) | Client | — → — |
| [Restored](https://wiki.facepunch.com/gmod/GM:Restored) | Shared | — → — |
| [Saved](https://wiki.facepunch.com/gmod/GM:Saved) | Shared | — → — |
| [ScaleNPCDamage](https://wiki.facepunch.com/gmod/GM:ScaleNPCDamage) | Server | npc: NPC, hitgroup: number, dmginfo: CTakeDamageInfo → — |
| [ScalePlayerDamage](https://wiki.facepunch.com/gmod/GM:ScalePlayerDamage) | Shared | ply: Player, hitgroup: number, dmginfo: CTakeDamageInfo → boolean |
| [ScoreboardHide](https://wiki.facepunch.com/gmod/GM:ScoreboardHide) | Client | — → — |
| [ScoreboardShow](https://wiki.facepunch.com/gmod/GM:ScoreboardShow) | Client | — → boolean |
| [SendDeathNotice](https://wiki.facepunch.com/gmod/GM:SendDeathNotice) | Server | attacker: Entity \| string \| undefined, inflictor: string, victim: Entity \| string, flags: number → — |
| [SetPlayerSpeed](https://wiki.facepunch.com/gmod/GM:SetPlayerSpeed) | Shared | ply: Player, walkSpeed: number, runSpeed: number → — |
| [SetupMove](https://wiki.facepunch.com/gmod/GM:SetupMove) | Shared | ply: Player, mv: CMoveData, cmd: CUserCmd → — |
| [SetupPlayerVisibility](https://wiki.facepunch.com/gmod/GM:SetupPlayerVisibility) | Server | ply: Player, viewEntity: Entity → — |
| [SetupSkyboxFog](https://wiki.facepunch.com/gmod/GM:SetupSkyboxFog) | Client | scale: number → boolean |
| [SetupWorldFog](https://wiki.facepunch.com/gmod/GM:SetupWorldFog) | Client | — → boolean |
| [ShouldCollide](https://wiki.facepunch.com/gmod/GM:ShouldCollide) | Shared | ent1: Entity, ent2: Entity → boolean |
| [ShouldDrawLocalPlayer](https://wiki.facepunch.com/gmod/GM:ShouldDrawLocalPlayer) | Client | ply: Player → boolean |
| [ShowHelp](https://wiki.facepunch.com/gmod/GM:ShowHelp) | Server | ply: Player → — |
| [ShowSpare1](https://wiki.facepunch.com/gmod/GM:ShowSpare1) | Server | ply: Player → — |
| [ShowSpare2](https://wiki.facepunch.com/gmod/GM:ShowSpare2) | Server | ply: Player → — |
| [ShowTeam](https://wiki.facepunch.com/gmod/GM:ShowTeam) | Server | ply: Player → — |
| [ShutDown](https://wiki.facepunch.com/gmod/GM:ShutDown) | Shared | — → — |
| [SpawnMenuCreated](https://wiki.facepunch.com/gmod/GM:SpawnMenuCreated) | Client | — → — |
| [SpawniconGenerated](https://wiki.facepunch.com/gmod/GM:SpawniconGenerated) | Client | lastmodel: string, imagename: string, modelsleft: number → — |
| [StartChat](https://wiki.facepunch.com/gmod/GM:StartChat) | Client | isTeamChat: boolean → boolean |
| [StartCommand](https://wiki.facepunch.com/gmod/GM:StartCommand) | Shared | ply: Player, ucmd: CUserCmd → — |
| [StartEntityDriving](https://wiki.facepunch.com/gmod/GM:StartEntityDriving) | Shared | ent: Entity, ply: Player → — |
| [StartGame](https://wiki.facepunch.com/gmod/GM:StartGame) | Menu | — → — |
| [Think](https://wiki.facepunch.com/gmod/GM:Think) | Shared and Menu | — → — |
| [Tick](https://wiki.facepunch.com/gmod/GM:Tick) | Shared | — → — |
| [TranslateActivity](https://wiki.facepunch.com/gmod/GM:TranslateActivity) | Shared | ply: Player, act: number → number |
| [UpdateAnimation](https://wiki.facepunch.com/gmod/GM:UpdateAnimation) | Shared | ply: Player, velocity: Vector, maxSeqGroundSpeed: number → — |
| [VGUIMousePressAllowed](https://wiki.facepunch.com/gmod/GM:VGUIMousePressAllowed) | Client | button: number → boolean |
| [VGUIMousePressed](https://wiki.facepunch.com/gmod/GM:VGUIMousePressed) | Client and Menu | pnl: Panel, mouseCode: number → — |
| [VariableEdited](https://wiki.facepunch.com/gmod/GM:VariableEdited) | Server | ent: Entity, ply: Player, key: string, val: string, editor: LuaTable → — |
| [VehicleMove](https://wiki.facepunch.com/gmod/GM:VehicleMove) | Shared | ply: Player, veh: Vehicle, mv: CMoveData → — |
| [WeaponEquip](https://wiki.facepunch.com/gmod/GM:WeaponEquip) | Server | weapon: Weapon, owner: Player → — |
| [WorkshopDownloadFile](https://wiki.facepunch.com/gmod/GM:WorkshopDownloadFile) | Menu | id: number, imageID: number, title: string, size: number → — |
| [WorkshopDownloadProgress](https://wiki.facepunch.com/gmod/GM:WorkshopDownloadProgress) | Menu | id: number, imageID: number, title: string, downloaded: number, expected: number → — |
| [WorkshopDownloadTotals](https://wiki.facepunch.com/gmod/GM:WorkshopDownloadTotals) | Menu | remain: number, total: number → — |
| [WorkshopDownloadedFile](https://wiki.facepunch.com/gmod/GM:WorkshopDownloadedFile) | Menu | id: number, title: string → — |
| [WorkshopEnd](https://wiki.facepunch.com/gmod/GM:WorkshopEnd) | Menu | — → — |
| [WorkshopExtractProgress](https://wiki.facepunch.com/gmod/GM:WorkshopExtractProgress) | Menu | id: number, ImageID: number, title: string, percent: number → — |
| [WorkshopStart](https://wiki.facepunch.com/gmod/GM:WorkshopStart) | Menu | — → — |
| [WorkshopSubscriptionsChanged](https://wiki.facepunch.com/gmod/GM:WorkshopSubscriptionsChanged) | Menu | — → — |
| [WorkshopSubscriptionsMessage](https://wiki.facepunch.com/gmod/GM:WorkshopSubscriptionsMessage) | Menu | message: string → — |
| [WorkshopSubscriptionsProgress](https://wiki.facepunch.com/gmod/GM:WorkshopSubscriptionsProgress) | Menu | num: number, max: number → — |
<!-- weld-hooks:end -->
