import { Addon, Command, Logger, Server, type Player } from "@weld/core"

import { Config } from "@weld/config"

const FILE = "weld_example_config.json"

@Server()
@Addon({ name: "config example" })
export class ConfigExample {
  private readonly schema = {
    greeting: Config.string("Hello", 128, 1),
    version: Config.number(1, 1, 1, true),
  }
  // Replicated so clients can read it; not archived so the example leaves no
  // entry in server.vdf.
  private readonly greeting = CreateConVar(
    "weld_example_greeting",
    "Hello",
    FCVAR_REPLICATED + FCVAR_NOTIFY,
    "Example greeting",
  )

  onStart() {
    const config = Config.read(FILE, this.schema)
    this.greeting.SetString(config.greeting)
    Logger.info("greeting is " + this.greeting.GetString())
  }

  @Command("weld_example_save")
  save(ply: Player) {
    if (IsValid(ply)) return // Dedicated/listen server console only.
    const config = Config.parse(this.schema, { greeting: this.greeting.GetString(), version: 1 })
    const json = util.TableToJSON(config, true)
    if (json !== undefined && file.Write(FILE, json)) Logger.info("saved " + FILE)
    else Logger.info("could not save " + FILE)
  }
}
