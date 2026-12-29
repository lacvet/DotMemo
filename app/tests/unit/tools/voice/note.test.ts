/** 편집기의 핀과 앱의 표를 맞추는 일. 편집기는 시험이 대신하고 표는 진짜를 쓴다 */
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../../src/main/core'
import type { Laid, Lines, LineTrack, Pin, TrackEvents } from '../../../../src/renderer/src/lib/line-track'
import { keyOf } from '../../../../src/renderer/src/features/tools/voice/model'
import { NoteVoices } from '../../../../src/renderer/src/features/tools/voice/note'
import type { OwnVoiceMark, PlacedMark } from '../../../../src/shared/tools/voice'
import { digest } from '../../../../src/shared/voice-lines'
import { openCore } from '../../services/helpers'

/** 줄마다 핀이 어디 있는지만 아는 편집기 */
class Desk implements LineTrack {
  root = null as unknown as HTMLElement
  on!: TrackEvents
  laid: readonly Laid[] = []
  at = new Map<string, number | null>()
  body = 0
  dirty = false
  last: number | null = null
  stopped = 0
  start(on: TrackEvents): () => void {
    this.on = on
    return () => { this.stopped++ }
  }
  lay(body: number, pins: readonly Laid[]): boolean {
    if (body !== this.body) return false
    this.laid = pins
    this.at = new Map(pins.map((p) => [p.key, p.line === undefined || this.at.get(p.key) !== undefined ? (this.at.get(p.key) ?? null) : p.line]))
    return true
  }
  pin(p: Pin): boolean {
    if (this.last === null) return false
    this.at.set(p.key, this.last)
    return true
  }
  now = (): Lines | null => (this.dirty ? null : { body: this.body, at: new Map(this.at) })
  spots = (): [] => []
  text = (): null => null
  top = (): null => null
  /** 줄에 글을 적는다 */
  write(line: number): void {
    this.dirty = true
    this.last = line
    const pin = this.on.wrote(![...this.at].some(([k, l]) => l === line && k.endsWith('line')))
    if (pin) this.at.set(pin.key, line)
  }
}
interface Table {
  core: Core
  entry: string
  voice: string
  desk: Desk
  note: NoteVoices
  /** place가 불린 때의 것 */
  sent: { known: PlacedMark[]; fresh: PlacedMark[] }[]
  state: { now: number; clock: number; at: { voice: string; at: number } | null; hold: Promise<void> | null; fail: boolean; failed: number }
  save(content: string): void
  marks(): [string, number, number | null][]
}
const START = '- 하나\n- 둘\n- 셋'
async function table(marks: { at: number; line: number; kind?: 'line' | 'flag' }[] = []): Promise<Table> {
  const core = await openCore()
  const entry = core.entries.create({ title: '회의', content: START }).id
  const voice = '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed'
  core.voices.start({ id: voice, entryId: entry, fileName: 'voice_20260101_090000_1b9d6bcd.m4a', startedAt: 1 })
  core.voices.place(entry, digest(START), [], marks.map((m) => ({ voice, at: m.at, line: m.line, kind: m.kind ?? 'line' })))
  const state: Table['state'] = { now: 0, clock: 0, at: { voice, at: 1000 }, hold: null, fail: false, failed: 0 }
  const sent: Table['sent'] = []
  const desk = new Desk()
  desk.body = digest(START)
  const own = (): OwnVoiceMark[] => core.voices.marks(entry)
  const note = new NoteVoices(entry, {
    api: {
      list: async () => ({ voices: [], marks: own(), body: core.voices.body(entry) }),
      place: async (id, body, known, fresh) => {
        sent.push({ known, fresh })
        await state.hold
        if (state.fail) throw new Error('쓸 수 없습니다')
        return core.voices.place(id, body, known, fresh) ? own() : null
      }
    },
    stamp: () => state.at, clock: () => state.clock, failed: () => { state.failed++ }
  })
  const save = (content: string): void => {
    core.entries.update(entry, { content })
    desk.body = digest(content)
    desk.dirty = false
    desk.on.saved(desk.now()!)
  }
  await note.refresh()
  note.follow(desk)
  return { core, entry, voice, desk, note, sent, state, save, marks: () => own().map((m) => [m.kind, m.at, m.line]) }
}
const settled = (): Promise<void> => new Promise((r) => { setTimeout(r, 20) })

