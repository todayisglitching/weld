import { spawnSync } from 'node:child_process'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { cpus, platform, tmpdir } from 'node:os'
import { resolveProject } from '../../packages/package-manager/index.ts'
import { analyze } from '../../packages/compiler/graph.ts'

const here = import.meta.dirname
const project = join(here, 'project')
const src = readFileSync(join(project, 'index.client.ts.in'), 'utf8')
const fixture = mkdtempSync(join(tmpdir(), 'forge benchmark '))
const bootstrap = join(here, '../../packages/runtime/bootstrap.lua')
const median = (data: number[]) => data.sort((a, b) => a - b)[Math.floor(data.length / 2)].toFixed(2)
const baseline = process.argv.includes('--baseline')
const frontEnd = process.argv.includes('--analyze')
console.log(platform(), cpus()[0]?.model, process.version)
console.log('Bootstrap source bytes', statSync(bootstrap).size)

function runLua(output: string) {
  let ran = 0
  for (const executable of process.env.FORGE_LUA ? [process.env.FORGE_LUA] : ['lua5.1', 'luajit']) {
    const result = spawnSync(executable, [join(here, 'measure.lua'), output], { stdio: 'inherit' })
    if (result.error && 'code' in result.error && result.error.code === 'ENOENT') continue
    if (result.error || result.status !== 0) throw result.error ?? Error(executable + ' failed')
    ran++
  }
  if (!ran) throw Error('Install lua5.1 or luajit or set FORGE_LUA.')
}

async function measure() {
  if (baseline) return runLua('--baseline')
  const compiler = frontEnd ? undefined : await import('../../packages/compiler/index.ts')
  const full: number[] = [],
    cached: number[] = [],
    changed: number[] = []
  let output = ''
  for (let i = 0; i < 6; i++) {
    const dir = join(fixture, String(i))
    mkdirSync(join(dir, 'src'), { recursive: true })
    cpSync(join(project, 'Forge.toml'), join(dir, 'Forge.toml'))
    const entry = join(dir, 'src/index.client.ts')
    writeFileSync(entry, src)
    const p = resolveProject(dir, { offline: true })[0]
    const time = (samples: number[], expectCache: boolean) => {
      const start = performance.now()
      if (compiler) {
        const result = compiler.build(p, { release: true, check: false })
        output = result.dir
        if (!!result.cached !== expectCache) throw Error('Unexpected cache status for ' + entry)
      } else {
        analyze(p)
      }
      if (i > 0) samples.push(performance.now() - start)
    }
    time(full, false)
    if (!compiler) continue
    time(cached, true)
    writeFileSync(entry, src.replace('value * 3 + 5', 'value * 3 + 6'))
    time(changed, false)
    // Keep an unmodified artifact for comparison with the hand-written Lua.
    writeFileSync(entry, src)
    if (i === 5) output = compiler.build(p, { release: true, check: false }).dir
  }
  if (!compiler) {
    console.log('Frontend analysis only (median ms, n=5)', median(full))
    return
  }
  console.log('Release build (median ms, n=5)', {
    full: median(full),
    cached: median(cached),
    changed: median(changed),
  })
  let bytes = 0
  for (const file of readdirSync(output, { recursive: true, withFileTypes: true })) {
    if (file.isFile() && file.name.endsWith('.lua')) {
      const size = statSync(join(file.parentPath, file.name)).size
      console.log(file.name, size, 'bytes')
      bytes += size
    }
  }
  console.log('Total generated Lua bytes', bytes)
  runLua(output)
}

try {
  await measure()
} finally {
  rmSync(fixture, { recursive: true, force: true })
}
