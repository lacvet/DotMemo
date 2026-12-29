/** 회의록을 쓰는 도중에 멈추거나 앱을 잠그면, 보내던 것을 끊고 남은 조각을 보내지 않는다 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { aiApi } from '../../../../src/main/services/ai/api'
import type { AiApi, AiPart } from '../../../../src/shared/ai'
import { mergeRules } from '../../../../src/shared/company'
import { openCore, tempDir } from '../helpers'
import { fakeServer, say } from './server'

const at = vi.hoisted(() => ({ dir: '' }))
vi.mock('electron', () => ({ app: { getPath: () => at.dir }, safeStorage: {} }))

const servers: { close(): Promise<unknown> }[] = []
afterEach(async () => { for (const s of servers.splice(0)) await s.close() })

/** 첫 조각은 답하고, 둘째 조각은 답을 보내다 만다 */
async function writing() {
  const dropped = vi.fn()
  const s = await fakeServer((_q, n, res, req) => {
    if (n === 1) return say(JSON.stringify({ discussion: [], decisions: [], tasks: [] }))
    res.setHeader('content-type', 'text/event-stream')
    res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: '{"disc' } }] })}\n\n`)
    res.on('close', dropped)
    req.on('error', () => {})
    return undefined
  }, [{ id: 'm', max_model_len: 2000 }])
  servers.push(s)
  at.dir = tempDir()
  let lock: (now: boolean) => void = () => {}
  const made = aiApi({ core: await openCore(), rules: () => mergeRules([], { on: false, hosts: [] }), announce: () => {}, onLock: (fn) => { lock = fn }, readPicture: async () => null })
  // IPC가 넘기는 호출 정보는 AI에서 쓰지 않는다
  const ai = made.api.ai as unknown as AiApi
  await ai.save({ url: s.url, model: 'm', room: 2000, quick: true })
  const long = Array.from({ length: 200 }, (_, i) => `[${Math.floor(i / 60)}:${String(i % 60).padStart(2, '0')}] 점검 일정을 다시 맞춥니다.`).join('\n')
  const parts: AiPart[] = [{ title: '점검 회의', text: long, date: '2026-04-13', said: true }]
  const run = ai.run({ id: 'a', job: 'minutes', parts })
  const asked = () => s.seen.filter((q) => q.body).length
  await vi.waitFor(() => expect(asked()).toBe(2))
  return { ai, run, asked, dropped, lock: () => lock(true) }
}

describe('회의록을 쓰는 도중', () => {
  it.each([
    ['멈추기', (w: Awaited<ReturnType<typeof writing>>) => w.ai.stop('a')],
    ['앱 잠금', (w: Awaited<ReturnType<typeof writing>>) => w.lock()]
  ])('%s를 하면 연결을 끊고 더 보내지 않는다', async (_name, halt) => {
    const w = await writing()
    const stopped = expect(w.run).rejects.toMatchObject({ name: 'AbortError' })
    await halt(w)
    await stopped
    await vi.waitFor(() => expect(w.dropped).toHaveBeenCalled())
    expect(w.asked()).toBe(2)
  })
})
