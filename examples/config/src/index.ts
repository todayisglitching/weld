import { Addon, Command, Logger, Server } from "@weld/core"

const FILE = "weld_example_config.json"

interface Config { greeting: string; version: number }

@Server()
@Addon({ name: "config example" })
export class ConfigExample {
  // Replicated so clients can read it; not archived so the example leaves no
  // entry in server.vdf.
  private readonly greeting = CreateConVar(
    "weld_example_greeting", "Hello", FCVAR_REPLICATED + FCVAR_NOTIFY, "Example greeting")

  onStart() {
    const stored = file.Read(FILE, "DATA")
    const config = stored !== undefined ? util.JSONToTable<Config>(stored) : undefined
    if (config !== undefined) this.greeting.SetString(config.greeting)
    Logger.info("greeting is " + this.greeting.GetString())
  }

  @Command("weld_example_save")
  save() {
    const config: Config = { greeting: this.greeting.GetString(), version: 1 }
    const json = util.TableToJSON(config, true)
    if (json !== undefined && file.Write(FILE, json)) Logger.info("saved " + FILE)
    else Logger.info("could not save " + FILE)
  }
}
