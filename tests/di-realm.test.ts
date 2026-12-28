import test from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { tmpdir } from "node:os"
import { analyze } from "../packages/compiler/graph.ts"
import type { Project } from "../packages/package-manager/index.ts"

function realms(source: string, extra: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "weld di realm "))
  const entry = join(dir, "src/index.ts")
  try {
    for (const [file, text] of Object.entries({ "index.ts": source, ...extra })) {
      const path = join(dir, "src", file)
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, text)
    }
    return analyze({
      dir,
      entry,
      name: "direalm",
      version: "0.1.0",
      type: "addon",
      outDir: join(dir, "dist"),
      dependencies: {},
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

test("SDK alias tags are rejected on non-SDK dependency declarations", () => {
  const root = mkdtempSync(join(tmpdir(), "weld di alias "))
  try {
    const app = join(root, "app"),
      dep = join(root, "dep")
    mkdirSync(join(app, "src"), { recursive: true })
    mkdirSync(join(dep, "src"), { recursive: true })
    writeFileSync(
      join(dep, "src/index.ts"),
      `
            export class Contract {
                /** @weldGet Safe; RunString("boom"); X */
                readonly thing: string = ""
            }
        `,
    )
    writeFileSync(
      join(app, "src/index.ts"),
      `
            import type { Contract } from "dep";
            export function use(contract: Contract) { return contract.thing }
        `,
    )
    const dependency: Project = {
      dir: dep,
      name: "dep",
      version: "0.1.0",
      type: "library",
      entry: join(dep, "src/index.ts"),
      outDir: join(root, "dist"),
      dependencies: {},
    }
    const project: Project = {
      dir: app,
      name: "app",
      version: "0.1.0",
      type: "addon",
      entry: join(app, "src/index.ts"),
      outDir: join(root, "dist"),
      dependencies: { dep: dependency },
    }
    assert.throws(() => analyze(project), /SDK alias tag @weldGet is only allowed in Weld SDK declarations/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("required cross-realm token injections are registered only in the provider realm", () => {
  const { server, client, warnings } = realms(`
        import { Inject, Service } from "@weld/core";
        @Service()
        export class Consumer {
            constructor(@Inject("economy", "^1.0.0", "server") readonly economy: object) {}
        }
    `)
  assert.equal(server.deferred, true)
  assert.match(server.requirements, /token="economy"/)
  assert.match(server.init, /construct\(exports\.c0/)
  assert.equal(client.deferred, false)
  assert.equal(client.requirements, "{}")
  assert.equal(client.optionals, "{}")
  assert.doesNotMatch(client.init, /construct\(exports\.c0/)
  assert.ok(
    warnings.some(
      (w) =>
        w.code === "W-DI-REALM" &&
        /Consumer/.test(w.message) &&
        /client bundle/.test(w.message) &&
        /@server-only/.test(w.message),
    ),
    JSON.stringify(warnings),
  )
})

test("optional cross-realm token injections are dropped and pass nil", () => {
  const { server, client, warnings } = realms(`
        import { Inject, Optional, Service } from "@weld/core";
        @Service()
        export class OptionalConsumer {
            constructor(@Optional() @Inject("economy", "^1.0.0", "server") readonly economy?: object) {}
        }
    `)
  assert.equal(server.deferred, true)
  assert.match(server.optionals, /token="economy"/)
  assert.equal(server.requirements, "{}")
  assert.equal(client.deferred, false)
  assert.equal(client.requirements, "{}")
  assert.equal(client.optionals, "{}")
  assert.match(client.init, /construct\(exports\.c0, nil\)/)
  assert.ok(!warnings.some((w) => w.code === "W-DI-REALM"))
})

test("typed @Server @Service parameters prune shared consumers instead of claiming the service is missing", () => {
  const { server, client, warnings } = realms(`
        import { Server, Service } from "@weld/core";
        @Server() @Service()
        export class Svc {}
        @Service()
        export class Uses {
            constructor(readonly svc: Svc) {}
        }
    `)
  assert.match(server.init, /construct\(exports\.c0/)
  assert.match(server.init, /construct\(exports\.c1, c0\)/)
  assert.doesNotMatch(client.init, /construct\(exports\.c1/)
  assert.equal(client.requirements, "{}")
  assert.ok(
    warnings.some(
      (w) =>
        w.code === "W-DI-REALM" &&
        /Uses/.test(w.message) &&
        /(client bundle)/.test(w.message) &&
        /Svc/.test(w.message) &&
        /@server-only/.test(w.message),
    ),
    JSON.stringify(warnings),
  )
  assert.ok(!warnings.some((w) => /Missing @Service/.test(w.message)))
})

test("consumers of skipped services are skipped transitively in that realm", () => {
  const { server, client, warnings } = realms(`
        import { Inject, Service } from "@weld/core";
        @Service()
        export class Base {
            constructor(@Inject("economy", "^1.0.0", "server") readonly economy: object) {}
        }
        @Service()
        export class Dep {
            constructor(readonly base: Base) {}
        }
        @Service()
        export class Top {
            constructor(readonly dep: Dep) {}
        }
    `)
  assert.match(server.requirements, /token="economy"/)
  assert.match(server.init, /construct\(exports\.c2, c1\)/)
  assert.doesNotMatch(client.init, /construct\(exports\./)
  assert.equal(client.requirements, "{}")
  for (const name of ["Base", "Dep", "Top"]) {
    assert.ok(
      warnings.some(
        (w) =>
          w.code === "W-DI-REALM" && w.message.includes("Class " + name) && /client bundle/.test(w.message),
      ),
      `${name}: ${JSON.stringify(warnings)}`,
    )
  }
})

test("ordinary same-realm and unqualified injections are unchanged", () => {
  const { server, client } = realms(`
        import { Inject, Optional, Service } from "@weld/core";
        @Service()
        export class Helper {}
        @Service()
        export class Same {
            constructor(
                readonly helper: Helper,
                @Optional() @Inject("maybe", "^1.0.0") readonly maybe?: object,
            ) {}
        }
        @Service()
        export class SharedToken {
            constructor(@Inject("shared", "^1.0.0", "shared") readonly shared: object) {}
        }
    `)
  for (const part of [server, client]) {
    assert.equal(part.deferred, true)
    assert.match(part.requirements, /token="shared"/)
    assert.match(part.optionals, /token="maybe"/)
    assert.match(part.init, /construct\(exports\.c0\)/)
    assert.match(part.init, /construct\(exports\.c1, c0, inject\("maybe",\{.*\},true\)\)/)
    assert.match(part.init, /construct\(exports\.c2, inject\("shared"/)
  }
})

test("prerelease plugin ranges are rejected while stable ranges still compile", () => {
  assert.throws(
    () =>
      realms(`
        import { Inject, Service } from "@weld/core";
        @Service()
        export class Bad {
            constructor(@Inject("foo", ">1.0.0-0") readonly foo: object) {}
        }
    `),
    /Prerelease plugin contracts are unsupported/,
  )
  for (const range of ["^1.0.0", "~1.2.3", "1.0.0", ">=1.0.0 <2.0.0"]) {
    const { server } = realms(`
            import { Inject, Service } from "@weld/core";
            @Service()
            export class Good {
                constructor(@Inject("foo", ${JSON.stringify(range)}) readonly foo: object) {}
            }
        `)
    assert.match(server.requirements, /token="foo"/, range)
  }
})
