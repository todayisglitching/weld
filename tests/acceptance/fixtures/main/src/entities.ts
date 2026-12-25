import { Logger, Sent, Swep, Server, Client, WeldEntity, WeldWeapon } from "@weld/core"

// Scripted entity and weapon used by the acceptance stand. Names are fixed and
// unique to the stand; the stand removes the addon (and restarts) afterwards.
@Sent({ name: "weld_acc_crate", type: "anim" })
export class AccCrate extends WeldEntity {
  Durability = 100
  PrintName = "Weld acceptance crate"
  Spawnable = false

  Initialize() {
    this.SetModel("models/props_junk/wood_crate001a.mdl")
    this.SetNWInt("uses", 0)
  }

  @Server()
  Use() {
    this.SetNWInt("uses", this.GetNWInt("uses", 0) + 1)
    Logger.info("ACC_ENT_USE __ACC_RUN__ " + this.GetNWInt("uses", 0))
  }

  @Client()
  Draw() {}
}

@Swep({ name: "weapon_weld_acc_gun" })
export class AccGun extends WeldWeapon {
  PrintName = "Weld acceptance gun"
  Spawnable = false
  Primary = { ClipSize: 6, DefaultClip: 6, Automatic: false, Ammo: "none" }
  Secondary = { ClipSize: -1, DefaultClip: -1, Automatic: false, Ammo: "none" }

  @Server()
  PrimaryAttack() {
    this.SetNWInt("shots", this.GetNWInt("shots", 0) + 1)
    Logger.info("ACC_SWEP_FIRE __ACC_RUN__ " + this.GetNWInt("shots", 0))
  }
}
