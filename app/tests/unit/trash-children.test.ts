import { expect, it } from 'vitest'
import { openCore } from './services/helpers'

it('상위 기록을 복원하면 함께 지운 하위 기록도 돌아오고, 30일 뒤에도 남는다', async () => {
  const c = await openCore()
  const [up, a, b, old, other] = ['상위', '하위', '하위의 하위', '먼저 지운 하위', '상관없는 기록'].map((title) => c.entries.create({ title }).id) as [string, string, string, string, string]
  c.entries.reorder([{ id: a, parentId: up, sortOrder: 1 }, { id: b, parentId: a, sortOrder: 1 }, { id: old, parentId: up, sortOrder: 2 }])
  c.db.run("UPDATE entries SET deleted_at = '2026-01-01T00:00:00.000Z' WHERE id = ?", [old])
  c.entries.remove([up, a, b])
  c.entries.remove([other])
  c.entries.restore([up])
  c.db.run("UPDATE entries SET deleted_at = '2026-01-02T00:00:00.000Z' WHERE deleted_at IS NOT NULL")
  c.emptyTrash(30)
  expect(c.entries.list().map((e) => e.title).sort()).toEqual(['상위', '하위', '하위의 하위'])
})
