/** 지어낸 프로젝트. 같은 이름, 숫자뿐인 이름, 문장 부호가 든 이름을 모았다 */
import type { ProjectName } from '../../../src/shared/project-line'

const p = (id: string, name: string, parentId: string | null = null): ProjectName => ({ id, name, parentId })
export const PROJECTS: readonly ProjectName[] = [
  p('plant', '공장'), p('line3', '3라인 설비', 'plant'), p('press', '프레스 교체', 'line3'), p('line4', '4라인', 'plant'),
  p('check3', '점검', 'line3'), p('check4', '점검', 'line4'), p('room1', '회의실', 'plant'), p('room2', '회의실', 'plant'),
  p('y2027', '2027', 'line3'), p('y2028', '2028'), p('paren', 'A사 납품(2차)'), p('v5', 'V5'), p('v52', 'V5.2 개발'),
  p('design', 'Design Review'), p('sharp', 'C#'),
  p('audit', '감사'), p('audit4', '감사', 'line4'), p('audit3', '감사', 'line3')
]
