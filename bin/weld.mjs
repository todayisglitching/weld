#!/usr/bin/env node
// A source checkout runs the TypeScript CLI directly (Node >=22.18 strips
// types). An installed package has no checkout packages/cli source and runs
// the compiled layout instead, because Node does not strip types under
// node_modules.
import { existsSync } from "node:fs";
const source = new URL("../packages/cli/index.ts", import.meta.url);
if (existsSync(source)) await import(source);
else await import("../npm-dist/packages/cli/index.js");
