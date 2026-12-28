import { Inject, Logger, Server, Service } from "@weld/core"
import type { AccB } from "weld-acc-m-b"

export interface AccC {
  value(): string
}

@Server()
@Service({ provide: "acc.c", version: "0.1.0" })
export class AccCProvider implements AccC {
  constructor(@Inject("acc.b", "^0.1.0") private readonly b: AccB) {}

  value() {
    return this.b.value() + "C"
  }
  onStart() {
    Logger.info("ACC_C_START __ACC_RUN__ " + this.value())
  }
}
