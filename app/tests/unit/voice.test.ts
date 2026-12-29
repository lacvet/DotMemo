/** 녹음의 시각이 DB에서 본문을 따라가는지. 본문은 한 글자도 달라지면 안 된다 */
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it, vi } from 'vitest'
import type { Core } from '../../src/main/core'
import { migrate } from '../../src/main/db/migrate'
import { Sqlite } from '../../src/main/db/sqlite'
import { mergeEntries, undoMerge } from '../../src/main/repos/merge-entries'
import { applyReplace, undoReplace } from '../../src/main/repos/replace'
import type { OwnMark, Placed } from '../../src/main/repos/voice'
import { digest, linesOf } from '../../src/shared/voice-lines'
import { openCore, service, tempDir } from './services/helpers'
import { join } from 'node:path'
import { attach, settle as syncAll, team } from './sync/team'
import { BODY, linesAt, save, textAt, voiced } from './voice-helpers'

describe('본문을 쓰는 길', () => {
  it('편집기의 저장, 할 일, 되돌리기, 버전 되살리기를 모두 따라간다', async () => {
    const c = await openCore()
    const { entry } = voiced(c, BODY.replace('- 일정 확인', '- [ ] 일정 확인 >2026-12-05'))
    save(c, entry, `새 줄\n${c.entries.require(entry).content}`)
    expect(linesAt(c, entry)).toEqual([3, 4, 6])
    c.toggleTask(c.tasks.list({}).find((t) => t.text.includes('일정'))!.id, true)
    expect(textAt(c, entry)[1]).toMatch(/^- \[x\] 일정 확인/)
    const was = c.entries.require(entry).content
    save(c, entry, was.replace('- 담당자 정하기\n', ''))
    expect(linesAt(c, entry)).toEqual([3, 4, null])
    c.entries.update(entry, { content: was })
    expect(textAt(c, entry)).toEqual(['- 가격 협상은 다음 주', expect.stringContaining('일정 확인'), '- 담당자 정하기'])
  })
  it('여러 기록에서 모두 바꾸고 되돌려도 제 줄에 남는다', async () => {
    const c = await openCore()
    const { entry } = voiced(c, '- 확인\n- 확인\n- 네\n- 확인', [0, 1, 3])
    const q = { find: '확인', replace: '점검', matchCase: false, wholeWord: false, titles: false, projectId: null }
    const r = await applyReplace(c, q, [entry])
    expect(c.entries.require(entry).content).toBe('- 점검\n- 점검\n- 네\n- 점검')
    expect(linesAt(c, entry)).toEqual([0, 1, 3])
    await undoReplace(c, r.undo)
    expect(c.entries.require(entry).content).toBe('- 확인\n- 확인\n- 네\n- 확인')
    expect(linesAt(c, entry)).toEqual([0, 1, 3])
  })
  it('시각을 적어도 본문, 고친 때, 검색 색인은 그대로다', async () => {
    const c = await openCore()
    const { entry, voice } = voiced(c)
    const read = (): unknown => c.db.get('SELECT content, updated_at, word_count FROM entries WHERE id = ?', [entry])
    const was = read()
    c.voices.place(entry, digest(BODY), [], [{ voice, at: 9, kind: 'line', line: 4 }, { voice, at: 9, kind: 'flag', line: 4 }])
    c.voices.flag(voice, 77)
    c.voices.grow(voice, 5, new Uint8Array(50))
    expect(read()).toEqual(was)
  })
  it('녹음이 없는 기록은 저장할 때 한 번만 더 찾아본다', async () => {
    const c = await openCore()
    const { id } = c.entries.create({ content: BODY })
    const [all, run] = [vi.spyOn(c.db, 'all'), vi.spyOn(c.db, 'run')]
    save(c, id, `${BODY}\n끝`)
    expect(all.mock.calls.filter(([q]) => q.includes('v5_voice'))).toHaveLength(1)
    expect(run.mock.calls.filter(([q]) => q.includes('v5_voice'))).toHaveLength(0)
  })
  it('본문을 저장하지 못하면 시각도 그대로다', async () => {
    const c = await openCore()
    const { entry } = voiced(c)
    expect(() => c.bulk(() => { c.entries.update(entry, { content: `위\n${BODY}` }); throw new Error('저장 실패') })).toThrow('저장 실패')
    expect(linesAt(c, entry)).toEqual([2, 3, 5])
  })
})

