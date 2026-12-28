import { Addon, Server } from "@weld/core"
import { Echo } from "./protocol"

@Server()
@Addon({ name: "Weld live client server" })
export class ServerProbe {
  onStart() {
    Echo.handle((player, request) => {
      if (!IsValid(player) || !player.IsPlayer() || request.items.length !== 2) return
      print("WELD_REAL_SERVER_RPC_OK")
      return {
        count: request.items.length,
        sum: request.items[0].n + request.items[1].n,
        nonce: request.nonce,
        text: request.items[1].text,
      }
    })
  }
}
