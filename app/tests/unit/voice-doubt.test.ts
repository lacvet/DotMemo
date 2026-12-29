/** 시각이 다른 줄이나 다른 녹음에 붙을 뻔한 길. 알 수 없으면 비우고, 시각 때문에 본문을 저장하지 못하는 일은 없어야 한다 */
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { Core } from '../../src/main/core'
import { mergeEntries, undoMerge } from '../../src/main/repos/merge-entries'
import type { VoiceRow } from '../../src/main/repos/voice'
import { digest, hashOf, linesOf, type VoiceMark } from '../../src/shared/voice-lines'
import { openCore, service, tempDir } from './services/helpers'
import { BODY, linesAt, record, save, textAt, voiced } from './voice-helpers'

/** 새 표를 모르는 버전에서 고친다 */
const oldEdit = (c: Core, entry: string, content: string): void => void c.db.run('UPDATE entries SET content = ? WHERE id = ?', [content, entry])
const bytes = (s: string): Buffer => Buffer.from(s)
const tagOf = (entry: string, attachmentId: string, fileName: string): Omit<VoiceRow, 'id' | 'state'> & { attachmentId: string } => ({ entryId: entry, attachmentId, fileName, startedAt: 1000, duration: 60_000, levels: null })

describe('앞 본문을 모를 때', () => {
  it('되풀이되던 줄이 하나만 남아도 그 줄이라고 하지 않는다', async () => {
    const c = await openCore()
    const { entry } = voiced(c, '- 확인\n- 가격\n- 확인\n- 끝', [0, 1])
    oldEdit(c, entry, '- 가격\n- 확인\n- 끝')
    expect(linesAt(c, entry)).toEqual([null, 0])
    save(c, entry, '- 가격\n- 확인\n- 끝맺음')
    expect(linesAt(c, entry)).toEqual([null, 0])
  })
  it('다른 녹음의 짐작이 이 컴퓨터의 시각을 지우지 않는다', async () => {
    const c = await openCore()
    const { entry, voice } = voiced(c, '- 가격\n- 일정', [0, 1])
    const other = c.attachments.addBytes(entry, bytes('다른 소리'), 'voice_0.m4a', 'audio/mp4')
    // 다른 컴퓨터에서 더 먼저 녹음한 것의 시각이 같은 줄을 가리킨다
    const marks: VoiceMark[] = [{ at: 500, kind: 'line', line: 5, hash: hashOf('- 일정') }]
    expect(c.voices.adopt({ ...tagOf(entry, other.id, 'voice_0.m4a'), startedAt: 1 }, 12345, marks)).toBe(true)
    save(c, entry, '새 줄\n- 가격\n- 일정')
    expect(c.voices.marks(entry).filter((m) => m.voice === voice).map((m) => m.line)).toEqual([1, 2])
    expect(c.voices.marks(entry).find((m) => m.voice !== voice)!.line).toBe(2)
  })
})

describe('화면이 아는 줄', () => {
  it('짐작으로 붙은 다른 시각이 화면이 아는 시각을 밀어내지 못한다', async () => {
    const c = await openCore()
    const { entry, voice } = voiced(c, '- 가격\n- 일정\n끝', [0, 1])
    save(c, entry, '- 일정\n끝')
    expect(linesAt(c, entry)).toEqual([null, 0])
    // 둘째 줄을 '가격'으로 고쳤다. 화면은 그 줄의 시각을 안다. 글만 보면 지웠던 첫 줄이 돌아온 것 같다
    oldEdit(c, entry, '- 가격\n끝')
    expect(linesAt(c, entry)).toEqual([0, null])
    const known = [{ voice, at: 1000, kind: 'line' as const, line: null }, { voice, at: 2000, kind: 'line' as const, line: 0 }]
    expect(c.voices.place(entry, digest('- 가격\n끝'), known, [])).toBe(true)
    expect(linesAt(c, entry)).toEqual([null, 0])
  })
  it('같은 것을 두 번 보내도 표시가 늘지 않는다', async () => {
    const c = await openCore()
    const { entry, voice } = voiced(c)
    const fresh = [{ voice, at: 777, kind: 'flag' as const, line: 2 }, { voice, at: 800, kind: 'line' as const, line: 4 }]
    c.voices.place(entry, digest(BODY), [], fresh)
    const was = c.voices.marks(entry)
    c.voices.place(entry, digest(BODY), [], fresh)
    expect(c.voices.marks(entry)).toEqual(was)
  })
})

