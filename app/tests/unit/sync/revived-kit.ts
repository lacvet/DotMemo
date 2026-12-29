/** 되살아난 기록의 시험이 함께 쓰는 것 */
import { existsSync, renameSync, utimesSync } from 'node:fs'
import { join } from 'node:path'
import { expect } from 'vitest'
import { batches, home, type Pc, settle, view, waiting } from './team'

export const purge = (p: Pc, id: string): void => {
  p.core.entries.remove([id])
  p.core.purge([id])
}
export const remind = (p: Pc, entryId: string, title = '회신'): string => p.core.reminders.create({ entryId, title, remindAt: '2030-01-01T09:00:00Z' }).id
const titles = (p: Pc, id: string): string[] => p.core.db.all<{ title: string }>('SELECT title FROM reminders WHERE entry_id = ? ORDER BY title', [id]).map((r) => r.title)
export const see = (p: Pc, id: string): unknown => [p.core.entries.get(id)?.content ?? null, view(p, id), titles(p, id)]
export const age = (p: Pc, id: string): void => {
  const dir = join(p.core.paths.attachments, id)
  const old = Date.now() / 1000 - 600
  if (existsSync(dir)) utimesSync(dir, old, old)
}
/** 마지막 묶음을 기록 쪽과 첨부 쪽으로 나누어 첨부 쪽이 늦게 오게 한다. 돌려주는 것을 부르면 온다 */
export async function delayFiles(p: Pc): Promise<() => void> {
  const head = (await p.folder.head())!
  const last = head.live.at(-1)!
  const items = (await p.folder.readBatch(p.folder.device, last))!
  await p.folder.writeBatch(last, items.filter((w) => w.kind !== 'attachment'))
  await p.folder.writeBatch(last + 1, items.filter((w) => w.kind === 'attachment'))
  await p.folder.writeHead({ ...head, live: [...head.live, last + 1] })
  // 올린 컴퓨터도 둘로 나누어 올린 것으로 안다
  p.core.db.run("UPDATE sync_state SET batch = ? WHERE kind = 'attachment' AND batch = ?", [last + 1, last])
  p.store.setMeta('seq', String(last + 1))
  const late = home(p, 'items', batches(p).at(-1)!)
  renameSync(late, `${late}-늦음`)
  return () => renameSync(`${late}-늦음`, late)
}
export const same = async (...pcs: Pc[]): Promise<void> => {
  await settle(...pcs)
  for (const p of pcs) expect([(await p.sync()).sent, p.store.dirty(10), waiting(p)]).toEqual([0, [], 0])
  for (const table of ['attachments', 'reminders']) for (const p of pcs) expect(p.core.db.all(`SELECT id FROM ${table} WHERE entry_id NOT IN (SELECT id FROM entries)`)).toEqual([])
}