describe('화면이 알려 준 줄', () => {
  const placed = (m: OwnMark, line = m.line): Placed => ({ voice: m.voice, at: m.at, kind: m.kind, line })
  it('되풀이되는 줄도 화면이 알려 주면 되찾는다', async () => {
    const c = await openCore()
    const { entry, voice } = voiced(c, '- 확인\n- 확인\n끝', [0, 1])
    save(c, entry, '- 확인\n끝')
    expect(linesAt(c, entry)).toEqual([null, null])
    const marks = c.voices.marks(entry)
    expect(c.voices.place(entry, digest('- 확인\n끝'), [placed(marks[0]!), placed(marks[1]!, 0)], [])).toBe(true)
    expect(c.voices.marks(entry)).toMatchObject([{ voice, at: 1000, line: null }, { voice, at: 2000, line: 0 }])
  })
  it('그사이 본문이 바뀌었으면 적지 않는다', async () => {
    const c = await openCore()
    const { entry, voice } = voiced(c)
    expect(c.voices.place(entry, digest('다른 본문'), [], [{ voice, at: 1, kind: 'line', line: 0 }])).toBe(false)
    expect(c.voices.marks(entry)).toHaveLength(3)
  })
  it('이미 시각이 있는 줄과 빈 줄에는 새로 적지 않고, 말이 되지 않는 값은 버린다', async () => {
    const c = await openCore()
    const { entry, voice } = voiced(c)
    const was = c.voices.marks(entry)
    const bad = [{ line: 2 }, { line: 1 }, { line: 99 }, { line: -1 }, { line: 1.5 }, { at: -5 }, { at: Number.NaN }, { voice: '없는 녹음' }, { kind: '이상한 것' }]
    c.voices.place(entry, digest(BODY), was.map((m) => placed(m)), bad.map((b) => ({ voice, at: 50, kind: 'line', line: 0, ...b }) as Placed))
    expect(c.voices.marks(entry)).toEqual(was)
  })
  it('지웠던 글을 새로 쓴 것이면 다시 붙었던 옛 시각이 비킨다', async () => {
    const c = await openCore()
    const { entry, voice } = voiced(c)
    save(c, entry, BODY.replace('- 담당자 정하기\n', ''))
    const dots = c.voices.marks(entry).map((m) => placed(m))
    // 사람이 한참 뒤에 같은 글을 다시 적었다. 글만 봐서는 되돌린 것과 같다
    save(c, entry, `${BODY.replace('- 담당자 정하기\n', '')}- 담당자 정하기`)
    expect(linesAt(c, entry)[2]).toBe(6)
    const now = c.entries.require(entry).content
    c.voices.place(entry, digest(now), dots, [{ voice, at: 40_000, kind: 'line', line: 6 }])
    expect(c.voices.marks(entry).map((m) => [m.at, m.line])).toEqual([[3000, 2], [4000, 3], [6000, null], [40_000, 6]])
  })
  it('같은 때의 표시는 1ms 뒤에 둔다', async () => {
    const c = await openCore()
    const { voice, entry } = voiced(c)
    c.voices.flag(voice, 500)
    c.voices.flag(voice, 500)
    expect(c.voices.marks(entry).filter((m) => m.kind === 'flag').map((m) => m.at)).toEqual([500, 501])
    c.voices.unflag(voice, 500)
    expect(c.voices.marks(entry).filter((m) => m.kind === 'flag').map((m) => m.at)).toEqual([501])
  })
})