describe('줄의 시각을 맞춘다', () => {
  it('적은 줄에 시각이 붙고, 저장할 때 표에 적힌다. 같은 줄을 더 적어도 하나다', async () => {
    const t = await table()
    t.desk.write(1)
    t.desk.write(1)
    expect(t.note.all).toHaveLength(1)
    expect(t.marks()).toEqual([])
    t.save('- 하나\n- 둘이다\n- 셋')
    await settled()
    expect(t.marks()).toEqual([['line', 1000, 1]])
    expect(t.note.marks).toHaveLength(1)
    t.save('- 하나\n- 둘이다.\n- 셋')
    await settled()
    expect(t.sent.at(-1)).toMatchObject({ fresh: [], known: [{ line: 1 }] })
  })
  it('같은 때에 두 줄을 적으면 1ms씩 띄운다. 녹음도 듣기도 아니면 붙이지 않는다', async () => {
    const t = await table([{ at: 1000, line: 0 }])
    t.desk.write(1)
    t.desk.write(2)
    t.save('- 하나\n- 둘!\n- 셋!')
    await settled()
    expect(t.marks()).toEqual([['line', 1000, 0], ['line', 1001, 1], ['line', 1002, 2]])
    t.state.at = null
    const u = t.sent.length
    t.desk.write(0)
    expect(t.note.all).toHaveLength(3)
    expect(t.sent).toHaveLength(u)
  })
  it('저장하는 사이에 또 저장하면 앞의 것이 끝난 뒤 마지막 것만 보낸다', async () => {
    const t = await table()
    let go = (): void => {}
    t.state.hold = new Promise((r) => { go = r })
    t.desk.write(0)
    t.save('- 하나!\n- 둘\n- 셋')
    t.state.at = { voice: t.voice, at: 5000 }
    t.desk.write(1)
    t.save('- 하나!\n- 둘!\n- 셋')
    t.save('- 하나!\n- 둘!!\n- 셋')
    await settled()
    expect(t.sent).toHaveLength(1)
    t.state.hold = null
    go()
    await settled()
    expect(t.sent).toHaveLength(2)
    expect(t.marks()).toEqual([['line', 1000, 0], ['line', 5000, 1]])
  })
  it('적지 못하면 다음에 저장할 때 다시 보낸다', async () => {
    const t = await table()
    t.state.fail = true
    t.desk.write(0)
    t.save('- 하나!\n- 둘\n- 셋')
    await settled()
    expect([t.state.failed, t.marks()]).toEqual([1, []])
    t.state.fail = false
    t.save('- 하나!!\n- 둘\n- 셋')
    await settled()
    expect(t.marks()).toEqual([['line', 1000, 0]])
  })
  it('화면이 사라져도 마지막 저장까지 따라간다', async () => {
    const t = await table()
    t.desk.write(2)
    t.note.close()
    await settled()
    expect(t.desk.stopped).toBe(0)
    t.save('- 하나\n- 둘\n- 셋!')
    await settled()
    expect(t.marks()).toEqual([['line', 1000, 2]])
    expect(t.desk.stopped).toBe(1)
  })
  it('적은 것이 없으면 사라질 때 바로 놓는다', async () => {
    const t = await table([{ at: 1, line: 0 }])
    t.note.close()
    expect(t.desk.stopped).toBe(1)
    expect(t.sent).toEqual([])
  })
})

describe('표시와 다른 창', () => {
  it('표시는 방금 적은 줄에 붙고, 오래전에 적었으면 어느 줄에도 붙지 않는다', async () => {
    const t = await table()
    t.desk.write(1)
    t.save('- 하나\n- 둘!\n- 셋')
    await settled()
    t.core.voices.flag(t.voice, 2000)
    t.note.flagged(t.voice, [2000])
    await settled()
    expect(t.marks()).toEqual([['line', 1000, 1], ['flag', 2000, 1]])
    t.state.clock = 100_000
    t.core.voices.flag(t.voice, 9000)
    t.note.flagged(t.voice, [2000, 9000])
    await settled()
    expect(t.marks().at(-1)).toEqual(['flag', 9000, null])
    expect(t.note.marks.filter((m) => m.kind === 'flag')).toHaveLength(2)
    t.note.flagged(t.voice, [9000])
    expect(t.note.marks.filter((m) => m.kind === 'flag').map((m) => m.at)).toEqual([9000])
  })
  it('다른 창이 적은 시각을 받는다. 받기 전에 읽기 시작한 목록은 버린다', async () => {
    const t = await table()
    const reading = t.note.refresh()
    t.core.voices.place(t.entry, digest(START), [], [{ voice: t.voice, at: 7000, line: 2, kind: 'line' }])
    const marks = t.core.voices.marks(t.entry)
    t.note.take(digest(START), marks)
    await reading
    expect(t.note.marks.map(keyOf)).toEqual([`${t.voice} 7000 line`])
    expect(t.desk.laid.map((p) => p.line)).toEqual([2])
  })
})
