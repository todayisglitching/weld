import { Logger, Server, Service } from "@weld/core"

export interface AccA {
  name(): string
}

@Server()
@Service({ provide: "acc.a", version: "0.1.0" })
export class AccAProvider implements AccA {
  name() {
    return "A"
  }
  onStart() {
    Logger.info("ACC_A_START __ACC_RUN__")
  }
}
