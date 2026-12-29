/** 다른 컴퓨터의 변경을 받는 도중에 첨부 떼기를 실행 취소했을 때, 파일 없는 첨부로 알리지 않는지 본다 */
import { describe, expect, it } from 'vitest'
import { attach, fileIn, type Pc, save, settle, team, view, waiting } from './team'

/** 지금까지 폴더에 올린 이 첨부의 요약값 */
async function sent(p: Pc, id: string): Promise<unknown[]> {
  const all = await Promise.all([...await p.folder.batches(p.folder.device)].map((n) => p.folder.readBatch(p.folder.device, n)))
  return all.flatMap((l) => l ?? []).filter((w) => w.kind === 'attachment' && w.id === id && w.fields).map((w) => w.fields!['sha'])
}
const remove = (p: Pc, id: string): (() => void) => {
  const undo = p.core.attachments.remove(id)!
  return () => p.core.attachments.undoRemove(undo)
}

describe('받는 도중에 첨부 떼기를 실행 취소하면', () => {
  it.each([
    ['뗐을', async (b: Pc, id: string): Promise<void> => { remove(b, id) }],
    ['떼었다가 되돌렸을', async (b: Pc, id: string): Promise<void> => { const back = remove(b, id); await b.sync(); back() }]
  ] as const)('다른 컴퓨터도 그 첨부를 %s 때 언제 되돌려도 파일이 함께 간다', async (_n, act) => {
    let more = true
    for (let k = 1; more; k++) {
      const [a, b] = await team(['a', 'b']) as [Pc, Pc]
      const entry = a.core.entries.create({ title: '회의', content: '[표](표.xlsx)' }).id
      const id = attach(a, entry, '내용')
      save(fileIn(a, entry), '내용')
      await settle(a, b)
      const back = remove(a, id)
      await act(b, id)
      // 첨부를 받기 전에 차례를 넘길 일을 만든다
      b.core.entries.create({ title: '새 기록' })
      await b.sync()
      let n = 0
      a.stop = () => { if (++n === k) back(); return false }
      await a.sync()
      a.stop = () => false
      more = n >= k
      if (!more) back()
      await settle(a, b)
      for (const p of [a, b]) {
        expect(await sent(p, id)).not.toContain(null)
        expect(view(p, entry)).toEqual(['표.xlsx=내용'])
        expect(waiting(p)).toBe(0)
        expect((await p.sync()).sent).toBe(0)
      }
    }
  })
})
