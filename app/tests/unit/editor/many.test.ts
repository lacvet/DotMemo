// @vitest-environment happy-dom
import './harness'
import { AllSelection, TextSelection } from '@tiptap/pm/state'
import { CellSelection } from '@tiptap/pm/tables'
import { afterEach, describe, expect, test } from 'vitest'
import { applyMark, applyStyle, type BlockKind, clearMarks, sizeOf, turnInto } from '../../../src/renderer/src/features/editor/commands'
import { runEditorCommand } from '../../../src/renderer/src/features/editor/input'
import { Rich } from '../../../src/renderer/src/features/editor/rich'
import { createUi } from '../../../src/renderer/src/features/editor/ui'

const alive: Rich[] = []
function open(md: string): Rich {
  const element = document.createElement('div')
  document.body.append(element)
  let r: Rich | null = null
  r = new Rich({
    element, ui: createUi(), entryId: 'e1', editable: true, canToggle: () => true, paragraphFocus: () => false,
    keys: { settings: () => ({}), snippets: () => ({}), command: (id) => runEditorCommand(r!.view, id) }, onChange: () => {}
  }, md)
  alive.push(r)
  return r
}
afterEach(() => {
  for (const r of alive.splice(0)) r.destroy()
  document.body.replaceChildren()
})
function at(r: Rich, text: string, after: boolean): number {
  let hit = -1
  r.view.state.doc.descendants((n, p) => { if (hit < 0 && n.isText && n.text!.includes(text)) hit = p + n.text!.indexOf(text) + (after ? text.length : 0) })
  if (hit < 0) throw new Error(`없음: ${text}`)
  return hit
}
const pick = (r: Rich, a: string, b: string): void => r.view.dispatch(r.view.state.tr.setSelection(TextSelection.create(r.view.state.doc, at(r, a, false), at(r, b, true))))
const picked = (r: Rich): string => r.view.state.doc.textBetween(r.view.state.selection.from, r.view.state.selection.to, '|')
/** 잃으면 안 되는 것: 글자, 그림과 기록 링크 같은 조각, 링크 주소. 콜아웃의 제목은 따로 센다 */
function held(r: Rich): { text: string; titles: string[] } {
  const out: string[] = [], titles: string[] = []
  r.view.state.doc.descendants((n) => {
    if (n.isText) out.push(n.text!.replace(/\s/g, ''), ...n.marks.filter((m) => m.type.name === 'link').map((m) => String(m.attrs['href'])))
    else if (n.type.name === 'callout' && n.attrs['title']) titles.push(String(n.attrs['title']))
    else if (n.isInline && n.isLeaf && n.type.name !== 'hardBreak') out.push(`<${n.type.name}>`)
  })
  return { text: out.join(''), titles }
}
/** 콜아웃이 풀렸으면 제목은 글로 남아 있어야 한다 */
function kept(r: Rich, was: ReturnType<typeof held>, why: string): void {
  const now = held(r)
  let { text } = now
  for (const t of was.titles) {
    const i = now.titles.indexOf(t)
    if (i >= 0) now.titles.splice(i, 1)
    else {
      expect(text, why).toContain(t)
      text = text.replace(t, '')
    }
  }
  expect(text, why).toBe(was.text)
}
/** 바꾸고, 고른 글이 그대로 골라져 있고, 한 번에 되돌아가는지 본다 */
function turn(md: string, a: string, b: string, kind: BlockKind): string {
  const r = open(md)
  pick(r, a, b)
  const before = picked(r)
  expect(turnInto(r.view, kind)).toBe(true)
  r.view.state.doc.check()
  expect(picked(r)).toBe(before)
  const out = r.markdown()
  expect(turnInto(r.view, kind)).toBe(false)
  runEditorCommand(r.view, 'undo')
  expect(r.markdown()).toBe(md)
  return out
}

