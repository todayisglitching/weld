import { Addon, Client, Hook, type GameColor } from "@forge/core"
import { Draw, Screen } from "@forge/drawing"

// Disable individual replacements for custom gamemodes.
const hide = { health: true, armor: true, ammo: true }

@Client()
@Addon({ name: "Modern HUD" })
export class ModernHud {
  private background = Color(14, 20, 32, 235)
  private track = Color(48, 59, 76)
  private white = Color(240, 246, 254)
  private muted = Color(158, 177, 201)
  private mint = Color(79, 229, 179)
  private blue = Color(102, 171, 255)
  private alert = Color(255, 105, 88)
  private hp = -1
  private armor = 0
  private unit = 1
  private title = ""
  private label = ""
  private bottom = 0
  private right = 0

  onStart() { this.layout() }

  @Hook("OnScreenSizeChanged")
  layout() {
    // Limit the number of registered fonts across video mode changes.
    this.unit = Math.max(0.65, Screen.scale(1))
    const size = Math.max(12, Math.min(42, Math.floor(this.unit * 16)))
    this.title = Draw.font("value" + size, "Roboto", size * 2, 800)
    this.label = Draw.font("label" + size, "Roboto", size, 600)
    const corner = Screen.anchor(1, 1, -32 * this.unit, -32 * this.unit)
    this.bottom = corner.y
    this.right = corner.x
  }

  @Hook("HUDShouldDraw")
  visible(name: string) {
    if ((hide.health && name === "CHudHealth") || (hide.armor && name === "CHudBattery")
      || (hide.ammo && name === "CHudAmmo")) {
      const me = LocalPlayer()
      if (IsValid(me) && me.Alive()) return false
    }
    return undefined
  }

  private bar(x: number, y: number, value: number, max: number, color: GameColor) {
    const w = 132 * this.unit
    const h = 5 * this.unit
    Draw.rect(x, y, w, h, this.track)
    Draw.rect(x, y, w * Math.min(1, Math.max(0, value / Math.max(1, max))), h, color)
  }

  @Hook("HUDPaint")
  paint() {
    const me = LocalPlayer()
    if (!IsValid(me) || !me.Alive()) {
      this.hp = -1
      return
    }
    const hp = me.health
    const armor = me.Armor()
    this.armor = this.hp < 0 ? armor : Screen.smooth(this.armor, armor)
    this.hp = this.hp < 0 ? hp : Screen.smooth(this.hp, hp)
    const u = this.unit
    const x = 32 * u
    const y = this.bottom - 104 * u
    const critical = hp <= me.GetMaxHealth() * 0.25
    const status = critical ? this.alert : this.mint
    Draw.roundedBox(8, x, y, 324*u, 104*u, this.background)
    Draw.text(critical ? "CRITICAL" : "HEALTH", x+20*u, y+14*u, status, this.label)
    Draw.text("ARMOR", x+172*u, y+14*u, this.blue, this.label)
    Draw.text("" + hp, x+20*u, y+34*u, this.white, this.title)
    Draw.text("" + armor, x+172*u, y+34*u, this.white, this.title)
    this.bar(x+20*u, y+80*u, this.hp, me.GetMaxHealth(), status)
    this.bar(x+172*u, y+80*u, this.armor, me.GetMaxArmor(), this.blue)

    const weapon = me.GetActiveWeapon()
    if (!IsValid(weapon)) return
    const clip = weapon.Clip1()
    const ammo = weapon.GetPrimaryAmmoType()
    const reserve = ammo < 0 ? 0 : me.GetAmmoCount(ammo)
    const text = clip >= 0 ? clip + " / " + reserve : ammo >= 0 ? "" + reserve : "—"
    const edge = this.right - 20*u
    Draw.roundedBox(8, this.right - 268*u, y, 268*u, 104*u, this.background)
    Draw.text(weapon.GetPrintName(), edge, y+18*u, this.muted, this.label, 2)
    Draw.text(text, edge, y+44*u, clip === 0 ? this.alert : this.white, this.title, 2)
  }
}
