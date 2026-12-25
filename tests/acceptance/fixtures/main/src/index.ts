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
  @Command("forge_acc_api")
  api() {
    const run = "__ACC_RUN__"
    const convarName = "forge_acc_config"
    let cv = GetConVar(convarName)
    if (cv === undefined) {
      cv = CreateConVar(convarName, "7", FCVAR_ARCHIVE + FCVAR_REPLICATED + FCVAR_NOTIFY,
        "Forge acceptance", 0, 10)
    }
    cv.SetInt(3)
    const value = cv.GetInt()
    const number = GetConVarNumber(convarName, 0)

    const json = util.TableToJSON({ run: run, value: value })
    const parsed = util.JSONToTable<{ run: string; value: number }>(json ?? "{}")
    const trace = util.TraceLine({
      start: Vector(0, 0, 0), endpos: Vector(0, 0, 100), ignoreworld: false,
    })

    const fileName = "forge_acc_" + run + ".json"
    const written = file.Write(fileName, json)
    const read = file.Read(fileName, "DATA")
    const exists = file.Exists(fileName, "DATA")
    file.Delete(fileName)
    const gone = !file.Exists(fileName, "DATA")

    sound.Play("ambient/water/water_1.wav", Vector(0, 0, 0), 50, 100, 1)
    sound.Add({
      name: "forge_acc_sound_" + run, channel: 0, volume: 0.5, level: 75, pitch: 100,
      sound: "sound/forge/acceptance.wav",
    })

    const timerId = "forge_acc_timer_" + run
    timer.Create(timerId, 60, 1, () => {})
    timer.Adjust(timerId, 30)
    const reps = timer.RepsLeft(timerId)
    timer.Remove(timerId)

    Logger.info("ACC_API __ACC_RUN__ " + value + " " + number + " "
      + (parsed !== undefined && parsed.value === 3 ? "json-ok" : "json-bad") + " "
      + (trace.Hit ? "hit" : "miss") + " " + (written ? "w" : "w-fail") + " "
      + (read === json ? "r" : "r-fail") + " " + (exists ? "e" : "e-fail") + " "
      + (gone ? "gone" : "notgone") + " " + reps)
  }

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
