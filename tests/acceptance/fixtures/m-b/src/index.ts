import { Inject, Logger, Server, Service } from "@weld/core"
import type { AccA } from "weld-acc-z-a"

export interface AccB {
  value(): string
}

@Server()
@Service({ provide: "acc.b", version: "0.1.0" })
export class AccBProvider implements AccB {
  constructor(@Inject("acc.a", "^0.1.0") private readonly a: AccA) {}

  value() {
    return this.a.name() + "B"
  }
  onStart() {
    Logger.info("ACC_B_START __ACC_RUN__ " + this.value())
  }
}