describe('예전 버전', () => {
  /** 새 표를 모르는 버전에서 고친다 */
  const oldEdit = (c: Core, entry: string, content: string): void => {
    const db = new DatabaseSync(c.paths.db)
    db.prepare('UPDATE entries SET content = ? WHERE id = ?').run(content, entry)
    db.close()
  }
  it('5.19.0에서 고치고 돌아와도 하나뿐인 글은 제 줄에 붙고, 되풀이되는 글은 비운다', async () => {
    const c = await openCore()
    const { entry } = voiced(c, BODY, [2, 3, 4, 5])
    const next = `위에 더한 줄\n${BODY}`
    oldEdit(c, entry, next)
    expect(linesAt(c, entry)).toEqual([3, 4, null, 6])
    // 보기만 하고 적지는 않는다
    expect(c.db.all('SELECT line FROM v5_voice_marks').map((r) => r['line'])).toEqual([2, 3, 4, 5])
    // 여기서 이어 고치면 그때 적는다
    save(c, entry, `맨 위\n${next}`)
    expect(c.db.all('SELECT line FROM v5_voice_marks').map((r) => r['line'])).toEqual([4, 5, null, 7])
  })
  it('표는 여러 번 만들어도 그대로이고, 예전 표와 값은 바뀌지 않는다', async () => {
    const c = await openCore()
    voiced(c)
    const all = (): unknown => c.db.all("SELECT name, sql FROM sqlite_master WHERE name NOT LIKE '%_fts%' ORDER BY name")
    const was = all()
    const rows = c.db.all('SELECT * FROM v5_voice_marks')
    migrate(c.db)
    migrate(c.db)
    expect(all()).toEqual(was)
    expect(c.db.all('SELECT * FROM v5_voice_marks')).toEqual(rows)
  })
  it('영구 삭제하면 새 표를 모르는 버전에서도 시각이 함께 사라진다', async () => {
    const c = await openCore()
    const { entry } = voiced(c)
    const db = new Sqlite(c.paths.db)
    db.exec('PRAGMA foreign_keys = ON')
    db.run('DELETE FROM entries WHERE id = ?', [entry])
    db.close()
    expect(c.db.get('SELECT (SELECT COUNT(*) FROM v5_voice) + (SELECT COUNT(*) FROM v5_voice_marks) AS n')).toEqual({ n: 0 })
  })
})

describe('백업', () => {
  it('되살리면 녹음과 시각, 소리 파일이 그대로 돌아온다', async () => {
    const c = await openCore()
    const { entry, voice } = voiced(c)
    c.voices.grow(voice, 60_000, Uint8Array.from([1, 2, 3]))
    const [rows, marks] = [c.voices.list(entry), c.voices.marks(entry)]
    const out = join(tempDir(), '백업.zip')
    await service(c).create(out)
    c.entries.remove([entry])
    c.purge([entry])
    expect(c.voices.list(entry)).toEqual([])
    await service(c).restore(out)
    expect(c.voices.list(entry)).toEqual(rows)
    expect(c.voices.marks(entry)).toEqual(marks)
    expect(c.attachments.resolvePath('voice_1.m4a', entry)).not.toBeNull()
  })
})

describe('기록 합치기', () => {
  it('녹음을 새로 이은 자리로 옮기고, 되돌리면 처음대로 돌아온다', async () => {
    const c = await openCore()
    const a = voiced(c, '- 확인\n가격\n- 확인', [0, 1, 2])
    const b = voiced(c, '# 다른 회의\n- 확인\n일정\n- 확인', [1, 2, 3], 'voice_2.m4a', 5000)
    const [wasA, wasB] = [c.voices.marks(a.entry), c.voices.marks(b.entry)]
    const u = mergeEntries(c, [a.entry, b.entry])
    const lines = linesOf(c.entries.require(a.entry).content)
    expect(c.voices.list(a.entry)).toHaveLength(2)
    const marks = c.voices.marks(a.entry)
    expect(marks.map((m) => lines[m.line!])).toEqual(['- 확인', '가격', '- 확인', '- 확인', '일정', '- 확인'])
    expect(marks.map((m) => m.line)).toEqual([0, 1, 2, ...[1, 2, 3].map((n) => n + lines.indexOf('# 다른 회의'))])
    // 새 녹음은 새 첨부를 가리킨다. 원래 기록의 것은 그대로다
    expect(c.voices.list(a.entry).map((v) => c.attachments.get(c.voices.sound(v)!)?.entryId)).toEqual([a.entry, a.entry])
    expect(c.voices.marks(b.entry)).toEqual(wasB)
    undoMerge(c, u)
    expect(c.voices.marks(a.entry)).toEqual(wasA)
    expect(c.voices.list(a.entry).map((v) => v.id)).toEqual([a.voice])
    expect(c.voices.marks(b.entry)).toEqual(wasB)
  })
  it('녹음하는 중이거나 소리를 아직 옮기지 못한 기록은 합치지 않는다', async () => {
    const c = await openCore()
    const a = c.entries.create({ title: '가', content: '하나' }).id
    const b = c.entries.create({ title: '나', content: '둘' }).id
    c.voices.start({ id: 'v', entryId: b, fileName: 'voice.m4a', startedAt: 1 })
    expect(() => mergeEntries(c, [a, b])).toThrow('끝나지 않은 녹음')
    c.voices.done('v', 'voice.m4a', 1000)
    expect(() => mergeEntries(c, [a, b])).toThrow('끝나지 않은 녹음')
    expect(c.entries.require(b).deletedAt).toBeNull()
  })
})

