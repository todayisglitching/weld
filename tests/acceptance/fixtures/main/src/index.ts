import {
  Addon, Command, Hook, Inject, Logger, Optional, Server, Service, Timers,
  multi, type HookMultiReturn, type Player,
} from "@forge/core"
import { Network } from "@forge/network"
import type { AccC } from "forge-acc-a-c"

const Probe = Network.message("acceptance", {
  id: Network.uint(8),
  text: Network.string(16),
})

@Service()
export class LocalService {
  readonly tag = "local"
}

@Server()
@Addon({ name: "Acceptance" })
export class Acceptance {
  constructor(
    private readonly local: LocalService,
    @Optional() @Inject("acc.c", "^0.1.0") private readonly c?: AccC,
  ) {}

  onStart() {
    Logger.info("ACC_MAIN_START __ACC_RUN__ " + this.local.tag + " " + (this.c ? this.c.value() : "NO_C"))
    Timers.create("timer", 1.5, 1, () => Logger.info("ACC_TIMER __ACC_RUN__"))
    Probe.onServer((_player, data) => Logger.info("ACC_NET " + data.id + " " + data.text))
  }

  @Server()
  @Command("forge_acc_ping")
  ping() { Logger.info("ACC_COMMAND __ACC_RUN__") }

  @Server()
  @Hook("PlayerInitialSpawn")
  onSpawn(player: Player) {
    Logger.info("ACC_PLAYER_INIT __ACC_RUN__ " + player.Nick)
  }

  @Server()
  @Hook("PlayerSay")
  onSay(player: Player, text: string, teamChat: boolean): string | undefined {
    if (text === "!acc") {
      Logger.info("ACC_SAY __ACC_RUN__ " + player.Nick + " " + teamChat)
      return ""
    }
  }

  @Server()
  @Hook("CheckPassword")
  checkPassword(
    _steamID64: string, _ipAddress: string, _svPassword: string, _clPassword: string,
    name: string,
  ): HookMultiReturn<[boolean, string]> {
    Logger.info("ACC_MULTI __ACC_RUN__ " + name)
    return multi(true, "acc-multi-ok")
  }
}
