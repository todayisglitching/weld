import { Service } from "@forge/core";

export interface Greeting {
    greet(name: string): string;
}

@Service({ provide: "__NAME__", version: "0.1.0" })
export class GreetingService implements Greeting {
    greet(name: string) {
        return "Hello, " + name;
    }
}
