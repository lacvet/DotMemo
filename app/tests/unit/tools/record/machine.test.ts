/** 녹화의 상태표. 갈 수 있는 길을 모두 따라가, 찍은 것이 사라지는 길이 없는지 본다 */
import { describe, expect, it } from 'vitest'
import { createActor, SimulatedClock } from 'xstate'
import { getShortestPaths, getSimplePaths } from 'xstate/graph'
import { type RecordEvent, recordMachine } from '../../../../src/renderer/src/features/tools/record/machine'

const WHY = '까닭'
const events: RecordEvent[] = [
  { type: 'START' }, { type: 'READY' }, { type: 'CANCEL' }, { type: 'PAUSE' }, { type: 'RESUME' }, { type: 'STOP' }, { type: 'SOURCE_LOST', why: WHY },
  { type: 'SOUND_LOST', why: WHY }, { type: 'DISK_LOW', why: WHY }, { type: 'BROKEN', why: WHY },
  { type: 'SAVED' }, { type: 'FAILED', why: WHY }, { type: 'RECOVER' }, { type: 'OPENED' }
]
/** 시계가 보내는 것까지 넣고, 세는 길과 세지 않는 길을 모두 본다 */
const all = [...events, { type: 'xstate.after.1000.record.count' } as unknown as RecordEvent]
const both = [true, false].map((wait) => recordMachine.provide({ guards: { wait: () => wait } }))
interface Run {
  log: string[]
  clock: SimulatedClock
  send: (...t: (RecordEvent['type'] | RecordEvent)[]) => string
  actor: ReturnType<typeof createActor<typeof recordMachine>>
}
function run(wait = true): Run {
  const log: string[] = []
  const clock = new SimulatedClock()
  const note = (name: string) => (): void => void log.push(name)
  const actor = createActor(recordMachine.provide({
    guards: { wait: () => wait },
    actions: { open: note('open'), release: note('release'), begin: note('begin'), pause: note('pause'), resume: note('resume'), finish: note('finish') }
  }), { clock })
  actor.start()
  return {
    log, clock, actor,
    send: (...all) => {
      for (const t of all) actor.send(typeof t === 'string' ? (events.find((e) => e.type === t)!) : t)
      return String(actor.getSnapshot().value)
    }
  }
}

describe('녹화의 상태표', () => {
  it('세 번 세고 찍는다. 세는 동안에는 아무것도 쓰지 않는다', () => {
    const r = run()
    expect(r.send('START', 'READY')).toBe('count')
    expect(r.actor.getSnapshot().context.left).toBe(3)
    r.clock.increment(1000)
    expect(r.actor.getSnapshot().context.left).toBe(2)
    r.clock.increment(1000)
    r.clock.increment(999)
    expect(r.log).toEqual(['open'])
    r.clock.increment(1)
    expect(r.actor.getSnapshot().value).toBe('live')
    expect(r.log).toEqual(['open', 'begin'])
  })
  it('앞서 만든 영상을 다시 열면 바로 끝 카드이고, 못 열면 까닭을 보인다', () => {
    const r = run()
    expect(r.send('OPENED')).toBe('done')
    expect(r.log).toEqual([])
    const bad = run()
    expect(bad.send('FAILED')).toBe('trouble')
    expect(bad.actor.getSnapshot().context).toMatchObject({ why: WHY, written: false })
  })
  it('기다리지 않기로 했으면 바로 찍는다', () => {
    expect(run(false).send('START', 'READY')).toBe('live')
  })
  it('멈췄다 이어 찍고, 멈춘 채로도 끝낼 수 있다', () => {
    const r = run(false)
    expect(r.send('START', 'READY', 'PAUSE', 'RESUME', 'PAUSE')).toBe('paused')
    expect(r.send('STOP')).toBe('finishing')
    expect(r.log).toEqual(['open', 'begin', 'pause', 'resume', 'pause', 'finish'])
    expect(r.send('SAVED')).toBe('done')
  })
  it('소리만 끊기면 계속 찍고, 화면이 끊기거나 자리가 모자라면 저장하고 까닭을 남긴다', () => {
    for (const type of ['SOURCE_LOST', 'DISK_LOW', 'BROKEN'] as const) {
      const r = run(false)
      expect(r.send('START', 'READY', 'SOUND_LOST')).toBe('live')
      expect(r.actor.getSnapshot().context.why).toBe(WHY)
      expect(r.send(type)).toBe('finishing')
      expect(r.actor.getSnapshot().context.why).toBe(WHY)
    }
  })
  it('마무리에 실패하면 다시 할 수 있다. 쓴 것이 없으면 다시 할 것도 없다', () => {
    const r = run(false)
    expect(r.send('START', 'READY', 'STOP', 'FAILED')).toBe('trouble')
    expect(r.send('RECOVER')).toBe('finishing')
    expect(r.send('SAVED')).toBe('done')
    const none = run()
    expect(none.send('START', 'FAILED')).toBe('trouble')
    expect(none.send('RECOVER')).toBe('trouble')
    expect(none.log).toEqual(['open', 'release'])
  })
  it('세다가 그만두면 연 것을 닫는다', () => {
    const r = run()
    expect(r.send('START', 'READY', 'CANCEL')).toBe('pick')
    expect(r.log).toEqual(['open', 'release'])
    r.clock.increment(5000)
    expect(r.actor.getSnapshot().value).toBe('pick')
  })
  it('찍기 시작한 뒤에는 처음으로 돌아가는 길이 없다. 저장하거나 까닭을 알린다', () => {
    const paths = both.flatMap((m) => getSimplePaths(m, { events: all, limit: 200_000 }))
    expect(paths.length).toBeGreaterThan(10)
    let looked = 0
    for (const p of paths) {
      const names = [...p.steps.map((x) => String(x.state.value)), String(p.state.value)]
      const from = names.findIndex((n) => n === 'live' || n === 'paused')
      if (from < 0) continue
      looked++
      expect(names.slice(from).filter((n) => !['live', 'paused', 'finishing', 'done', 'trouble'].includes(n))).toEqual([])
    }
    expect(looked).toBeGreaterThan(0)
  })
  it('찍는 중에는 연 것을 그냥 닫는(release) 길이 없고, 갇히는 상태도 없다', () => {
    const reached = new Set(both.flatMap((m) => getShortestPaths(m, { events: all }).map((p) => String(p.state.value))))
    expect([...reached].sort()).toEqual(['done', 'finishing', 'live', 'opening', 'paused', 'pick', 'trouble', 'count'].sort())
    for (const state of ['live', 'paused', 'finishing'] as const) {
      const text = JSON.stringify(recordMachine.config.states![state])
      expect(text).not.toContain('release')
      expect(text).not.toContain('CANCEL')
    }
  })
})
