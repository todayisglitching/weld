import { Addon, Command, Logger, Client } from "@weld/core";

@Addon({ name: "hello-world" })
export class HelloWorld {
    onStart() {
        Logger.info("Hello World loaded");
    }

    @Client()
    @Command("weld_hello")
    hello() {
        Logger.info("Hello from Weld!");
    }
}
