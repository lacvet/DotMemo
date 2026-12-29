/** 주 프로세스가 엔진 프로세스를 켜고 끄는 것과, 조각의 통로. 프로세스는 가짜다 */
import { describe, expect, it, vi } from 'vitest'
import { type EngineChild, fakeEngine, type HearEvent, processEngine } from '../../../../src/main/tools/common/speech/engine'
import { type AudioPort, feed } from '../../../../src/main/speech/feed'
import type { Fed, Feed, Reply, Request } from '../../../../src/main/speech/protocol'
import type { Attempt } from '../../../../src/shared/net-guard'

function fake(answer: (request: Request, say: (reply: Reply) => void, die: () => void) => void) {
  const listeners: { message?: (reply: Reply) => void; exit?: (code: number) => void } = {}
  const seen = { forks: 0, kills: 0, requests: [] as string[], ports: [] as unknown[] }
  let die = (): void => {}
  const fork = (): EngineChild => {
    seen.forks++
    let gone = false
    die = (): void => {
      if (gone) return
      gone = true
      listeners.exit?.(1)
    }
    const end = die
    return {
      on: ((event: 'message' | 'exit', listener: never) => void (listeners[event] = listener)) as EngineChild['on'],
      postMessage: (request, ports) => {
        seen.requests.push(request.type)
        seen.ports.push(...(ports ?? []))
        queueMicrotask(() => answer(request, (reply) => listeners.message?.(reply), end))
      },
      kill: () => {
        seen.kills++
        queueMicrotask(end)
        return true
      }
    }
  }
  const blocked: Attempt[] = []
  return { engine: processEngine(fork, (a) => blocked.push(a)), seen, blocked, die: () => die(), say: (r: Reply) => listeners.message?.(r) }
}
const good = (request: Request, say: (reply: Reply) => void): void => {
  if (request.type === 'open') say({ type: 'opened' })
}
const word = { start: 0, end: 1, text: '회의' }
/** 숨은 창 쪽에서 본 통로 */
function port() {
  let listener: (e: { data: Feed }) => void = () => {}
  const sent: Fed[] = []
  const end: AudioPort = { on: (_e, l) => void (listener = l), postMessage: (m) => void sent.push(m), start: () => {} }
  return { end, sent, send: (data: Feed) => listener({ data }) }
}

describe('엔진 프로세스', () => {
  it('열고 통로를 넘기면 조각의 말이 차례로 온다', async () => {
    const { engine, seen, say } = fake(good)
    await engine.open('/m.gguf', 2, 'ko')
    const heard: HearEvent[] = []
    const p = port()
    engine.listen(p.end, (e) => heard.push(e))
    expect(seen).toMatchObject({ requests: ['open', 'listen'], ports: [p.end] })
    say({ type: 'start', from: 0, to: 27 })
    say({ type: 'words', from: 0, to: 27, words: [word], quiet: false, took: 3 })
    say({ type: 'end' })
    say({ type: 'failed', reason: 'engine', detail: '깨짐' })
    expect(heard).toEqual([
      { type: 'start', from: 0, to: 27 }, { type: 'piece', from: 0, to: 27, words: [word], quiet: false, took: 3 }, { type: 'end' }, { type: 'broke', detail: '깨짐' }
    ])
  })
  it('닫으면 바로 끝내고, 끝난 뒤의 말은 버린다', async () => {
    const { engine, seen, say } = fake(good)
    await engine.open('/m.gguf', 2, 'ko')
    const heard: HearEvent[] = []
    engine.listen(port().end, (e) => heard.push(e))
    const closed = engine.close()
    expect(seen.kills).toBe(1)
    say({ type: 'end' })
    await closed
    expect(heard).toEqual([])
    await engine.close()
    expect(seen.kills).toBe(1)
  })
  it('여는 중에 닫아도 끝내고, 열기는 실패한다', async () => {
    const { engine, seen } = fake(() => {})
    const opening = engine.open('/m.gguf', 2, 'ko')
    void engine.close()
    await expect(opening).rejects.toMatchObject({ reason: 'engine' })
    expect(seen.kills).toBe(1)
  })
  it('닫은 뒤에 다시 열면 새 프로세스다', async () => {
    const { engine, seen } = fake(good)
    await engine.open('/m.gguf', 2, 'ko')
    await engine.close()
    await engine.open('/m.gguf', 4, 'ko')
    expect(seen.forks).toBe(2)
  })
  it('열지 못하면 까닭을 알리고 프로세스를 끝낸다', async () => {
    const { engine, seen } = fake((_r, say) => say({ type: 'failed', reason: 'memory', detail: 'could not allocate memory' }))
    await expect(engine.open('/m.gguf', 2, 'ko')).rejects.toMatchObject({ reason: 'memory' })
    expect(seen.kills).toBe(1)
  })
  it('도중에 끝나면 듣는 쪽에 알린다', async () => {
    const { engine, die } = fake(good)
    await engine.open('/m.gguf', 2, 'ko')
    const heard: HearEvent[] = []
    engine.listen(port().end, (e) => heard.push(e))
    die()
    expect(heard).toEqual([{ type: 'broke', detail: 'the engine process ended (1)' }])
    engine.listen(port().end, (e) => heard.push(e))
    expect(heard).toHaveLength(2)
  })
  it('켜지자마자 끝나면 켜지 못한 것이다', async () => {
    const { engine } = fake((_r, _say, die) => die())
    await expect(engine.open('/m.gguf', 2, 'ko')).rejects.toMatchObject({ reason: 'engine' })
  })
  it('엔진 프로세스가 막은 것을 앱의 기록으로 넘긴다', async () => {
    const attempt: Attempt = { way: 'engine', host: 'system', port: null }
    const { engine, blocked } = fake((request, say) => {
      say({ type: 'blocked', attempt })
      good(request, say)
    })
    await engine.open('/m.gguf', 2, 'ko')
    expect(blocked).toEqual([attempt])
  })
})

