import { describe, expect, test } from 'vitest'
import type { Project } from '../../../src/shared/types'
import { projectLook, projectTree } from '../../../src/renderer/src/lib/project-marks'

const p = (id: string, parentId: string | null = null, over: Partial<Project> = {}): Project =>
  ({ id, name: id, parentId, color: '#111111', icon: null, status: 'active', ...over }) as Project
/** `이름 가지`. 세로선이 이어지면 |, 끊기면 ., 하위가 있으면 + */
const draw = (list: Project[], show?: (x: Project) => boolean): string[] =>
  projectTree(list, show).map((x) => `${x.branch.lines.map((on) => (on ? '|' : '.')).join('')}${x.project.id}${x.branch.parent ? '+' : ''}`)

describe('프로젝트 목록의 가지', () => {
  test('뒤에 형제가 남은 칸만 세로선이 이어진다', () => {
    expect(draw([p('가'), p('나', '가'), p('다', '나'), p('라', '나'), p('마', '가'), p('바')])).toEqual(['가+', '|나+', '||다', '|.라', '.마', '바'])
  })
  test('상위를 감추면 가장 가까운 보이는 상위에, 없으면 맨 위에 둔다', () => {
    const list = [p('가'), p('나', '가', { status: 'archive' }), p('다', '나'), p('라', '없음')]
    expect(draw(list, (x) => x.status !== 'archive')).toEqual(['가+', '.다', '라'])
    expect(draw(list, (x) => x.id === '다')).toEqual(['다'])
  })
  test('서로 물린 상위는 하나도 빠뜨리지 않고 맨 위에 둔다', () => {
    expect(draw([p('가', '나'), p('나', '가'), p('다', '나'), p('라', '라')]).map((x) => x.replace(/[+|.]/g, '')).sort()).toEqual(['가', '나', '다', '라'])
  })
  test('아이콘이 있으면 색 대신 아이콘을 두고 이름에는 섞지 않는다', () => {
    const [a, b] = projectTree([p('가', null, { icon: '🚀' }), p('나')]).map(projectLook)
    expect(a).toMatchObject({ label: '가', emoji: '🚀' })
    expect(a).not.toHaveProperty('color')
    expect(b).toMatchObject({ label: '나', color: '#111111' })
  })
})