describe('녹음의 소리', () => {
  const sounds = (c: Core, entry: string): (string | null)[] => c.voices.list(entry).map((v) => c.voices.sound(v))
  it('이름이 같은 두 녹음에서 하나의 소리를 지워도 다른 녹음의 소리를 주지 않는다', async () => {
    const c = await openCore()
    const [a, b] = [voiced(c, '가\n나', [0, 1]), voiced(c, '다\n라', [0, 1], 'voice_1.m4a', 9000)]
    mergeEntries(c, [a.entry, b.entry])
    const [first, second] = sounds(c, a.entry)
    expect(first).not.toBe(second)
    c.attachments.remove(second!)
    expect(sounds(c, a.entry)).toEqual([first, null])
  })
  it('지우고 되찾으면 이름으로 다시 잇는다. 그사이 같은 이름의 파일이 둘이 되면 잇지 않는다', async () => {
    const c = await openCore()
    const { entry } = voiced(c)
    const undo = c.attachments.remove(sounds(c, entry)[0]!)!
    expect(sounds(c, entry)).toEqual([null])
    const again = c.attachments.addBytes(entry, bytes('되찾은 소리'), 'voice_1_1.m4a', 'audio/mp4')
    expect(sounds(c, entry)).toEqual([again.id])
    c.attachments.addBytes(entry, bytes('또 다른 소리'), 'voice_1.m4a', 'audio/mp4')
    expect(sounds(c, entry)).toEqual([null])
    expect(undo).not.toBeNull()
  })
  it('이름만 같은 다른 녹음의 시각도 채운다', async () => {
    const c = await openCore()
    const { entry } = voiced(c)
    const b = voiced(c, '다른 회의', [0], 'voice_2.m4a', 9000)
    mergeEntries(c, [entry, b.entry])
    const same = c.attachments.addBytes(entry, bytes('다른 소리'), 'voice_1.m4a', 'audio/mp4')
    c.db.run('UPDATE attachments SET file_name = ? WHERE id = ?', ['voice_1.m4a', same.id])
    expect(c.voices.adopt(tagOf(entry, same.id, 'voice_1.m4a'), 1, [])).toBe(true)
    expect(c.voices.adopt(tagOf(entry, same.id, 'voice_1.m4a'), 1, [])).toBe(false)
    // 다른 프로그램에서 고쳐 id가 바뀐 것은 같은 녹음이다
    const old = c.voices.list(entry).find((v) => v.fileName === 'voice_2.m4a')!
    c.db.run('UPDATE attachments SET id = ? WHERE id = ?', ['새-id', old.attachmentId])
    expect(c.voices.adopt(tagOf(entry, '새-id', 'voice_2.m4a'), 1, [])).toBe(false)
  })
})

describe('시각을 옮기다 오류가 나도', () => {
  it('본문은 저장되고, 시각은 하나뿐인 글로 다시 맞춘다', async () => {
    const c = await openCore()
    const { entry } = voiced(c)
    const run = c.db.run.bind(c.db)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const spy = vi.spyOn(c.db, 'run').mockImplementation((sql, params) => {
      if (sql.startsWith('UPDATE v5_voice_marks')) throw new Error('시각을 적지 못함')
      return run(sql, params)
    })
    save(c, entry, `새 줄\n${BODY}`)
    spy.mockRestore()
    expect(log).toHaveBeenCalledOnce()
    log.mockRestore()
    expect(c.entries.require(entry).content).toBe(`새 줄\n${BODY}`)
    expect(c.db.all('SELECT line FROM v5_voice_marks').map((r) => r['line'])).toEqual([2, 3, 5])
    expect(linesAt(c, entry)).toEqual([3, 4, 6])
  })
  it('소리 파일에 적힌 말이 되지 않는 시각은 버린다', async () => {
    const c = await openCore()
    const entry = c.entries.create({ content: BODY }).id
    const a = c.attachments.addBytes(entry, bytes('소리'), 'voice_1.m4a', 'audio/mp4')
    const bad = [{ line: -1 }, { line: 1.5 }, { hash: Number.NaN }, { at: -3 }, { kind: '이상한 것' }].map((b) => ({ at: 1, kind: 'line', line: 2, hash: null, ...b }) as VoiceMark)
    expect(c.voices.adopt(tagOf(entry, a.id, a.fileName), digest(BODY), [...bad, { at: 9, kind: 'line', line: 2, hash: null }])).toBe(true)
    expect(linesAt(c, entry)).toEqual([2])
  })
})

