import { Addon, Command, Hook, Server, type Player } from "@weld/core"
import { Privilege } from "weld-cami"

const inspect = new Privilege("inspect", "admin", "Check access to the Weld demo")

@Addon({ name: "CAMI probe" })
export class Probe {
  onStart() {
    inspect.register()
  }

  // Shared autorun files may load after the bundled entry.
  @Hook("Initialize")
  initialize() {
    inspect.register()
  }

  @Server()
  @Command("weld_cami_probe")
  probe(ply: Player) {
    if (!IsValid(ply) || !ply.IsPlayer()) return
    const nativeAdmin = ply.IsAdmin()
    inspect.check(ply, (allowed, status) => {
      if (!IsValid(ply)) return
      ply.ChatPrint("IsAdmin=" + tostring(nativeAdmin) + " | CAMI=" + tostring(allowed) + " (" + status + ")")
    })
  }
}
