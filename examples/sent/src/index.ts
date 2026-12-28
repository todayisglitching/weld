import { Addon, Client, Logger, Sent, Server, WeldEntity, type Player } from "@weld/core"

// A scripted entity is a template: Garry's Mod builds the real entity from the
// registered table, so fields are defaults and methods use the engine's names.
// Fields must not reuse an Entity accessor name (Health, Index, ...).
@Sent({ name: "weld_example_crate", base: "base_gmodentity", type: "anim" })
export class Crate extends WeldEntity {
  PrintName = "Weld example crate"
  Spawnable = true
  Durability = 100

  Initialize() {
    this.SetModel("models/props_junk/wood_crate001a.mdl")
    this.SetNWInt("uses", 0)
  }

  // Server only: stripped from the client table.
  @Server()
  Use(activator: Player) {
    this.SetNWInt("uses", this.GetNWInt("uses", 0) + 1)
    Logger.info("crate used by " + activator.Nick + " (" + this.GetNWInt("uses", 0) + " uses)")
  }

  // Client only: reads the value the server networked.
  @Client()
  OverlayText() {
    return "Uses: " + this.GetNWInt("uses", 0)
  }
}

// The entity class must be reachable from the entry in both realms, which this
// file does by being the entry itself.
@Addon({ name: "sent example" })
export class SentExample {
  onStart() {
    Logger.info("weld_example_crate registered")
  }
}
