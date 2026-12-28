import { Addon, Logger, Server, Swep, WeldWeapon } from "@weld/core"

// A weapon template. `Primary`/`Secondary` are the engine's weapon_base fields.
@Swep({ name: "weapon_weld_example_blaster", base: "weapon_base" })
export class Blaster extends WeldWeapon {
  PrintName = "Weld example blaster"
  Spawnable = true
  Primary = { ClipSize: 8, DefaultClip: 8, Automatic: false, Ammo: "Pistol" }
  Secondary = { ClipSize: -1, DefaultClip: -1, Automatic: false, Ammo: "none" }

  @Server()
  PrimaryAttack() {
    if (this.Clip1 <= 0) return
    this.SetClip1(this.Clip1 - 1)
    this.SetNextPrimaryFire(CurTime() + 0.25)
    this.SetNWInt("shots", this.GetNWInt("shots", 0) + 1)
    Logger.info("blaster fired, " + this.Clip1 + " rounds left")
  }
}

@Addon({ name: "swep example" })
export class SwepExample {
  onStart() {
    Logger.info("weapon_weld_example_blaster registered")
  }
}
