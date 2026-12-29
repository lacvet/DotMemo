/**
 * 막는 장치는 실제 연결로 시험한다. 시험 서버는 이 컴퓨터 안에만 띄우고, isLocal을 바꿔 이 컴퓨터까지 바깥으로 보게 한다.
 * 끈 상태에서 먼저 닿는 것을 확인해, 시험이 헛돌지 않게 한다.
 */
import dgram from 'node:dgram'
import dns, { lookup as namedLookup } from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import tls from 'node:tls'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { passes, through } from '../../../src/main/net-guard/gate'
import { guardSockets } from '../../../src/main/net-guard/sockets'
import type { Attempt } from '../../../src/shared/net-guard'

let reached = 0
// 연결을 이어 쓰면 막기 전에 열어 둔 것으로 닿는다
const web = http.createServer((_q, s) => { reached++; s.setHeader('connection', 'close'); s.end('ok') })
const udp = dgram.createSocket('udp4')
udp.on('message', () => { reached++ })
const pipePath = process.platform === 'win32' ? `\\\\.\\pipe\\snotion-${process.pid}` : join(tmpdir(), `snotion-${process.pid}.sock`)
const pipe = net.createServer((c) => c.end('hi'))
let port = 0
let udpPort = 0
beforeAll(async () => {
  await new Promise<void>((r) => void web.listen(0, '127.0.0.1', r))
  await new Promise<void>((r) => void udp.bind(0, '127.0.0.1', r))
  await new Promise<void>((r) => void pipe.listen(pipePath, r))
  port = (web.address() as net.AddressInfo).port
  udpPort = udp.address().port
})
afterAll(() => { web.close(); udp.close(); pipe.close() })

let seen: Attempt[] = []
let release: (() => void) | null = null
/** 이 컴퓨터의 주소까지 모두 바깥으로 본다 */
const blockAll = (): void => { release = guardSockets({ report: (a) => seen.push(a), isLocal: () => false }) }
const guard = (): void => { release = guardSockets({ report: (a) => seen.push(a) }) }
afterEach(() => { release?.(); release = null; seen = []; reached = 0 })

const settle = (run: (done: (e?: unknown) => void) => void): Promise<string> =>
  new Promise((resolve) => {
    const t = setTimeout(() => resolve('시간 초과'), 3000)
    run((e) => { clearTimeout(t); resolve(e ? String((e as { cause?: { code?: string } }).cause?.code ?? (e as { code?: string }).code ?? e) : '닿음') })
  })
const tries: Record<string, (done: (e?: unknown) => void) => void> = {
  fetch: (done) => void fetch(`http://127.0.0.1:${port}/`).then((r) => r.text()).then(() => done(), done),
  'http.get': (done) => void http.get(`http://127.0.0.1:${port}/`, { agent: false }, (r) => { r.resume(); r.on('end', () => done()) }).on('error', done),
  'net.connect(포트, 주소)': (done) => {
    const s = net.connect(port, '127.0.0.1', () => { s.end('GET / HTTP/1.0\r\n\r\n'); s.resume() })
    s.on('error', done).on('close', (bad) => { if (!bad) done() })
  },
  'new Socket().connect({})': (done) => {
    const s = new net.Socket()
    s.connect({ port, host: '127.0.0.1' }, () => { s.end('GET / HTTP/1.0\r\n\r\n'); s.resume() })
    s.on('error', done).on('close', (bad) => { if (!bad) done() })
  },
  udp: (done) => {
    const s = dgram.createSocket('udp4')
    s.send('x', udpPort, '127.0.0.1', (e) => { s.close(); setTimeout(() => done(e ?? undefined), 100) })
  }
}

