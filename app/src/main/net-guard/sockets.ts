/**
 * Node가 밖으로 잇는 길(TCP, UDP, 이름 찾기)을 막는다. 앱은 인터넷을 쓰지 않으므로 사내 모드와 관계없이 늘 켠다.
 * 스레드마다 따로 막아야 한다: 각 진입 파일의 첫 줄에서 install.ts나 worker.ts를 부른다.
 * 공유 폴더(SMB)는 운영체제가 파일로 다루므로 여기를 지나지 않는다.
 */
import dgram from 'node:dgram'
import dns from 'node:dns'
import { syncBuiltinESMExports } from 'node:module'
import net from 'node:net'
import type { Attempt } from '../../shared/net-guard'
import { isLocalPipe, isLoopback } from './local'
import { tr } from '../../shared/i18n'

type Fn = (...args: any[]) => any
export const BLOCKED = 'EBLOCKED'
export interface GuardOptions {
  /** 막을 때마다 부른다 */
  report(a: Attempt): void
  /** 막지 않을 주소. 시험에서 이 컴퓨터까지 막아 볼 때 바꾼다 */
  isLocal?(host: string | null | undefined): boolean
  /** 지금 열려 있는 문인지(gate.ts). port가 null이면 이름 찾기다 */
  passes?(host: string | null | undefined, port: number | null): boolean
}

const refuse = (to: string): NodeJS.ErrnoException => Object.assign(new Error(tr('DotMemo는 밖으로 연결하지 않습니다: {to}', { to })), { code: BLOCKED })

/** net.connect가 받는 여러 모양을 Node와 같은 규칙으로 읽는다. 안에서는 [options, callback] 배열로 부른다 */
function target(args: any[]): { path?: string; host?: string; port: number | null } {
  const [a, b] = Array.isArray(args[0]) ? args[0] : args
  if (a && typeof a === 'object') return { path: a.path || undefined, host: a.host, port: Number(a.port) || null }
  if (typeof a === 'string' && !(Number(a) >= 0)) return { path: a, port: null }
  return { host: typeof b === 'string' ? b : undefined, port: Number(a) || null }
}

/** 막기를 켠다. 되돌리는 함수를 주지만 앱은 부르지 않는다(시험에서만 쓴다) */
export function guardSockets({ report, isLocal = isLoopback, passes = () => false }: GuardOptions): () => void {
  const undo: (() => void)[] = []
  const wrap = (owner: object, name: string, make: (run: Fn) => Fn): void => {
    const own = Object.getOwnPropertyDescriptor(owner, name)
    const run = own?.value as unknown
    if (typeof run !== 'function') return
    Object.defineProperty(owner, name, { ...own, value: make(run as Fn) })
    undo.push(() => Object.defineProperty(owner, name, own!))
  }

  wrap(net.Socket.prototype, 'connect', (run) => function (this: net.Socket, ...args: any[]) {
    const { path, host, port } = target(args)
    if (path ? isLocalPipe(path) : isLocal(host) || passes(host, port)) return run.apply(this, args)
    const to = path ? path.split(/[\\/]+/)[1] ?? '' : host!
    report({ way: 'tcp', host: to, port })
    process.nextTick(() => this.destroy(refuse(to)))
    return this
  })

  wrap(dgram.Socket.prototype, 'send', (run) => function (this: dgram.Socket, ...args: any[]) {
    // send(내용, [시작, 길이], [포트], [주소], [콜백]). 내용도 글일 수 있어 첫 인자는 빼고 찾는다
    const at = args.findIndex((x, i) => i > 0 && typeof x === 'string')
    const host = args[at] as string | undefined
    if (isLocal(host)) return run.apply(this, args)
    report({ way: 'udp', host: host ?? '', port: Number(args[at - 1]) || null })
    const done = args.at(-1) as unknown
    if (typeof done === 'function') process.nextTick(done as Fn, refuse(host ?? ''))
  })
  wrap(dgram.Socket.prototype, 'connect', (run) => function (this: dgram.Socket, ...args: any[]) {
    const host = typeof args[1] === 'string' ? args[1] : undefined
    if (isLocal(host)) return run.apply(this, args)
    report({ way: 'udp', host: host ?? '', port: Number(args[0]) || null })
    process.nextTick(() => {
      const done = args.at(-1) as unknown
      if (typeof done === 'function') (done as Fn)(refuse(host ?? ''))
      else this.emit('error', refuse(host ?? ''))
    })
  })

  // 숫자로 된 주소를 lookup에 넣으면 묻지 않고 그대로 돌려준다. reverse와 lookupService는 숫자여도 묻는다
  const known = (name: string, host: unknown): boolean => typeof host !== 'string' || isLocal(host) || (name === 'lookup' && (net.isIP(host) !== 0 || passes(host, null)))
  const names = Object.keys(dns).filter((k) => /^(lookup|resolve|reverse)/.test(k))
  for (const owner of [dns, dns.Resolver.prototype])
    for (const name of names)
      wrap(owner, name, (run) => function (this: unknown, ...args: any[]) {
        const done = args.at(-1) as unknown
        if (known(name, args[0]) || typeof done !== 'function') return run.apply(this, args)
        report({ way: 'dns', host: args[0], port: null })
        process.nextTick(done as Fn, refuse(args[0]))
      })
  for (const owner of [dns.promises, dns.promises.Resolver.prototype])
    for (const name of names)
      wrap(owner, name, (run) => function (this: unknown, ...args: any[]) {
        if (known(name, args[0])) return run.apply(this, args)
        report({ way: 'dns', host: args[0], port: null })
        return Promise.reject(refuse(args[0]))
      })

  // `import { lookup } from 'node:dns'`처럼 이름으로 가져간 것도 바꾼다
  syncBuiltinESMExports()
  return () => {
    for (const f of undo.reverse()) f()
    syncBuiltinESMExports()
  }
}
