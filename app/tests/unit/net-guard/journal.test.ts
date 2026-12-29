import { describe, expect, it } from 'vitest'
import { Journal } from '../../../src/main/net-guard/journal'
import { isLocalPipe, isLoopback } from '../../../src/main/net-guard/local'
import { PROBE_IP, PROBE_NAME } from '../../../src/shared/net-guard'

const at = new Date('2026-12-24T01:02:03Z')
describe('막은 연결의 기록', () => {
  it('최근 200건만 남기고 센 수는 그대로 둔다', () => {
    const j = new Journal(() => at)
    for (let i = 0; i < 250; i++) j.add({ way: 'tcp', host: `h${i}`, port: 443 })
    expect([j.count, j.recent().length, j.recent()[0], j.recent().at(-1)?.host]).toEqual([250, 200, { at: at.toISOString(), way: 'tcp', host: 'h249', port: 443 }, 'h50'])
  })
  it('점검이 보낸 것은 세지 않는다', () => {
    const j = new Journal(() => at)
    j.add({ way: 'web', host: PROBE_IP, port: null })
    j.add({ way: 'dns', host: PROBE_NAME, port: null })
    expect([j.count, j.recent()]).toEqual([0, []])
  })
})
describe('이 컴퓨터 안의 주소', () => {
  it.each(['', undefined, 'localhost', 'LOCALHOST', '127.0.0.1', '127.8.9.1', '::1', '[::1]', '::ffff:127.0.0.1', '0.0.0.0'])('%s', (h) => expect(isLoopback(h)).toBe(true))
  it.each(['192.168.0.1', '10.0.0.1', 'localhost.example.com', 'groupware', '2001:db8::1', '::ffff:10.0.0.1', '128.0.0.1', '127.0.0.1.example.com'])('%s은 바깥이다', (h) => expect(isLoopback(h)).toBe(false))
  it('파이프는 서버 이름이 붙으면 바깥이다', () => {
    expect(['/tmp/a.sock', '\\\\.\\pipe\\a', '\\\\?\\pipe\\a', '\\\\server\\pipe\\a', '//server/pipe/a'].map(isLocalPipe)).toEqual([true, true, true, false, false])
  })
})
