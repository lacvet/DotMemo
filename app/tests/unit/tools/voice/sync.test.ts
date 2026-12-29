/** 녹음한 기록을 두 컴퓨터가 맞춘다. 한쪽이 영구 삭제하고 다른 쪽이 고쳤으면 기록이 되살아나고, 소리와 시각도 함께 돌아온다 */
import { renameSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Voices } from '../../../../src/shared/tools/voice'
import { age, purge, same } from '../../sync/revived-kit'
import { home, type Pc, settle, team } from '../../sync/team'
import { BODY, type Rig, rig, tape, wrap } from './rig'

interface Side { pc: Pc; rig: Rig; list(): Promise<Voices> }
async function pair(): Promise<{ a: Side; b: Side; id: string }> {
  const [a, b] = await Promise.all((await team(['a', 'b'])).map(async (pc): Promise<Side> => {
    const r = await rig(pc.core)
    return { pc, rig: r, list: () => r.shelf.list(id) }
  })) as [Side, Side]
  const id = a.rig.entry
  return { a, b, id }
}
/** 이 컴퓨터가 녹음하며 첫 줄과 셋째 줄에 시각을 붙인다. 본문은 그대로다. 녹음의 id를 준다 */
async function tapeOn({ rig: r, list }: Side, id: string): Promise<string> {
  const made = await tape(r)
  const voice = r.service.current!
  const { body } = await list()
  r.shelf.place(id, body, [], [0, 2].map((line) => ({ voice, at: line * 1000 + 500, kind: 'line', line })))
  await wrap(r, made.name, made.file)
  return voice
}
/** 첫째 컴퓨터가 녹음했고 둘 다 기록을 열어 보았다. 끝낸 뒤에 더한 표시는 녹음한 컴퓨터에만 있다 */
async function begin(): Promise<{ a: Side; b: Side; id: string; sound: string }> {
  const { a, b, id } = await pair()
  const voice = await tapeOn(a, id)
  await settle(a.pc, b.pc)
  const [one] = a.pc.core.attachments.list(id)
  await b.list()
  a.pc.core.voices.flag(voice, 3000)
  return { a, b, id, sound: one!.id }
}
/** 이 컴퓨터에서 이 기록의 녹음으로 보이는 것 */
async function seen(s: Side, id: string): Promise<unknown> {
  const { voices, marks } = await s.list()
  return {
    소리: s.pc.core.attachments.list(id).map((x) => x.id),
    녹음: voices.map((v) => [v.name, v.startedAt, v.duration, v.levels?.length, v.url !== null]),
    시각: marks.map((m) => [m.kind, m.at, m.line])
  }
}