describe('다른 기록의 제목을 바꿀 때', () => {
  it('링크가 고쳐진 줄의 시각이 떨어지지 않는다', async () => {
    const c = await openCore()
    const { entry } = voiced(c, '- [[가]]\n- [[가]] 확인\n- [[나]]', [0, 1, 2])
    c.renameReferences('가', '아주 길고 전혀 다른 이름의 기록')
    expect(c.entries.require(entry).content).toContain('아주 길고')
    expect(linesAt(c, entry)).toEqual([0, 1, 2])
  })
})

describe('기록 합치기', () => {
  it('글이 없는 줄에 붙은 표시는 남의 줄로 가지 않는다', async () => {
    const c = await openCore()
    const a = voiced(c, '하나\n둘', [0, 1])
    const b = c.entries.create({ title: '', content: '\n\n' }).id
    const voice = record(c, b, [], 'voice_2.m4a', 9000)
    c.voices.place(b, digest('\n\n'), [], [{ voice, at: 5, kind: 'flag', line: 1 }])
    const u = mergeEntries(c, [a.entry, b])
    expect(c.voices.marks(a.entry).filter((m) => m.kind === 'flag').map((m) => m.line)).toEqual([null])
    undoMerge(c, u)
    expect(linesAt(c, a.entry)).toEqual([0, 1])
  })
})

describe('들여오기', () => {
  it('백업에서 골라 되살리면 녹음과 시각이 새 첨부를 가리키며 함께 온다', async () => {
    const c = await openCore()
    const { entry, voice } = voiced(c)
    const kept = voiced(c, '- 가격\n- 확인\n- 확인', [0, 1, 2], 'voice_2.m4a')
    const s = service(c)
    const zip = join(tempDir(), '백업.zip')
    await s.create(zip)
    const marks = c.voices.marks(entry)
    c.entries.remove([entry])
    c.purge([entry])
    c.entries.update(kept.entry, { content: '다르게 고침' })
    await s.entries(zip)
    await s.restoreEntries(zip, [entry, kept.entry])
    expect(c.voices.marks(entry)).toEqual(marks)
    const [v] = c.voices.list(entry)
    expect(v!.id).toBe(voice)
    expect(c.attachments.get(c.voices.sound(v!)!)).toMatchObject({ entryId: entry, fileName: 'voice_1.m4a' })
    // 고친 기록은 사본으로 온다. 녹음도 따로 한 벌이다
    const copy = c.entries.list().find((e) => e.title.includes('백업'))!.id
    expect(textAt(c, copy)).toEqual(['- 가격', '- 확인', '- 확인'])
    expect(c.voices.list(copy)[0]!.id).not.toBe(kept.voice)
    expect(c.voices.list(kept.entry)).toHaveLength(1)
  })
  it('다른 폴더의 자료를 합치면 녹음도 온다. 지금 있는 기록의 녹음은 그대로다', async () => {
    const from = await openCore()
    const x = voiced(from)
    const c = await openCore()
    const mine = voiced(c, '- 내 기록', [0])
    const r = await service(c).importLegacy(from.paths.dataDir, 'merge')
    expect(r.entries).toBeGreaterThan(0)
    expect(textAt(c, x.entry)).toEqual(textAt(from, x.entry))
    expect(c.attachments.get(c.voices.sound(c.voices.list(x.entry)[0]!)!)?.fileName).toBe('voice_1.m4a')
    expect(linesAt(c, mine.entry)).toEqual([0])
    const was = c.db.all('SELECT * FROM v5_voice_marks ORDER BY voice_id, at_ms')
    await service(c).importLegacy(from.paths.dataDir, 'merge')
    expect(c.db.all('SELECT * FROM v5_voice_marks ORDER BY voice_id, at_ms')).toEqual(was)
  })
  it('녹음하던 중에 만든 자료의 끝나지 않은 녹음은 가져오지 않는다', async () => {
    const from = await openCore()
    const id = from.entries.create({ title: '회의', content: '하나' }).id
    from.voices.start({ id: 'v', entryId: id, fileName: 'voice.m4a', startedAt: 1 })
    const c = await openCore()
    await service(c).importLegacy(from.paths.dataDir, 'merge')
    expect(c.entries.get(id)).not.toBeNull()
    expect(c.voices.list(id)).toEqual([])
    expect(linesOf(c.entries.require(id).content)).toHaveLength(1)
  })
})