describe('여러 줄의 종류를 한 번에', () => {
  test.each<[string, string, string, string, BlockKind, string]>([
    ['제목과 본문을 제목으로', '# 가\n\n나\n\n다\n', '가', '다', 'h1', '# 가\n\n# 나\n\n# 다\n'],
    ['목록이 낀 본문을 제목으로', '가\n\n- 나\n- 다\n\n라\n', '가', '라', 'h2', '## 가\n\n## 나\n\n## 다\n\n## 라\n'],
    ['목록이 낀 본문을 본문으로', '가\n\n- 나\n- 다\n\n라\n', '가', '라', 'text', '가\n\n나\n\n다\n\n라\n'],
    ['목록이 낀 본문을 할 일로', '가\n\n- 나\n- [x] 다\n\n라\n', '가', '라', 'task', '- [ ] 가\n- [ ] 나\n- [x] 다\n- [ ] 라\n'],
    ['여러 목록과 본문을 번호로', '- 가\n\n1. 나\n\n가운데\n\n- [ ] 다\n', '가', '다', 'ordered', '1. 가\n2. 나\n3. 가운데\n4. 다\n'],
    ['겹친 목록과 본문을 글머리로', '- [ ] 가\n  - [ ] 나\n\n다\n', '가', '다', 'bullet', '- 가\n  - 나\n- 다\n'],
    ['겹친 목록을 본문으로', '- 가\n  - 나\n    - 하\n- 다\n', '가', '다', 'text', '가\n\n나\n\n하\n\n다\n'],
    ['인용이 낀 본문을 할 일로', '가\n\n> 나\n\n다\n', '가', '다', 'task', '- [ ] 가\n- [ ] 나\n- [ ] 다\n'],
    ['인용이 낀 본문을 인용으로', '가\n\n> 나\n\n다\n', '가', '다', 'quote', '> 가\n>\n> 나\n>\n> 다\n'],
    ['목록이 낀 본문을 인용으로', '가\n\n- 나\n\n다\n', '가', '다', 'quote', '> 가\n>\n> - 나\n>\n> 다\n'],
    ['표는 그대로 둔다', '가\n\n|나|너|\n|-|-|\n|다|더|\n\n라\n', '가', '라', 'h1', '# 가\n\n|나|너|\n|-|-|\n|다|더|\n\n# 라\n'],
    ['고르지 않은 항목은 목록으로 남는다', '- 앞\n- 가\n- 뒤\n\n나\n\n끝\n', '뒤', '나', 'h3', '- 앞\n- 가\n\n### 뒤\n\n### 나\n\n끝\n'],
    ['고르지 않은 항목의 번호 목록은 그대로다', '1. 앞\n2. 가\n\n나\n', '가', '나', 'task', '1. 앞\n\n- [ ] 가\n- [ ] 나\n'],
    ['겹친 항목부터 고르면 윗줄은 남는다', '- 앞\n  - 가\n\n나\n', '가', '나', 'text', '- 앞\n\n가\n\n나\n'],
    ['콜아웃은 종류와 제목을 지닌 채 안의 글만 바뀐다', '가\n\n> [!WARNING] 이름\n> 나\n', '가', '나', 'h2', '## 가\n\n> [!WARNING] 이름\n> ## 나\n'],
    ['콜아웃 둘을 할 일로', '> [!TIP] 하나\n> 가\n\n> [!WARNING]- 둘\n> 나\n', '가', '나', 'task', '> [!TIP] 하나\n> - [ ] 가\n\n> [!WARNING]- 둘\n> - [ ] 나\n'],
    ['콜아웃이 낀 본문을 인용으로', '가\n\n> [!WARNING] 이름\n> 나\n\n다\n', '가', '다', 'quote', '> 가\n>\n> > [!WARNING] 이름\n> > 나\n>\n> 다\n'],
    ['콜아웃 안의 목록과 본문을 인용으로', '> [!TIP] 하나\n> 가\n>\n> - 나\n', '가', '나', 'quote', '> [!TIP] 하나\n> > 가\n> >\n> > - 나\n'],
    ['인용 안의 콜아웃을 제목으로', '> 가\n>\n> > [!TIP] 하나\n> > 나\n', '가', '나', 'h1', '> # 가\n>\n> > [!TIP] 하나\n> > # 나\n']
  ])('%s', (_, md, a, b, kind, want) => expect(turn(md, a, b, kind)).toBe(want))
  test('토글은 접힌 채로 두고 안의 글만 바꾼다', () => {
    expect(turn('앞\n\n<details>\n<summary>제목</summary>\n\n안쪽\n\n</details>\n\n뒤\n', '앞', '뒤', 'h2')).toContain('<summary>제목</summary>\n\n## 안쪽')
  })
  test('콜아웃으로 묶을 때 이미 콜아웃인 것은 그대로 둔다', () => {
    const out = turn('가\n\n나\n\n> [!WARNING] 이름\n> # 다\n\n라\n', '가', '라', 'callout')
    expect(out).toContain('\n\n> [!WARNING] 이름\n> # 다\n\n')
    expect(out.match(/NOTE/g)).toHaveLength(2)
  })
  test('콜아웃 안의 목록과 본문을 본문으로 바꾸어도 콜아웃 안에 남는다', () => {
    const r = open('> [!TIP] 하나\n> 가\n>\n> - 나\n')
    pick(r, '가', '나')
    expect(turnInto(r.view, 'text')).toBe(true)
    expect(r.markdown()).toBe('> [!TIP] 하나\n> 가\n>\n> 나\n')
  })
  test.each<[BlockKind, string]>([['text', '이름\n\n가\n'], ['h2', '이름\n\n## 가\n'], ['bullet', '이름\n\n- 가\n'], ['quote', '이름\n\n> 가\n']])('콜아웃을 %s로 풀면 제목이 글로 남는다', (kind, want) => {
    const md = '> [!WARNING] 이름\n> 가\n'
    const r = open(md)
    pick(r, '가', '가')
    expect(turnInto(r.view, kind)).toBe(true)
    expect(picked(r)).toBe('가')
    expect(r.markdown()).toBe(want)
    runEditorCommand(r.view, 'undo')
    expect(r.markdown()).toBe(md)
  })
  test('토글은 인용에 통째로 들어간다', () => {
    const out = turn('앞\n\n<details>\n<summary>제목</summary>\n\n안쪽\n\n</details>\n\n뒤\n', '앞', '뒤', 'quote')
    expect(out).toContain('> <summary>제목</summary>\n>\n> 안쪽')
  })
  test('코드로 바꿀 때 그림과 링크가 든 줄은 그대로 둔다', () => {
    const r = open('- 가\n\n**나**\\\n너\n\n![](a.png)\n\n[글](https://a.b) [[기록]] $x$\n\n다\n')
    pick(r, '가', '다')
    expect(turnInto(r.view, 'code')).toBe(true)
    expect(r.markdown()).toBe('```\n가\n```\n\n```\n나\n너\n```\n\n![](a.png)\n\n[글](https://a.b) [[기록]] $x$\n\n```\n다\n```\n')
    const one = open('![](a.png) 옆\n')
    pick(one, '옆', '옆')
    expect(turnInto(one.view, 'code')).toBe(false)
    const two = open('앞\n\n[[기록]] 옆\n')
    pick(two, '앞', '옆')
    expect(turnInto(two.view, 'code')).toBe(true)
    expect(two.markdown()).toBe('```\n앞\n```\n\n[[기록]] 옆\n')
  })
  test('모두 고르면 문서 전체가 바뀐다', () => {
    const r = open('# 가\n\n- 나\n\n다\n')
    r.view.dispatch(r.view.state.tr.setSelection(new AllSelection(r.view.state.doc)))
    expect(turnInto(r.view, 'bullet')).toBe(true)
    expect(r.markdown()).toBe('- 가\n- 나\n- 다\n')
  })
  test('무엇을 골라 무엇으로 바꾸어도 글자가 빠지지 않고 되돌아간다', () => {
    const parts = ['# 제목', '본문 **굵게**', '- 하나\n- 둘\n  - 셋\n    1. 넷\n- 다섯', '1. 첫째\n2. 둘째', '> 인용\n>\n> - 안쪽', '|머리|칸|\n|-|-|\n|값|수|', '- [ ] 할일\n- [x] 끝남', '```\n코드\n둘째줄\n```', '---', '<details>\n<summary>접기</summary>\n\n숨김\n\n</details>',
      '> [!WARNING] 이름\n> 주의\n>\n> - 안\n> - 밖', '> - 겉\n>\n> > [!TIP]- 겹\n> > 속', '- 항목\n\n  > [!INFO] 든\n  > 칸', '앞 ![](a.png) 뒤', '[글](https://a.b) [[기록]] $x$']
    let seed = 7
    const next = (n: number): number => (seed = (seed * 48271) % 2147483647) % n
    for (let i = 0; i < 400; i++) {
      // 나란한 같은 종류의 목록은 편집기가 고칠 때마다 하나로 이으므로 되돌려도 달라 보인다
      const taken = Array.from({ length: 2 + next(4) }, () => parts[next(parts.length)]!)
      const md = `${taken.filter((x, i) => !/^[-1]\.? /.test(x) || x[0] !== taken[i - 1]?.[0]).join('\n\n')}\n`
      const r = open(md)
      const spots: number[] = []
      r.view.state.doc.descendants((n, p) => { if (n.isText) spots.push(p + next(n.nodeSize + 1)) })
      if (!spots.length) continue
      const [a, b] = [spots[next(spots.length)]!, spots[next(spots.length)]!].sort((x, y) => x - y)
      r.view.dispatch(r.view.state.tr.setSelection(TextSelection.between(r.view.state.doc.resolve(a!), r.view.state.doc.resolve(b!))))
      const [was, before] = [held(r), r.view.state.doc]
      const kind = (['text', 'h1', 'h2', 'bullet', 'ordered', 'task', 'quote', 'callout', 'code'] as const)[next(9)]!
      const did = turnInto(r.view, kind)
      r.view.state.doc.check()
      kept(r, was, `${kind}: ${md}`)
      // 저장했다가 다시 열어도 글자가 그대로다
      kept(open(r.markdown()), was, `${kind}: ${md}`)
      alive.pop()!.destroy()
      if (did) runEditorCommand(r.view, 'undo')
      expect(r.view.state.doc.eq(before), `${kind}: ${md}`).toBe(true)
      r.destroy()
      alive.splice(alive.indexOf(r), 1)
    }
  })
})

