/** 한 컴퓨터가 프로젝트 이름을 바꾸는 사이 다른 컴퓨터가 글을 고쳤을 때. 글이 사라지지 않고, 받은 쪽은 다시 고치지 않는다 */
import { describe, expect, it, vi } from 'vitest'
import { quiet, settle, team, type Pc } from './attached'

const bodies = (p: Pc): string[] => p.core.db.all<{ content: string }>('SELECT content FROM entries WHERE deleted_at IS NULL').map((r) => r.content).sort()

async function shared() {
  const pcs = await team(['A', 'B'])
  const [a, b] = pcs as [Pc, Pc]
  const project = a.core.renaming.create({ name: '점검' }).id
  const one = a.core.entries.create({ title: '첫째', content: '- 하나 #점검\n- 둘 #점검' }).id
  const two = a.core.entries.create({ title: '둘째', content: '- 셋 #점검' }).id
  await settle(a, b)
  return { a, b, project, one, two }
}

describe('맞추기와 이름 바꾸기', () => {
  it('같은 기록의 같은 줄과 다른 기록을 고쳐도 글이 남는다', async () => {
    const { a, b, project, one, two } = await shared()
    a.core.renaming.update(project, { name: '순회' })
    b.core.entries.update(one, { content: '- 하나 고침 #점검\n- 둘 #점검\n- 새 줄 #점검' })
    b.core.entries.update(two, { content: '- 셋 #점검\n- 넷' })
    const rewrite = vi.spyOn(b.core.renaming, 'update')
    await settle(a, b)
    expect(bodies(a)).toEqual(bodies(b))
    // 줄이 겹치지 않으면 합쳐지고, 같은 줄을 고쳤으면 지금의 규칙대로 사본이 생긴다. 상대가 받기 전에 적은 글의 이름은 옛것 그대로다
    expect(bodies(a)).toEqual(['- 셋 #순회\n- 넷', '- 하나 #순회\n- 둘 #순회', '- 하나 고침 #점검\n- 둘 #점검\n- 새 줄 #점검'])
    expect(rewrite).not.toHaveBeenCalled()
    await quiet(a, b)
  })
  it('받은 쪽은 본문을 다시 고치지 않는다', async () => {
    const { a, b, project } = await shared()
    a.core.renaming.update(project, { name: '순회' })
    await settle(a, b)
    expect(bodies(b)).toEqual(['- 셋 #순회', '- 하나 #순회\n- 둘 #순회'])
    await quiet(a, b)
  })
})
