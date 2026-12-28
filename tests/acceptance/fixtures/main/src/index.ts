import {
  Addon,
  Command,
  Hook,
  Inject,
  Logger,
  Optional,
  Server,
  Service,
  Timers,
  multi,
  type HookMultiReturn,
  type Player,
} from "@weld/core"
import { Network } from "@weld/network"
import type { AccC } from "weld-acc-a-c"
import "./entities"

// Include the custom SENT fields used by the acceptance command.
interface AnyEnt {
  Durability: number
  PrintName: string
  Spawn(): void
  IsValid(): boolean
  Use(activator: AnyEnt, caller: AnyEnt): void
  Remove(): void
  GetNWInt(key: string, fallback: number): number
  GetClass(): string
  Give(className: string): void
  GetWeapon(className: string): AnyEnt | undefined
  GetMaxClip1(): number
  PrimaryAttack(): void
  StripWeapon(className: string): void
}
declare namespace ents {
  function Create(this: void, className: string): AnyEnt | undefined
}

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
  @Command("weld_acc_ping")
  ping() {
    Logger.info("ACC_COMMAND __ACC_RUN__")
  }

  @Server()
  @Command("weld_acc_api")
  api() {
    const run = "__ACC_RUN__"
    // Unique and deliberately not archived: the acceptance stand must not leave
    // persistent server.vdf entries behind. The FCVAR_ARCHIVE value itself is
    // checked by the ACC_FCVAR line below.
    const convarName = "weld_acc_" + run
    const cv = CreateConVar(convarName, "7", FCVAR_REPLICATED + FCVAR_NOTIFY, "Weld acceptance", 0, 10)
    cv.SetInt(3)
    const value = cv.GetInt()
    const number = GetConVarNumber(convarName, 0)
    const flags = cv.GetFlags()

    const json = util.TableToJSON({ run: run, value: value })
    const parsed = util.JSONToTable<{ run: string; value: number }>(json ?? "{}")
    const trace = util.TraceLine({
      start: Vector(0, 0, 0),
      endpos: Vector(0, 0, 100),
      ignoreworld: false,
    })

    const fileName = "weld_acc_" + run + ".json"
    const written = file.Write(fileName, json)
    const read = file.Read(fileName, "DATA")
    const exists = file.Exists(fileName, "DATA")
    file.Delete(fileName)
    const gone = !file.Exists(fileName, "DATA")

    sound.Play("ambient/water/water_1.wav", Vector(0, 0, 0), 50, 100, 1)
    sound.Add({
      name: "weld_acc_sound_" + run,
      channel: 0,
      volume: 0.5,
      level: 75,
      pitch: 100,
      sound: "sound/weld/acceptance.wav",
    })

    const timerId = "weld_acc_timer_" + run
    timer.Create(timerId, 60, 1, () => {})
    timer.Adjust(timerId, 30)
    const reps = timer.RepsLeft(timerId)
    timer.Remove(timerId)

    Logger.info(
      "ACC_API __ACC_RUN__ " +
        value +
        " " +
        number +
        " " +
        flags +
        " " +
        (parsed !== undefined && parsed.value === 3 ? "json-ok" : "json-bad") +
        " " +
        (trace.Hit ? "hit" : "miss") +
        " " +
        (written ? "w" : "w-fail") +
        " " +
        (read === json ? "r" : "r-fail") +
        " " +
        (exists ? "e" : "e-fail") +
        " " +
        (gone ? "gone" : "notgone") +
        " " +
        reps,
    )
    Logger.info(
      "ACC_FCVAR __ACC_RUN__ " +
        FCVAR_NONE +
        " " +
        FCVAR_UNREGISTERED +
        " " +
        FCVAR_GAMEDLL +
        " " +
        FCVAR_CLIENTDLL +
        " " +
        FCVAR_PROTECTED +
        " " +
        FCVAR_SPONLY +
        " " +
        FCVAR_ARCHIVE +
        " " +
        FCVAR_NOTIFY +
        " " +
        FCVAR_USERINFO +
        " " +
        FCVAR_PRINTABLEONLY +
        " " +
        FCVAR_UNLOGGED +
        " " +
        FCVAR_NEVER_AS_STRING +
        " " +
        FCVAR_REPLICATED +
        " " +
        FCVAR_CHEAT +
        " " +
        FCVAR_DEMO +
        " " +
        FCVAR_DONTRECORD +
        " " +
        FCVAR_NOT_CONNECTED +
        " " +
        FCVAR_ARCHIVE_XBOX +
        " " +
        FCVAR_SERVER_CAN_EXECUTE +
        " " +
        FCVAR_SERVER_CANNOT_QUERY +
        " " +
        FCVAR_CLIENTCMD_CAN_EXECUTE,
    )
  }

  @Server()
  @Command("weld_acc_entities")
  entities() {
    const run = "__ACC_RUN__"
    const bot = player.GetBots()[0] as unknown as AnyEnt
    if (!bot || !bot.IsValid()) return
    // SENT: the engine builds the entity from the registered table.
    const crate = ents.Create("weld_acc_crate")
    let sent = "sent-nil"
    if (crate !== undefined) {
      crate.Spawn()
      const valid = crate.IsValid()
      const durability = crate.Durability
      const printName = crate.PrintName
      crate.Use(bot, bot)
      const uses = crate.GetNWInt("uses", -1)
      const cls = crate.GetClass()
      crate.Remove()
      sent =
        (valid ? "valid" : "invalid") + " " + cls + " " + durability + " " + printName.length + " " + uses
    }
    // SWEP: give it to the bot, fire it, read state back, then strip it.
    bot.Give("weapon_weld_acc_gun")
    const weapon = bot.GetWeapon("weapon_weld_acc_gun")
    let swep = "swep-nil"
    if (weapon !== undefined && weapon.IsValid()) {
      const clip = weapon.GetMaxClip1()
      weapon.PrimaryAttack()
      swep = weapon.GetClass() + " " + clip + " " + weapon.GetNWInt("shots", -1)
      bot.StripWeapon("weapon_weld_acc_gun")
    }
    Logger.info("ACC_ENTITIES " + run + " " + sent + " | " + swep)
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
    _steamID64: string,
    _ipAddress: string,
    _svPassword: string,
    _clPassword: string,
    name: string,
  ): HookMultiReturn<[boolean, string]> {
    Logger.info("ACC_MULTI __ACC_RUN__ " + name)
    return multi(true, "acc-multi-ok")
  }
}
