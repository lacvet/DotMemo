// @vitest-environment happy-dom
import './harness'
import { getSchema } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import { Transform } from '@tiptap/pm/transform'
import { describe, expect, test } from 'vitest'
import { MarkdownDoc } from '../../../src/renderer/src/features/editor/engine'
import { rowsIn, Where } from '../../../src/renderer/src/features/editor/engine/where'
import { schemaExtensions } from '../../../src/renderer/src/features/editor/schema'
import { bare } from '../../../src/shared/line-pairs'
import { linesOf } from '../../../src/shared/voice-lines'
import { FIXTURES } from './fixtures'

const schema = getSchema(schemaExtensions)
const words = (t: string): string => t.replace(/\ufffc|<br\s*\/?>/g, '').replace(/[^\p{L}\p{N}]/gu, '')
/** 화면의 모든 줄이 저장한 본문의 그 줄에 있는지 본다. 센 줄의 수를 준다 */
function check(md: MarkdownDoc, doc: Node): { hit: number; unknown: number; wrong: string[] } {
  const lines = linesOf(md.serialize(doc))
  const where = new Where(doc, md.layout(doc))
  const out = { hit: 0, unknown: 0, wrong: [] as string[] }
  for (const r of rowsIn(doc, 0, doc.content.size)) {
    // 수식과 링크는 본문에서 다른 글로 적힌다
    const want = r.text.split(/[\ufffc\s]/).map(words).find(Boolean)
    if (!want) continue
    const line = where.lineOf(r.from)
    if (line === null) out.unknown++
    else if (!words(lines[line] ?? '').includes(want.slice(0, 4))) out.wrong.push(`${r.text} → ${line}: ${lines[line]}`)
    else if (bare(lines[line]!) && !doc.resolve(r.from).node(-1)?.type.name.startsWith('table')) {
      if (where.posOf(line) === r.from) out.hit++
      else out.wrong.push(`${line} → ${where.posOf(line)}, ${r.from}: ${r.text}`)
    } else out.hit++
  }
  return out
}
const MIXED = `# 제목

첫 문단
둘째 줄\\
셋째 줄

- 하나
- [ ] 둘
  이어진 글

  - 안쪽 하나
  - 안쪽 둘
- 셋

> 인용 하나
> 인용 둘
>
> - 인용 속 목록

📝 메모 아님

> 💡 **TIP**
> 
> 팁의 글

<details>
<summary>접은 제목</summary>

접은 글

</details>

| 가 | 나 |
|---|---|
| 다 | 라 |
| 마 | 바 |

\`\`\`js
코드 하나
코드 둘
\`\`\`

    들여쓴 코드
    그다음 줄


두 줄 비운 뒤

[^1]: 각주의 글
끝
`
test('그대로인 본문에서 화면의 모든 줄이 제 줄 번호를 안다', () => {
  for (const eol of ['\n', '\r\n']) {
    const md = new MarkdownDoc(schema, MIXED.replaceAll('\n', eol))
    const r = check(md, md.doc)
    expect(r.wrong).toEqual([])
    expect(r.unknown).toBe(0)
    expect(r.hit).toBeGreaterThan(20)
  }
})
test('시험용 본문 모두에서 엉뚱한 줄을 가리키지 않는다', () => {
  let [hit, unknown] = [0, 0]
  for (const [name, text] of FIXTURES) {
    const md = new MarkdownDoc(schema, text)
    const r = check(md, md.doc)
    expect(r.wrong, name).toEqual([])
    hit += r.hit
    unknown += r.unknown
  }
  expect(hit).toBeGreaterThan(100)
  expect(unknown / hit).toBeLessThan(0.02)
})
describe('고친 뒤에도 안다', () => {
  /** 이 글 뒤에 적는다 */
  const typed = (doc: Node, after: string, text: string): Node => {
    const tr = new Transform(doc)
    doc.descendants((n, p) => {
      if (tr.steps.length || !n.isText || !n.text!.includes(after)) return
      tr.insert(p + n.text!.indexOf(after) + after.length, schema.text(text))
    })
    expect(tr.steps.length).toBe(1)
    return tr.doc
  }
  test.each(['첫 문단', '셋째 줄', '하나', '이어진 글', '안쪽 둘', '인용 속 목록', '팁의 글', '접은 제목', '접은 글', '바', '코드 둘', '그다음 줄', '각주의 글', '제목'])('%s', (after) => {
    const md = new MarkdownDoc(schema, MIXED)
    const r = check(md, typed(md.doc, after, ' 더함'))
    expect(r.wrong).toEqual([])
    expect(r.unknown).toBe(0)
  })
  test('위에 문단을 더하고 항목을 지운다', () => {
    const md = new MarkdownDoc(schema, MIXED)
    const p = (t: string): Node => schema.nodes['paragraph']!.create(null, t ? schema.text(t) : null)
    let tr = new Transform(md.doc).insert(0, [p('맨 위'), p(''), p(''), p('그다음')])
    let at = -1
    tr.doc.descendants((n, pos) => { if (at < 0 && n.type.name === 'listItem' && n.textContent.startsWith('둘')) at = pos })
    tr = tr.delete(at, at + tr.doc.nodeAt(at)!.nodeSize)
    const r = check(md, tr.doc)
    expect(r.wrong).toEqual([])
    expect(r.unknown).toBe(0)
  })
})