describe('막지 않으면 닿는다', () => {
  for (const [name, run] of Object.entries(tries)) it(name, async () => { expect([await settle(run), reached]).toEqual(['닿음', 1]) })
})
describe('막으면 닿지 않고, 어디로 가려 했는지만 남는다', () => {
  for (const [name, run] of Object.entries(tries))
    it(name, async () => {
      blockAll()
      expect([await settle(run), reached]).toEqual(['EBLOCKED', 0])
      expect(seen).toEqual([{ way: name === 'udp' ? 'udp' : 'tcp', host: '127.0.0.1', port: name === 'udp' ? udpPort : port }])
    })
  it('https와 tls는 인사를 나누기 전에 막힌다', async () => {
    guard()
    expect(await settle((done) => void https.get('https://192.0.2.1/secret?token=1').on('error', done))).toBe('EBLOCKED')
    expect(await settle((done) => void tls.connect({ port: 443, host: 'example.invalid', servername: 'example.invalid' }).on('error', done))).toBe('EBLOCKED')
    expect(seen).toEqual([{ way: 'tcp', host: '192.0.2.1', port: 443 }, { way: 'tcp', host: 'example.invalid', port: 443 }])
  })
  it('이름 찾기는 어떤 모양으로 불러도 막힌다', async () => {
    guard()
    const name = 'snotion-test.invalid'
    expect(await settle((done) => dns.lookup(name, done))).toBe('EBLOCKED')
    expect(await settle((done) => namedLookup(name, done))).toBe('EBLOCKED')
    expect(await settle((done) => dns.resolveTxt(name, done))).toBe('EBLOCKED')
    expect(await settle((done) => new dns.Resolver().resolve4(name, done))).toBe('EBLOCKED')
    expect(await settle((done) => void dns.promises.lookup(name).then(() => done(), done))).toBe('EBLOCKED')
    expect(await settle((done) => void new dns.promises.Resolver().resolve(name).then(() => done(), done))).toBe('EBLOCKED')
    expect(await settle((done) => dns.reverse('192.0.2.1', done))).toBe('EBLOCKED')
    expect(seen.map((x) => x.way)).toEqual(Array(7).fill('dns'))
  })
  it('다른 컴퓨터의 파이프로 가지 못한다', async () => {
    guard()
    expect(await settle((done) => void net.connect('\\\\fileserver\\pipe\\print').on('error', done))).toBe('EBLOCKED')
    expect(seen).toEqual([{ way: 'tcp', host: 'fileserver', port: null }])
  })
  it('답을 기다리지 않는 UDP는 앱을 멈추지 않는다', async () => {
    guard()
    const s = dgram.createSocket('udp4')
    s.send('x', 53, '192.0.2.1')
    await new Promise((r) => setTimeout(r, 50))
    s.close()
    expect(seen).toEqual([{ way: 'udp', host: '192.0.2.1', port: 53 }])
  })
})
describe('사용자가 정한 서버로 내는 문', () => {
  it('요청하는 동안만, 그 이름과 포트로만 열린다', async () => {
    release = guardSockets({ report: (a) => seen.push(a), isLocal: () => false, passes })
    expect(await settle(tries['http.get']!)).toBe('EBLOCKED')
    await through('127.0.0.1', port, async () => {
      expect([await settle(tries['http.get']!), reached]).toEqual(['닿음', 1])
      expect(await settle((done) => void net.connect(port + 1, '127.0.0.1').on('error', done))).toBe('EBLOCKED')
      expect(await settle((done) => void net.connect(port, '127.0.0.2').on('error', done))).toBe('EBLOCKED')
      expect(await settle(tries['udp']!)).toBe('EBLOCKED')
    })
    expect(await settle(tries['http.get']!)).toBe('EBLOCKED')
    await expect(through('gpu.corp', 8000, () => Promise.reject(new Error('실패')))).rejects.toThrow('실패')
    expect(passes('gpu.corp', 8000)).toBe(false)
  })
  it('이름 찾기는 그 이름만 풀린다', () => through('GPU.corp', 8000, async () => {
    expect([passes('gpu.corp', null), passes('gpu.corp', 8000), passes('gpu.corp', 80), passes('gpu', null), passes('gpu.corp.example', null), passes('', null)]).toEqual([true, true, false, false, false, false])
  }))
})
describe('이 컴퓨터 안의 연결은 그대로 둔다', () => {
  for (const [name, run] of Object.entries(tries)) it(name, async () => { guard(); expect([await settle(run), reached, seen]).toEqual(['닿음', 1, []]) })
  it('이름 있는 파이프, localhost, 숫자 주소 확인', async () => {
    guard()
    expect(await settle((done) => { const s = net.connect(pipePath); s.resume(); s.on('error', done).on('close', (bad) => { if (!bad) done() }) })).toBe('닿음')
    expect(await settle((done) => dns.lookup('localhost', done))).toBe('닿음')
    expect(await settle((done) => dns.lookup('192.0.2.1', done))).toBe('닿음')
    expect(seen).toEqual([])
  })
})