describe('조각의 통로', () => {
  it('받은 차례대로 시작과 글을 알리고, 시작할 때 다음 것을 달라고 한다. 조용한 조각은 받아쓰지 않는다', async () => {
    const p = port()
    const said: Reply[] = []
    const transcribe = vi.fn(() => [word])
    feed(p.end, transcribe, (r) => said.push(r))
    p.send({ type: 'piece', from: 0, to: 27, pcm: new Float32Array(4) })
    p.send({ type: 'piece', from: 27, to: 55, pcm: null })
    p.send({ type: 'end' })
    await vi.waitFor(() => expect(said.at(-1)).toEqual({ type: 'end' }))
    expect(said.map((r) => r.type)).toEqual(['start', 'words', 'start', 'words', 'end'])
    expect(said[1]).toMatchObject({ from: 0, to: 27, words: [word], quiet: false })
    expect(said[3]).toMatchObject({ from: 27, words: [], quiet: true })
    expect(transcribe).toHaveBeenCalledTimes(1)
    expect(p.sent).toEqual([{ type: 'next' }, { type: 'next' }])
  })
  it('한 조각이 실패하면 알리고 그 뒤는 받지 않는다', async () => {
    const p = port()
    const said: Reply[] = []
    feed(p.end, () => {
      throw new Error('out of memory')
    }, (r) => said.push(r))
    p.send({ type: 'piece', from: 0, to: 27, pcm: new Float32Array(4) })
    p.send({ type: 'piece', from: 27, to: 55, pcm: new Float32Array(4) })
    await new Promise((r) => setTimeout(r, 20))
    expect(said).toEqual([{ type: 'start', from: 0, to: 27 }, { type: 'failed', reason: 'engine', detail: 'out of memory' }])
  })
  it('가짜 엔진도 같은 통로로 듣고, 닫은 뒤에는 말하지 않는다', async () => {
    const engine = fakeEngine(() => [word])
    await engine.open('', 2, 'ko')
    const p = port()
    const heard: HearEvent[] = []
    engine.listen(p.end, (e) => heard.push(e))
    p.send({ type: 'piece', from: 0, to: 27, pcm: new Float32Array(4) })
    await vi.waitFor(() => expect(heard).toHaveLength(2))
    await engine.close()
    p.send({ type: 'end' })
    await new Promise((r) => setTimeout(r, 10))
    expect(heard).toHaveLength(2)
  })
})
