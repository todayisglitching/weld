import { Addon, Service, Command, Logger } from "@weld/core"
@Service()
export class Probe {
  message() {
    return "WELD_MANAGED_ENGINE_OK"
  }
}
@Addon({ name: "Engine probe" })
export class App {
  constructor(private service: Probe) {}
  onStart() {
    Logger.info(this.service.message())
  }
  @Command("weld_managed_check") check() {
    print("WELD_MANAGED_COMMAND_OK")
  }
}
