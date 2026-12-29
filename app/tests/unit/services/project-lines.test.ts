import { describe, expect, it } from 'vitest'
import { projectLines } from '../../../src/main/services/stats/project-lines'
import { openCore } from './helpers'

async function setup() {
  const c = await openCore()
  const press = c.projects.create({ name: '프레스 교체' }).id
  const sub = c.projects.create({ name: '반입', parentId: press }).id
  const other = c.projects.create({ name: '3라인' }).id
  return { c, press, sub, other }
}

describe('다른 기록에 적은 것', () => {
  it('표시를 적은 자리마다 한 줄이고, 아랫줄과 제목 아래의 글을 붙인다. 할 일은 제 줄이다', async () => {
    const { c, press } = await setup()
    const day = [
      '# 12월 24일', '- 업체와 통화 #프레스_교체', '  - 1월 9일로 확정', '  - [ ] 크레인 부르기', '  - 크레인은 업체가', '- 그냥 줄',
      '## 오후 점검 #프레스_교체', '치수를 다시 쟀다', '- [x] 도면 보내기 @정서연 >2026-12-30', '  - 메일로', '- 펜스도 확인', '### 남은 것', '- 바닥',
      '## 그 밖', '- 다른 이야기', '```', '- 코드 #프레스_교체', '```'
    ].join('\n')
    const id = c.entries.create({ title: '12월 24일', entryDate: '2026-12-24', content: day }).id
    const { rows } = projectLines(c.db, press)
    expect(rows.map((r) => [r.kind, r.text, r.rest, r.line])).toEqual([
      ['text', '업체와 통화', ['1월 9일로 확정', '크레인은 업체가'], 1],
      ['task', '크레인 부르기', [], 3],
      ['head', '오후 점검', ['치수를 다시 쟀다', '펜스도 확인', '남은 것', '바닥'], 6],
      ['task', '도면 보내기', ['메일로'], 8]
    ])
    expect(rows[3]!.task).toMatchObject({ entryId: id, line: 8, done: true, dueDate: '2026-12-30', person: '정서연' })
    expect(rows.every((r) => r.entryId === id && r.entryDate === '2026-12-24')).toBe(true)
  })
  it('하위 프로젝트의 줄도 담고, 그 프로젝트의 기록과 보관한 기록은 뺀다. 끝낸 수는 가감한다', async () => {
    const { c, press, sub, other } = await setup()
    const add = (content: string, projectId?: string, entryDate = '2026-12-20') => c.entries.create({ content, projectId, entryDate }).id
    add('- [x] 안의 것 #프레스_교체\n- 안의 줄 #반입\n- [x] 남의 것 #3라인', press)
    add('- [x] 밖에서 끝냄 #반입\n- [ ] 밖의 남은 것 #프레스_교체', other, '2026-12-21')
    add('- 하위 기록의 줄 #3라인', sub)
    c.entries.update(add('- 보관한 것 #프레스_교체'), { isArchived: true })
    const found = projectLines(c.db, press)
    expect(found.rows.map((r) => r.text)).toEqual(['밖에서 끝냄', '밖의 남은 것'])
    // 다른 기록에서 끝낸 1에서, 이 프로젝트 기록에서 남의 것으로 끝낸 1을 뺀다
    expect(found.done).toBe(0)
    expect(projectLines(c.db, other).rows.map((r) => r.text)).toEqual(['남의 것', '하위 기록의 줄'])
    // 3라인은 프레스 기록에서 끝낸 1을 더하고, 제 기록에서 반입으로 적어 끝낸 1을 뺀다
    expect(projectLines(c.db, other).done).toBe(0)
  })
})