describe('여러 컴퓨터', () => {
  const tag = (c: Core, entry: string): Parameters<Core['voices']['adopt']> => {
    const [v] = c.voices.list(entry)
    const [a] = c.attachments.list(entry)
    return [{ entryId: entry, attachmentId: a!.id, fileName: a!.fileName, startedAt: v?.startedAt ?? 1000, duration: 60_000, levels: null }, 0, []]
  }
  it('새 표는 가지 않고, 첨부의 태그로 채운다. 녹음한 컴퓨터의 것은 덮지 않는다', async () => {
    const [a, b] = await team(['a', 'b'])
    const { entry } = voiced(a!.core)
    const marks = a!.core.voices.marks(entry)
    await syncAll(a!, b!)
    expect(b!.core.entries.require(entry).content).toBe(BODY)
    expect(b!.core.voices.list(entry)).toEqual([])
    const [v] = tag(b!.core, entry)
    expect(b!.core.voices.adopt(v, digest(BODY), marks)).toBe(true)
    expect(b!.core.voices.adopt(v, digest(BODY), marks)).toBe(false)
    expect(linesAt(b!.core, entry)).toEqual([2, 3, 5])
    expect(a!.core.voices.adopt(tag(a!.core, entry)[0], digest(BODY), [])).toBe(false)
    expect(a!.core.voices.marks(entry)).toEqual(marks)
  })
  it('본문이 시각보다 늦게 오거나 먼저 오거나, 그사이 고쳐졌어도 엉뚱한 줄에 붙지 않는다', async () => {
    const newer = `위에 더한 줄\n${BODY}`
    const marks = async (body: string): Promise<{ core: Core; entry: string; adopt: () => void; got: (content: string) => void }> => {
      const core = await openCore()
      const src = voiced(await openCore(), newer, [3, 4, 5, 6])
      const entry = core.entries.create({ content: body }).id
      const id = attach({ core } as Parameters<typeof attach>[0], entry, '소리', 'voice_1.m4a')
      const list = [3, 4, 5, 6].map((line) => ({ at: line * 1000, kind: 'line' as const, line, hash: null as number | null }))
      const { hashOf } = await import('../../src/shared/voice-lines')
      for (const m of list) m.hash = hashOf(linesOf(newer)[m.line])
      return {
        core, entry: src.entry && entry,
        adopt: () => void core.voices.adopt({ entryId: entry, attachmentId: id, fileName: 'voice_1.m4a', startedAt: 1, duration: 1, levels: null }, digest(newer), list),
        got: (content) => {
          const before = core.entries.require(entry).content
          core.db.tx(() => { core.db.run('UPDATE entries SET content = ? WHERE id = ?', [content, entry]); core.entries.contentReplaced(entry, content, before) })
        }
      }
    }
    // 시각이 먼저, 본문이 나중. 되풀이되는 줄까지 제자리에 붙는다
    const x = await marks(BODY)
    x.adopt()
    expect(linesAt(x.core, x.entry)).toEqual([2, 3, null, 5])
    x.got(newer)
    expect(linesAt(x.core, x.entry)).toEqual([3, 4, 5, 6])
    // 본문이 먼저
    const y = await marks(BODY)
    y.got(newer)
    y.adopt()
    expect(linesAt(y.core, y.entry)).toEqual([3, 4, 5, 6])
    // 끝낸 뒤 그 컴퓨터에서 더 고친 본문이 왔다
    const z = await marks(BODY)
    z.adopt()
    z.got(newer.replace('- 일정 확인', '- 일정 다시 확인'))
    expect(linesAt(z.core, z.entry)).toEqual([3, null, null, 6])
    // 받은 컴퓨터에서 먼저 고쳤다
    save(z.core, z.entry, `맨 위\n${z.core.entries.require(z.entry).content}`)
    expect(linesAt(z.core, z.entry)).toEqual([4, null, null, 7])
  })
})