describe('녹음한 기록을 한 컴퓨터가 영구 삭제하고 다른 컴퓨터가 고쳤을 때', () => {
  for (const eraser of ['녹음한 쪽', '받은 쪽'] as const) for (const first of ['고친 쪽', '지운 쪽'] as const) {
    it(`${eraser}이 지우고 ${first}이 먼저 맞춰도 소리와 시각이 함께 돌아온다`, async () => {
      const { a, b, id, sound } = await begin()
      const [gone, kept] = eraser === '녹음한 쪽' ? [a, b] : [b, a]
      const before = await seen(kept, id) as { 소리: string[]; 녹음: unknown[]; 시각: unknown[] }
      expect(before.소리).toEqual([sound])
      const rows = kept.pc.core.voices.list(id)
      purge(gone.pc, id)
      expect(gone.pc.core.db.all('SELECT * FROM v5_voice WHERE entry_id = ?', [id])).toEqual([])
      const edited = `새 줄\n${BODY}`
      kept.pc.core.saveContent(id, BODY, edited)
      await same(...(first === '고친 쪽' ? [kept.pc, gone.pc] : [gone.pc, kept.pc]))
      // 고친 쪽의 표는 그대로고 줄만 한 줄씩 내려간다
      expect(kept.pc.core.voices.list(id)).toEqual(rows)
      expect(await seen(kept, id)).toEqual({ ...before, 시각: (before.시각 as [string, number, number | null][]).map(([kind, at, line]) => [kind, at, line === null ? null : line + 1]) })
      // 지운 쪽은 소리 파일에 적힌 것으로 채운다. 끝낸 뒤에 더한 표시는 파일에 없다
      expect(await seen(gone, id)).toEqual({ 소리: [sound], 녹음: before.녹음, 시각: [['line', 500, 1], ['line', 2500, 3]] })
      expect(gone.pc.core.entries.require(id).content).toBe(edited)
    })
  }
  it('소리 파일이 폴더에 아직 없으면 파일이 없는 녹음으로 보이고, 오면 시각까지 보인다', async () => {
    const { a, b, id, sound } = await begin()
    const { name, startedAt } = (await a.list()).voices[0]!
    a.pc.core.saveContent(id, BODY, `새 줄\n${BODY}`)
    await a.pc.sync()
    purge(b.pc, id)
    const shared = home(a.pc, 'files')
    renameSync(shared, `${shared}-늦음`)
    await b.pc.sync()
    expect(b.pc.core.db.get('SELECT file_path FROM attachments WHERE id = ?', [sound])?.['file_path']).toBe(`${id}/${sound}`)
    const [late, ...rest] = (await b.list()).voices
    expect(rest).toEqual([])
    expect(late).toMatchObject({ name, bytes: 0, url: null })
    expect(Math.abs(late!.startedAt - startedAt)).toBeLessThan(1000)
    expect(b.pc.core.voices.list(id)).toEqual([])
    renameSync(`${shared}-늦음`, shared)
    age(b.pc, id)
    await b.pc.sync()
    const back = await b.list()
    expect(back.voices).toMatchObject([{ name, startedAt, duration: 5000 }])
    expect(back.voices[0]!.url).not.toBeNull()
    expect(back.marks.map((m) => [m.at, m.line])).toEqual([[500, 1], [2500, 3]])
    expect(b.pc.core.attachments.list(id).map((x) => x.id)).toEqual([sound])
  })
})

describe('녹음이 붙은 것을 모르는 컴퓨터가 그 기록을 영구 삭제했을 때', () => {
  for (const isSent of [false, true]) for (const first of ['녹음한 쪽', '지운 쪽'] as const) {
    it(`${isSent ? '녹음을 올린 뒤에 지웠고, ' : ''}${first}이 먼저 맞춰도 기록과 녹음이 두 컴퓨터에 남는다`, async () => {
      const { a, b, id } = await pair()
      await settle(a.pc, b.pc)
      expect(b.pc.core.entries.require(id).content).toBe(BODY)
      await tapeOn(a, id)
      if (isSent) await a.pc.sync()
      purge(b.pc, id)
      const rows = (s: Side): unknown => ({
        녹음: s.pc.core.db.all('SELECT attachment_id, file_name, started_at, duration_ms, state, levels, body FROM v5_voice WHERE entry_id = ?', [id]),
        시각: s.pc.core.db.all('SELECT m.at_ms, m.kind, m.line, m.hash FROM v5_voice_marks m JOIN v5_voice v ON v.id = m.voice_id WHERE v.entry_id = ? ORDER BY m.at_ms', [id])
      })
      const [own, before] = [a.pc.core.voices.list(id), rows(a)]
      await same(...(first === '녹음한 쪽' ? [a.pc, b.pc] : [b.pc, a.pc]))
      const [sound] = a.pc.core.attachments.list(id)
      for (const s of [a, b]) {
        // 받은 컴퓨터는 기록을 열 때 표에 적는다
        expect(await seen(s, id)).toMatchObject({ 소리: [sound!.id], 녹음: [[sound!.fileName, expect.any(Number), 5000, 50, true]], 시각: [['line', 500, 0], ['line', 2500, 2]] })
        expect(s.pc.core.entries.require(id).content).toBe(BODY)
        expect(rows(s)).toEqual(before)
      }
      expect(a.pc.core.voices.list(id)).toEqual(own)
      // 되살아난 뒤에 고치면 시각도 두 컴퓨터에서 함께 따라간다
      b.pc.core.saveContent(id, BODY, `새 줄\n${BODY}`)
      await same(b.pc, a.pc)
      for (const s of [a, b]) expect((await s.list()).marks.map((m) => m.line)).toEqual([1, 3])
    })
  }
})
