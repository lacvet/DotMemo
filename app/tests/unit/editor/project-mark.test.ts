import { getSchema } from '@tiptap/core'
import { EditorState } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { MarkdownDoc } from '../../../src/renderer/src/features/editor/engine'
import { schemaExtensions } from '../../../src/renderer/src/features/editor/schema'
import { findMarks, projectMarks } from '../../../src/shared/project-line'

const schema = getSchema(schemaExtensions)
/** 문장 부호가 든 지어낸 이름 */
const NAMES = [
  '프레스 교체', 'A사 납품(2차)', 'V5.2 개발', '_초안', '초안_', '담당 @김', '주간 (매주)', '마감 >2026-12-28', '값 > 기준', '<긴급>', '부품, 자재',
  'R&D', '&amp;', 'a*b', '*별', '~물결', 'x^2', '$단가', '가+=나', '((괄호))', 'A]B', '#1', 'a\\b', '!중요', '100% 점검', 'x:y', "it's", '"따옴표"'
]
/** 적은 표시가 편집기에서 그 줄을 고쳐 다시 적어도 같은 프로젝트로 읽힌다 */
describe('프로젝트 표시와 편집기', () => {
  it.each(NAMES)('%s', (name) => {
    const marks = projectMarks([{ id: 'x', name, parentId: null }])
    const mark = marks.markFor('x')
    if (!mark) return
    for (const src of [`- [ ] 전화 ${mark}\n`, `전화 ${mark} 끝\n`, `## 점검 ${mark}\n`]) {
      const d = new MarkdownDoc(schema, src)
      expect(d.doc.textContent, src).toContain(mark)
      let at = -1
      d.doc.descendants((n, pos) => { if (at < 0 && n.isTextblock) at = pos + 1 })
      const state = EditorState.create({ doc: d.doc })
      const out = d.serialize(state.apply(state.tr.insertText('새 ', at)).doc)
      expect(out, src).toContain('새 ')
      expect(findMarks(out.split('\n').find((l) => l.includes('새 '))!, marks).map((m) => m.id), out).toEqual(['x'])
    }
  })
})
