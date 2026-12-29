/** AI 서버 점검: 빠르기를 재고, 답의 모양, 그림 읽기, 임베딩을 가른다. 기록은 보내지 않는다 */
import { afterEach, describe, expect, it } from 'vitest'
import { checkServer, type Finds } from '../../../../src/main/services/ai/check'
import { chat, embed, listModels } from '../../../../src/main/services/ai/client'
import { readAddress } from '../../../../src/shared/ai'
import { fakeServer, say, type Reply, type Seen } from './server'

const servers: { close(): Promise<unknown> }[] = []
afterEach(async () => { for (const s of servers.splice(0)) await s.close() })
const none: Finds = { models: async () => [], embed: async () => [] }
async function against(reply: Reply, models?: object[]) {
  const s = await fakeServer(reply, models)
  servers.push(s)
  const t = { at: readAddress(s.url)!, key: null }
  const { signal } = new AbortController()
  const send: Parameters<typeof checkServer>[0] = (p, onText = () => {}) =>
    chat(t, { ...p, model: 'm', quick: false }, signal, onText)
  const finds: Finds = { models: async () => (await listModels(t, signal)).map((m) => m.id), embed: (model, texts) => embed(t, model, texts, signal) }
  return { got: await checkServer(send, finds), seen: s.seen.filter((q) => q.body) }
}

const sentImage = (q: Seen): string | undefined =>
  q.body!.messages?.flatMap((m) => (Array.isArray(m.content) ? (m.content as { image_url?: { url: string } }[]) : [])).find((c) => c.image_url)?.image_url?.url

describe('서버 점검', () => {
  it('첫 글자까지의 시간과 그 뒤의 빠르기를 나눠 센다', async () => {
    let at = 0
    const got = await checkServer(async (p, onText) => {
      if (p.schema) return { text: '{"things":["펜"]}', cut: false }
      if (p.image) return { text: '7305', cut: false }
      at = 1.5
      onText?.('처음 ', false)
      at = 3.5
      onText?.('x'.repeat(100), false)
      return { text: `처음 ${'x'.repeat(100)}`, cut: false }
    }, none, () => at)
    expect(got).toEqual({ first: 1.5, speed: 50, thinks: false, shape: true, sees: true, embeds: false })
  })
  it('먼저 생각한 시간은 첫 글자까지에 넣고, 생각했다고 알린다', async () => {
    let at = 0
    const got = await checkServer(async (p, onText) => {
      if (p.schema) return { text: '책상에는 펜이 있습니다', cut: false }
      if (p.image) return { text: '그림이 보이지 않습니다', cut: false }
      onText?.('', true)
      at = 9
      onText?.('답', false)
      return { text: '답', cut: false }
    }, none, () => at)
    expect(got).toEqual({ first: 9, speed: null, thinks: true, shape: false, sees: false, embeds: false })
  })
  it('모양을 거절하는 서버는 빼고 다시 물어 답을 받고, 지키지 않는다고 알린다', async () => {
    const { got, seen } = await against((q, _n, res) => {
      if (!q.body!.response_format) return say('펜과 종이와 컵이 있습니다')
      res.statusCode = 400
      return '{"message":"response_format is not supported"}'
    })
    expect(got.shape).toBe(false)
    expect(seen.filter((q) => q.path === '/v1/chat/completions')).toHaveLength(4)
  })
  it('모양을 지키는 서버를 알아보고, 보내는 말에는 기록이 없다', async () => {
    const { got, seen } = await against((q) => say(q.body!.response_format ? '{"things":["펜","종이","컵"]}' : '기록하면 좋습니다'))
    expect(got.shape).toBe(true)
    // 부탁에 JSON을 적으면 모양을 지키지 않는 서버도 JSON으로 답할 수 있다
    expect(JSON.stringify(seen.map((q) => q.body!.messages))).not.toMatch(/json/i)
  })
  it('그림을 읽는 모델과 임베딩 모델을 찾고, 그림은 숫자만 든 PNG다', async () => {
    const { got, seen } = await against((q, _n, res) => {
      if (q.path === '/v1/embeddings') {
        if (q.body!.model !== 'team/bge-m3') { res.statusCode = 400; return '{"message":"The model does not support Embeddings API"}' }
        return JSON.stringify({ data: [{ embedding: [0.1, 0.2] }, { embedding: [0.3, 0.4] }] })
      }
      return say(sentImage(q) ? '7,305' : '답')
    }, [{ id: 'team/model-8b' }, { id: 'team/bge-m3' }])
    expect(got).toMatchObject({ sees: true, embeds: 'team/bge-m3' })
    // 이름이 임베딩 같은 것부터 물어, 글을 쓰는 모델에는 보내지 않는다
    expect(seen.filter((q) => q.path === '/v1/embeddings').map((q) => q.body!.model)).toEqual(['team/bge-m3'])
    const png = Buffer.from(seen.map(sentImage).find(Boolean)!.split(',')[1]!, 'base64')
    expect([png.toString('latin1', 1, 4), png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual(['PNG', 348, 156])
    // 숫자를 글로 알려 주면 그림을 못 읽는 모델도 맞힌다
    expect(JSON.stringify(seen.map((q) => q.body)).replace(/data:image[^"]*/g, '')).not.toContain('7305')
  })
  it('그림을 버리고 답하거나 거절하는 서버는 읽지 못하는 것으로, 바쁜 서버는 알 수 없는 것으로 가른다', async () => {
    const answer = (status: number): Reply => (q, _n, res) => {
      if (q.path !== '/v1/embeddings' && !sentImage(q)) return say('답')
      res.statusCode = status
      return '{"message":"no"}'
    }
    expect((await against((q) => (q.path === '/v1/embeddings' ? '{"data":[]}' : say('그림이 없습니다. 1234'))) ).got).toMatchObject({ sees: false, embeds: false })
    expect((await against(answer(400))).got).toMatchObject({ sees: false, embeds: false })
    expect((await against(answer(404))).got).toMatchObject({ sees: false, embeds: false })
    expect((await against(answer(503))).got).toMatchObject({ sees: null, embeds: null })
  })
  it('임베딩을 보는 도중에 멈추면 결과를 꾸미지 않고 멈춘다', async () => {
    const stopped = Object.assign(new Error('멈췄습니다.'), { name: 'AbortError' })
    await expect(checkServer(async () => ({ text: '답', cut: false }), { models: async () => ['m'], embed: async () => { throw stopped } })).rejects.toBe(stopped)
  })
  it('서버가 답하지 못하면 까닭을 그대로 알린다', async () => {
    await expect(against((_q, _n, res) => { res.statusCode = 503; return '{}' })).rejects.toThrow('서버가 바쁩니다')
  })
})
