/** AI 서버 점검: 빠르기를 재고, 서버가 답의 모양을 지키는지 가른다. 기록은 보내지 않는다 */
import { afterEach, describe, expect, it } from 'vitest'
import { checkServer } from '../../../../src/main/services/ai/check'
import { chat } from '../../../../src/main/services/ai/client'
import { readAddress } from '../../../../src/shared/ai'
import { fakeServer, say, type Reply } from './server'

const servers: { close(): Promise<unknown> }[] = []
afterEach(async () => { for (const s of servers.splice(0)) await s.close() })
async function against(reply: Reply) {
  const s = await fakeServer(reply)
  servers.push(s)
  const send: Parameters<typeof checkServer>[0] = (p, onText = () => {}) =>
    chat({ at: readAddress(s.url)!, key: null }, { ...p, model: 'm', quick: false }, new AbortController().signal, onText)
  return { got: await checkServer(send), seen: s.seen.filter((q) => q.body) }
}

describe('서버 점검', () => {
  it('첫 글자까지의 시간과 그 뒤의 빠르기를 나눠 센다', async () => {
    let at = 0
    const got = await checkServer(async (p, onText) => {
      if (p.schema) return { text: '{"things":["펜"]}', cut: false }
      at = 1.5
      onText?.('처음 ', false)
      at = 3.5
      onText?.('x'.repeat(100), false)
      return { text: `처음 ${'x'.repeat(100)}`, cut: false }
    }, () => at)
    expect(got).toEqual({ first: 1.5, speed: 50, thinks: false, shape: true })
  })
  it('먼저 생각한 시간은 첫 글자까지에 넣고, 생각했다고 알린다', async () => {
    let at = 0
    const got = await checkServer(async (p, onText) => {
      if (p.schema) return { text: '책상에는 펜이 있습니다', cut: false }
      onText?.('', true)
      at = 9
      onText?.('답', false)
      return { text: '답', cut: false }
    }, () => at)
    expect(got).toEqual({ first: 9, speed: null, thinks: true, shape: false })
  })
  it('모양을 거절하는 서버는 빼고 다시 물어 답을 받고, 지키지 않는다고 알린다', async () => {
    const { got, seen } = await against((q, _n, res) => {
      if (!q.body!.response_format) return say('펜과 종이와 컵이 있습니다')
      res.statusCode = 400
      return '{"message":"response_format is not supported"}'
    })
    expect(got.shape).toBe(false)
    expect(seen).toHaveLength(3)
  })
  it('모양을 지키는 서버를 알아보고, 보내는 말에는 기록이 없다', async () => {
    const { got, seen } = await against((q) => say(q.body!.response_format ? '{"things":["펜","종이","컵"]}' : '기록하면 좋습니다'))
    expect(got.shape).toBe(true)
    // 부탁에 JSON을 적으면 모양을 지키지 않는 서버도 JSON으로 답할 수 있다
    expect(JSON.stringify(seen.map((q) => q.body!.messages))).not.toMatch(/json/i)
  })
  it('서버가 답하지 못하면 까닭을 그대로 알린다', async () => {
    await expect(against((_q, _n, res) => { res.statusCode = 503; return '{}' })).rejects.toThrow('서버가 바쁩니다')
  })
})
