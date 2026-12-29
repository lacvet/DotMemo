/** 받아쓴 글과 자막의 색인: 5.26.0이 만든 색인에 더해지는 것, 받아쓴 글 200개에서 비슷한 말 찾기의 시간 */
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../src/main/core'
import { fileText } from '../../../src/main/services/file-search/batch'
import { findApi } from '../../../src/main/services/file-search/find'
import { openCore } from './helpers'
import { checkout, has } from './old'

const args = (c: Core): Parameters<typeof fileText>[0] =>
  ({ dataDir: c.paths.dataDir, indexDir: c.paths.searchText, stray: c.paths.strayText, mode: 'docs', limitMs: 60_000, rest: 0 })
function attach(c: Core, name: string, text: string, type = 'text/vtt'): void {
  const entry = c.entries.create({ title: name, content: '', entryDate: '2026-12-26' }).id
  c.attachments.addBytes(entry, Buffer.from(text), name, type)
}
const rows = (c: Core): { id: number; ref: string; kind: string; state: string }[] => {
  const db = new DatabaseSync(join(c.paths.searchText, 'files.db'), { readOnly: true })
  try {
    return db.prepare('SELECT id, ref, kind, state FROM files ORDER BY id').all().map((f) => ({ id: Number(f['id']), ref: String(f['ref']).split('/')[1]!, kind: String(f['kind']), state: String(f['state']) }))
  } finally {
    db.close()
  }
}
const stamp = (s: number): string => new Date(s * 1000).toISOString().slice(11, 23)
const vtt = (lines: string[]): string => `WEBVTT\n\n${lines.map((l, i) => `${stamp(i * 6)} --> ${stamp(i * 6 + 5)}\n${l}`).join('\n\n')}\n`

describe('받아쓴 글과 자막의 색인', () => {
  // 5.26.0: vtt와 srt를 읽지 않던 마지막 버전
  it.skipIf(!has('4c1c2471'))('5.26.0이 만든 색인에 색인을 새로 만들지 않고 더해진다', async () => {
    const c = await openCore()
    attach(c, '메모.txt', '남는 글', 'text/plain')
    attach(c, '자막.srt', '1\n00:00:02,000 --> 00:00:03,000\n안녕\n', 'text/plain')
    attach(c, 'voice_20261226_140003_ab12cd34.vtt', vtt(['설비 점검']))
    const old = checkout('4c1c2471')
    const before = (await import(/* @vite-ignore */ join(old, 'src/main/services/file-search/batch.ts'))) as { fileText: typeof fileText }
    await before.fileText(args(c), () => {})
    const was = rows(c)
    expect(was.map((r) => r.ref)).toEqual(['메모.txt'])
    await fileText(args(c), () => {})
    const now = rows(c)
    // 전에 읽은 것은 같은 번호 그대로 남는다
    expect(now[0]).toEqual(was[0])
    expect(now.slice(1).map((r) => [r.ref, r.kind, r.state]).sort()).toEqual([['voice_20261226_140003_ab12cd34.vtt', 'cue', 'ok'], ['자막.srt', 'cue', 'ok']])
  }, 60_000)

  it('받아쓴 글 200개(한 시간씩 600줄)에서 비슷한 말을 찾는 데 0.5초가 안 걸린다', async () => {
    const c = await openCore()
    const words = ['생산', '현황', '품질', '문제', '부품', '납기', '설비', '교대', '인원', '일정', '보고', '확인', '다음', '주간', '자재', '검사']
    let seed = 7
    const word = (): string => words[(seed = (seed * 48_271) % 2_147_483_647) % words.length]!
    for (let f = 0; f < 200; f++) {
      const lines = Array.from({ length: 600 }, (_, i) => (i === 500 ? '라인 설비 접검은 금요일까지 해 주세요.' : `${word()} ${word()} ${word()} ${word()}는 ${word()} ${word()}에 맞춰 주세요.`))
      attach(c, `voice_20261226_${String(100_000 + f).slice(0, 6)}_ab12cd${String(f).padStart(3, '0')}.vtt`, vtt(lines))
    }
    do await fileText(args(c), () => {})
    while (rows(c).length < 200 || rows(c).some((r) => r.state !== 'ok'))
    const api = findApi(c, () => 'docs')
    const took: number[] = []
    for (let i = 0; i < 5; i++) {
      const at = performance.now()
      const got = await api.files({ text: '설비 점검', archiveMode: 'active', near: true })
      took.push(performance.now() - at)
      expect(got.total).toBe(200)
    }
    const median = took.sort((a, b) => a - b)[2]!
    console.log(`[near] 200 transcripts x 600 lines: median ${median.toFixed(0)}ms, all ${took.map((t) => t.toFixed(0)).join(' ')}`)
    expect(median).toBeLessThan(500)
  }, 300_000)
})
