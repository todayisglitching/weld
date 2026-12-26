import { Addon, Client, type Player } from "@weld/core"
import { Align, Anchor, Font, HideHud, HudPaint, rgb, rgba, type FontId, type Ui } from "@weld/drawing"

@Client()
@HideHud("health", "armor", "ammo")
@Addon({ name: "Modern HUD" })
export class ModernHud {
  @Font("Roboto", 32, 800) title!: FontId
  @Font("Roboto", 16, 600) label!: FontId
  private background = rgba("#0e1420eb")
  private track = rgba("#303b4c")
  private white = rgb(240, 246, 254)
  private muted = rgb(158, 177, 201)
  private mint = rgb(79, 229, 179)
  private blue = rgb(102, 171, 255)
  private alert = rgb(255, 105, 88)
  private hp = -1
  private armor = 0

  @HudPaint({ alive: true })
  paint(me: Player, ui: Ui) {
    const hp = me.health
    const armor = me.Armor()
    const first = this.hp < 0
    this.hp = first ? hp : ui.smooth(this.hp, hp)
    this.armor = first ? armor : ui.smooth(this.armor, armor)
    const critical = hp <= me.GetMaxHealth() * 0.25
    const status = critical ? this.alert : this.mint

    ui.at(Anchor.BottomLeft, 32, -136)
    ui.box(0, 0, 324, 104, this.background, 8)
    ui.text(critical ? "CRITICAL" : "HEALTH", 20, 14, status, this.label)
    ui.text("ARMOR", 172, 14, this.blue, this.label)
    ui.text("" + hp, 20, 34, this.white, this.title)
    ui.text("" + armor, 172, 34, this.white, this.title)
    ui.bar(20, 80, 132, 5, this.hp / me.GetMaxHealth(), status, this.track)
    ui.bar(172, 80, 132, 5, this.armor / me.GetMaxArmor(), this.blue, this.track)

    const weapon = me.GetActiveWeapon()
    if (!IsValid(weapon)) return
    const clip = weapon.Clip1()
    const ammo = weapon.GetPrimaryAmmoType()
    const reserve = ammo < 0 ? 0 : me.GetAmmoCount(ammo)
    const text = clip >= 0 ? clip + " / " + reserve : ammo >= 0 ? "" + reserve : "—"

    ui.at(Anchor.BottomRight, -32, -136)
    ui.box(-268, 0, 268, 104, this.background, 8)
    ui.text(weapon.GetPrintName(), -20, 18, this.muted, this.label, Align.Right)
    ui.text(text, -20, 44, clip === 0 ? this.alert : this.white, this.title, Align.Right)
  }
}