describe('고른 글자의 서식을 한 번에', () => {
  test('일부만 굵으면 모두 굵게, 모두 굵으면 모두 뺀다. 코드는 건드리지 않는다', () => {
    const r = open('```\n코드\n```\n\n**가** 나\n\n- 다\n')
    pick(r, '코드', '다')
    expect(applyMark(r.view, 'bold')).toBe(true)
    expect(r.markdown()).toBe('```\n코드\n```\n\n**가 나**\n\n- **다**\n')
    applyMark(r.view, 'bold')
    expect(r.markdown()).toBe('```\n코드\n```\n\n가 나\n\n- 다\n')
  })
  test('크기는 한 겹만 남고 색과 함께 쓴다', () => {
    const r = open('가 <span style="color:#e04040">나</span>\n\n- 다\n')
    pick(r, '가', '다')
    expect(sizeOf(r.view.state)).toBe('')
    applyStyle(r.view, 'font-size', '1.5em')
    applyStyle(r.view, 'font-size', '2em')
    expect(sizeOf(r.view.state)).toBe('2em')
    expect(r.markdown().match(/font-size/g)!.length).toBeLessThanOrEqual(3)
    expect(r.markdown()).not.toContain('1.5em')
    expect(r.markdown()).toContain('color:#e04040')
    applyStyle(r.view, 'color', null)
    expect(r.markdown()).toContain('font-size:2em')
    expect(r.markdown()).not.toContain('color')
    applyStyle(r.view, 'font-size', null)
    expect(r.markdown()).toBe('가 나\n\n- 다\n')
  })
  test('한 태그에 함께 적힌 모양은 그것만 뺀다', () => {
    const r = open('<span style="color:red; font-size:20px">가</span>\n')
    pick(r, '가', '가')
    applyStyle(r.view, 'color', null)
    expect(r.markdown()).toBe('<span style="font-size:20px">가</span>\n')
  })
  test('표의 칸을 고르면 고른 칸만 바뀐다', () => {
    const r = open('|가|나|\n|-|-|\n|다|라|\n')
    const cell = (text: string): number => { const $p = r.view.state.doc.resolve(at(r, text, false)); return $p.before($p.depth - 1) }
    r.view.dispatch(r.view.state.tr.setSelection(CellSelection.create(r.view.state.doc, cell('가'), cell('다'))))
    applyStyle(r.view, 'color', '#e04040')
    expect(r.markdown()).toMatch(/가<\/span>.*\|나\|[\s\S]*다<\/span>.*\|라\|/)
    expect(r.markdown().match(/<span/g)).toHaveLength(2)
    clearMarks(r.view)
    expect(r.markdown()).not.toContain('span')
  })
})
