/** 영구 삭제한 일지를 같은 날 다시 만들었고, 다른 컴퓨터에는 지우기 전의 글이 남아 있을 때 */
import { describe, expect, it } from 'vitest'
import { todayId } from '../../../src/main/repos/entries'
import { purge, same } from './revived-kit'
import { attach, later, type Pc, settle, team, write } from './team'

const day = '2026-01-05'
/** 일지는 날짜마다, 다른 기록은 가져오기로 같은 id가 다시 생긴다 */
const ids = { 일지: todayId(day), '가져온 기록': '0b8f2a51-7c1e-4d2b-9a35-5f0c1d2e3a4b' }
const make = (p: Pc, id: string, content: string): void => {
  write(p, { id, title: '일지', content })
  if (id === ids.일지) p.core.db.run('UPDATE entries SET entry_date = ? WHERE id = ?', [day, id])
}
const texts = (p: Pc): string[] => p.core.db.all<{ content: string }>('SELECT content FROM entries').map((r) => r.content).sort()

/** a가 고친 뒤 b가 지우고 다시 쓴다. told: 다시 쓰기 전에 지웠다는 말을 올렸는지, a가 받았는지 */
async function remake(id: string, change: (a: Pc) => void, told: '받음' | '올림' | '아니', first: number, text = '# 일지\n\nB가 새로 쓴 글\n'): Promise<Pc[]> {
  const pcs = await team(['a', 'b'])
  const [a, b] = pcs as [Pc, Pc]
  make(a, id, '# 일지\n\n아침 회의\n')
  attach(a, id, '원본', '메모.txt')
  await settle(a, b)
  later(1)
  change(a)
  purge(b, id)
  if (told !== '아니') await b.sync()
  if (told === '받음') await a.sync()
  later(1)
  make(b, id, text)
  if (told !== '아니') await b.sync()
  await same(...(first ? [b, a] : [a, b]))
  return pcs
}

describe.each(Object.entries(ids))('다시 만든 %s에 새로 쓴 글은 사라지지 않는다', (_, id) => {
  for (const told of ['받음', '올림', '아니'] as const) for (const first of [0, 1]) {
    const when = `지웠다는 말 ${told}, ${first ? 'b' : 'a'}부터`
    it(`다른 컴퓨터가 글을 고쳤으면 두 글이 모두 남는다 (${when})`, async () => {
      for (const p of await remake(id, (a) => { a.core.entries.update(id, { content: '# 일지\n\n아침 회의\nA가 덧붙임\n' }) }, told, first)) {
        const all = texts(p).join('\n')
        expect(all, p.name).toContain('B가 새로 쓴 글')
        expect(all, p.name).toContain('A가 덧붙임')
      }
    })
    it(`다른 컴퓨터가 첨부만 더했으면 새 글이 남는다 (${when})`, async () => {
      for (const p of await remake(id, (a) => attach(a, id, '소리', '녹음.m4a'), told, first)) expect(texts(p).join('\n'), p.name).toContain('B가 새로 쓴 글')
    })
    it(`글이 아닌 것만 고쳤으면 지운 글이 새 글에 섞이지 않는다 (${when})`, async () => {
      for (const p of await remake(id, (a) => { a.core.entries.update(id, { isPinned: true }) }, told, first)) expect(texts(p), p.name).toEqual(['# 일지\n\nB가 새로 쓴 글\n'])
    })
    it(`지운 글을 그대로 다시 쓰면 고친 줄만 합치고 두 번 적지 않는다 (${when})`, async () => {
      const pcs = await remake(id, (a) => { a.core.entries.update(id, { content: '# 일지\n\n아침 회의\nA가 덧붙임\n' }) }, told, first, '# 일지\n\n아침 회의\n')
      for (const p of pcs) expect(texts(p), p.name).toEqual(['# 일지\n\n아침 회의\nA가 덧붙임\n'])
    })
  }
})
