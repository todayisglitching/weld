import { Addon, Command, Logger, Client } from "@forge/core";

@Addon({ name: "hello-world" })
export class HelloWorld {
    onStart() {
        Logger.info("Hello World loaded");
    }

    @Client()
    @Command("forge_hello")
    hello() {
        Logger.info("Hello from Forge!");
    }
}
