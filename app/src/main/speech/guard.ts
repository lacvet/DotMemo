/**
 * 받아쓰기 엔진(libwhisper)이 바깥에 닿는 길을 막는다(계획 5절). 원본 js와 wasm은 고치지 않는다.
 * 엔진을 읽는 스레드마다 읽기 전에 부른다. 엔진 프로세스는 process.ts, 그 안의 스레드 작업자는 boot.ts가 부른다.
 * 소켓은 net-guard가 따로 막는다. 여기서는 wasm이 부르는 system()과 js의 require, fetch를 막는다.
 */
import { readFileSync } from 'node:fs'
import Module, { createRequire } from 'node:module'
import { resolve } from 'node:path'
import threads, { type WorkerOptions } from 'node:worker_threads'

/** wasm이 가져다 쓰는 함수 가운데 반드시 막을 것. 표에 없으면 판이 달라진 것이므로 엔진을 열지 않는다 */
export const BLOCKED_IMPORTS = ['__emscripten_system']
/** 판을 올려 새로 생겨도 막을 이름 */
const RISKY = /socket|connect|getaddrinfo|__syscall_(bind|listen|accept|send|recv|poll|getsockopt|getpeername|getsockname|shutdown|pipe|dup|fork|exec)|emscripten_(system|fetch)|websocket/i
/** 엔진의 js가 require로 읽지 못하는 것 */
export const BANNED_MODULES = ['child_process', 'net', 'http', 'https', 'http2', 'dns', 'dns/promises', 'dgram', 'tls', 'cluster', 'inspector']
/** 스레드 작업자가 막은 것을 알리는 통로 */
export const CHANNEL = 'snotion-speech-blocked'

/** js 안의 표: wasm이 부르는 이름(짧은 글자) → 원래 이름 */
export function importTable(source: string): Map<string, string> {
  const at = source.indexOf('wasmImports={')
  const body = at < 0 ? '' : source.slice(at + 'wasmImports={'.length, source.indexOf('}', at))
  return new Map(body.split(',').flatMap((pair) => {
    const [key, name] = pair.split(':')
    return key && name ? [[key, name] as const] : []
  }))
}

/** 막을 함수의 [짧은 이름, 원래 이름] */
export function blockedImports(table: ReadonlyMap<string, string>): [string, string][] {
  const found = [...table].filter(([, name]) => BLOCKED_IMPORTS.includes(name) || RISKY.test(name))
  const missing = BLOCKED_IMPORTS.filter((name) => !found.some(([, n]) => n === name))
  if (missing.length) throw new Error(`imports to block are missing from the engine js: ${missing.join(', ')}`)
  return found
}

/** 부르면 알리고 실패하는 함수 */
const refuse = (what: string, report: (what: string) => void) => (): never => {
  report(what)
  throw new Error(`blocked call: ${what}`)
}

/** wasm에 넘기는 표에서 막을 것을 바꾼다. 받은 것은 고치지 않는다 */
export function patchImports(imports: WebAssembly.Imports, blocked: readonly [string, string][], report: (what: string) => void): WebAssembly.Imports {
  const a = { ...imports['a'] }
  for (const [key, name] of blocked) a[key] = refuse(name, report)
  return { ...imports, a }
}

export interface Guard {
  /** 막은 표로 wasm을 열었고 그 메모리를 받았는지. 아니면 엔진을 쓰지 않는다 */
  ready(): boolean
  /**
   * 배포한 js는 HEAPU8을 내보내지 않는데 소리를 받는 C++은 Module.HEAPU8.buffer를 읽는다.
   * 메모리가 늘어도 새 것을 보도록 속성으로 단다
   */
  exposeHeap(module: object): void
  /** 막기를 거쳐 뜬 스레드 작업자의 수 */
  threads(): number
}

export interface GuardOptions {
  /** 엔진의 js */
  glue: string
  /** 스레드 작업자가 먼저 읽을 파일 */
  boot: string
  report(what: string): void
}

/** 스레드마다 한 번만 부른다 */
export function installGuard({ glue, boot, report }: GuardOptions): Guard {
  const blocked = blockedImports(importTable(readFileSync(glue, 'utf8')))
  let memory: WebAssembly.Memory | null = null
  let started = 0
  const patched = (imports?: WebAssembly.Imports): WebAssembly.Imports | undefined => {
    // 엔진의 표는 'a' 하나다. 다른 wasm(Node가 안에서 쓰는 것)은 그대로 둔다
    if (!imports?.['a']) return imports
    memory = Object.values(imports['a']).find((v) => v instanceof WebAssembly.Memory) ?? memory
    return patchImports(imports, blocked, report)
  }
  const { instantiate, instantiateStreaming, Instance } = WebAssembly
  Object.assign(WebAssembly, {
    instantiate: (source: BufferSource, imports?: WebAssembly.Imports) => instantiate(source, patched(imports)),
    instantiateStreaming: (source: Response, imports?: WebAssembly.Imports) => instantiateStreaming(source, patched(imports)),
    Instance: class extends Instance {
      constructor(module: WebAssembly.Module, imports?: WebAssembly.Imports) {
        super(module, patched(imports))
      }
    }
  })

  Object.assign(globalThis, { fetch: refuse('fetch', report), XMLHttpRequest: undefined, WebSocket: undefined, EventSource: undefined })

  const banned = (name: unknown): boolean => typeof name === 'string' && BANNED_MODULES.includes(name.replace(/^node:/, ''))
  const loader = Module as unknown as { _load(request: string, ...rest: unknown[]): unknown }
  const load = loader._load
  loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
    if (banned(request)) refuse(`require ${request.replace(/^node:/, '')}`, report)()
    return load.call(this, request, ...rest)
  }
  const builtin = process.getBuiltinModule
  if (builtin) process.getBuiltinModule = ((name: string) => (banned(name) ? refuse(`getBuiltinModule ${name}`, report)() : builtin(name))) as typeof builtin

  // pthread 작업자는 엔진의 js를 바로 읽으므로, boot 파일을 먼저 거치게 한다
  const Real = threads.Worker
  threads.Worker = class extends Real {
    constructor(file: string | URL, options?: WorkerOptions) {
      const engine = typeof file === 'string' && resolve(file) === resolve(glue)
      super(engine ? boot : file, options)
      if (engine) started++
    }
  }

  return {
    ready: () => memory !== null,
    exposeHeap: (module) => void Object.defineProperty(module, 'HEAPU8', { get: () => new Uint8Array(memory!.buffer), configurable: true }),
    threads: () => started
  }
}

/** 막은 길을 하나씩 불러 보고, 지나간 것의 이름을 돌려준다. 시험과 설치본 확인이 엔진을 읽은 스레드에서 부른다 */
export async function probe(): Promise<string[]> {
  const require = createRequire(import.meta.url)
  const global = globalThis as unknown as Record<string, unknown>
  const through: string[] = []
  const tryIt = async (name: string, run: () => unknown): Promise<void> => {
    try {
      await run()
      through.push(name)
    } catch {
      // 막혔다
    }
  }
  await tryIt('fetch', () => fetch('http://192.0.2.1/'))
  for (const name of ['XMLHttpRequest', 'WebSocket', 'EventSource']) await tryIt(name, () => new (global[name] as new (url: string) => unknown)('ws://192.0.2.1/'))
  for (const name of BANNED_MODULES) await tryIt(`require ${name}`, () => require(`node:${name}`))
  await tryIt('getBuiltinModule', () => process.getBuiltinModule('node:child_process'))
  return through
}
