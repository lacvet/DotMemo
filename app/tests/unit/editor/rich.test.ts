// @vitest-environment happy-dom
import { calls, on, paths } from './harness'
import { TextSelection } from '@tiptap/pm/state'
import type { Node } from '@tiptap/pm/model'
import { afterEach, describe, expect, test } from 'vitest'
import { splitLines } from '../../../src/renderer/src/features/editor/engine/lines'
import { parseSource } from '../../../src/renderer/src/features/editor/engine/blocks'
import { deleteBlock, duplicateBlock, moveBlock, tableOps, turnInto, turnBlock, applyMark, applyStyle, setLink, type BlockKind } from '../../../src/renderer/src/features/editor/commands'
import { runEditorCommand } from '../../../src/renderer/src/features/editor/input'
import { findKey, type FindOptions } from '../../../src/renderer/src/features/editor/plugins'
import { Rich } from '../../../src/renderer/src/features/editor/rich'
import { createUi } from '../../../src/renderer/src/features/editor/ui'
import { editTaskLine } from '../../../src/main/repos/task-lines'
import { parseTasks } from '../../../src/main/repos/tasks'
import { atItems, dateItems, dueItems, filterSlash, matchScore, slashItems } from '../../../src/renderer/src/features/editor/items'
import { useToasts } from '../../../src/renderer/src/lib/toast'
import { parseQuickTask } from '../../../src/shared/quick-task'
import { scanTasks } from '../../../src/shared/task-scan'
import { addDays, localDate } from '../../../src/shared/text'
import { readLine } from '../../../src/renderer/src/features/editor/task-words'
import { readFileLink, TOO_BIG } from '../../../src/shared/file-link'
import { FIXTURES, fixture } from './fixtures'

const alive: Rich[] = []
function open(md: string, o: { snippets?: Record<string, string>; editable?: boolean; canToggle?: boolean; settings?: Record<string, string> } = {}): Rich & { changes: () => number; ui: ReturnType<typeof createUi> } {
  const element = document.createElement('div')
  document.body.append(element)
  const ui = createUi()
  let n = 0
  let r: Rich | null = null
  r = new Rich({
    element, ui, entryId: 'e1', editable: o.editable ?? true, canToggle: () => o.canToggle ?? true, paragraphFocus: () => false,
    keys: { settings: () => o.settings ?? {}, snippets: () => o.snippets ?? {}, command: (id) => runEditorCommand(r!.view, id) },
    onChange: () => void n++
  }, md)
  alive.push(r)
  return Object.assign(r, { changes: () => n, ui })
}
afterEach(() => {
  for (const r of alive.splice(0)) r.destroy()
  document.body.replaceChildren()
})
/** 문서에서 글자가 나타나는 위치. 뒤(after)에 커서를 둔다 */
function at(r: Rich, text: string, after = true): number {
  let hit = -1
  r.view.state.doc.descendants((n, p) => {
    if (hit < 0 && n.isText && n.text!.includes(text)) hit = p + n.text!.indexOf(text) + (after ? text.length : 0)
  })
  if (hit < 0) throw new Error(`없음: ${text}`)
  return hit
}
const cursor = (r: Rich, a: number, b = a): void => r.view.dispatch(r.view.state.tr.setSelection(TextSelection.create(r.view.state.doc, a, b)))
const pick = (r: Rich, text: string): void => cursor(r, at(r, text, false), at(r, text))
/** 키보드로 치는 것과 같은 길을 지난다 */
function type(r: Rich, text: string): void {
  for (const c of text) {
    if (c === '\n') {
      key(r, 'Enter')
      continue
    }
    const { from, to } = r.view.state.selection
    if (!r.view.someProp('handleTextInput', (f) => f(r.view, from, to, c, () => r.view.state.tr.insertText(c, from, to)))) r.view.dispatch(r.view.state.tr.insertText(c, from, to))
  }
}
function key(r: Rich, k: string, mod: KeyboardEventInit = {}): boolean {
  const e = new KeyboardEvent('keydown', { key: k, code: /^[a-z]$/i.test(k) ? `Key${k.toUpperCase()}` : k, bubbles: true, cancelable: true, ...mod })
  return !!r.view.someProp('handleKeyDown', (f) => f(r.view, e))
}
function paste(r: Rich, d: { text?: string; html?: string; files?: File[] }): void {
  const data = { getData: (t: string) => (t === 'text/plain' ? (d.text ?? '') : t === 'text/html' ? (d.html ?? '') : ''), files: d.files ?? [], types: [...(d.text ? ['text/plain'] : []), ...(d.html ? ['text/html'] : [])], items: [] }
  const e = Object.assign(new Event('paste', { bubbles: true, cancelable: true }), { clipboardData: data })
  r.view.dom.dispatchEvent(e)
}
const tick = (ms = 0): Promise<void> => new Promise((f) => setTimeout(f, ms))
const chunks = (src: string): { from: number; to: number }[] => {
  const lines = splitLines(src)
  const pos = [0]
  for (const l of lines) pos.push(pos.at(-1)! + l.t.length + l.e.length)
  return parseSource(src).map((b) => ({ from: pos[b.s]!, to: pos[b.e]! - lines[b.e - 1]!.e.length }))
}
const solid = (doc: Node): { node: Node; pos: number }[] => {
  const out: { node: Node; pos: number }[] = []
  doc.forEach((node, pos) => void (!(node.type.name === 'paragraph' && !node.content.size) && out.push({ node, pos })))
  return out
}

describe('실제 편집기 인스턴스', () => {
  test.each(FIXTURES)('%s: 열고 저장하면 바이트가 같다', (_n, src) => {
    const r = open(src)
    expect(r.markdown()).toBe(src)
    // 초점과 커서 이동은 편집이 아니다
    cursor(r, r.view.state.doc.content.size - 1)
    r.view.dispatch(r.view.state.tr.setMeta('x', 1))
    expect(r.markdown()).toBe(src)
    expect(r.changes()).toBe(0)
  })
  test.each(FIXTURES.filter(([, s]) => s.trim()))('%s: 한 블록에 글자를 쓰면 밖의 바이트가 같고, 되돌리면 처음과 같다', (_n, src) => {
    const cs = chunks(src)
    const r = open(src)
    const blocks = solid(r.view.state.doc)
    expect(blocks.length).toBe(cs.length)
    blocks.forEach(({ node, pos }, i) => {
      const spots: number[] = node.isTextblock ? [pos + 1] : []
      node.descendants((n, p) => void (n.isTextblock && spots.push(pos + 1 + p + 1)))
      for (const p of spots) {
        cursor(r, p)
        type(r, '가')
        const out = r.markdown()
        const c = cs[i]!
        expect(out).not.toBe(src)
        expect(out.slice(0, c.from), `${i} 앞`).toBe(src.slice(0, c.from))
        expect(out.slice(out.length - (src.length - c.to)), `${i} 뒤`).toBe(src.slice(c.to))
        runEditorCommand(r.view, 'undo')
        expect(r.markdown(), `${i} 실행 취소`).toBe(src)
      }
    })
  })
  test('화면에 그려진 내용은 문서를 바꾸지 않는다', async () => {
    const r = open(FIXTURES.map(([, s]) => s.replace(/\r\n?/g, '\n')).join('\n\n'))
    const before = r.markdown()
    await tick(30)
    expect(r.markdown()).toBe(before)
    expect(r.changes()).toBe(0)
  })
})

describe('명세 5절 필수 단언', () => {
  const marks = (r: Rich, sel: string): string[] => [...r.view.dom.querySelectorAll<HTMLElement>(sel)].map((e) => e.dataset['date'] ?? e.dataset['title'] ?? '')
  // 명세는 3개지만 할 일 동기화가 들여쓰기·다른 글머리·[X]까지 넓혀 읽는다. 화면은 실제 동기화와 같아야 한다
  test('f14 마감일 표시는 할 일 동기화가 읽는 것과 같다', () => {
    const src = fixture('f14')
    expect(marks(open(src), '.due')).toEqual(parseTasks(src).map((t) => t.due))
    expect(marks(open('> - [ ] 인용 안 >2026-04-10\n\n1. [ ] 번호 >2026-04-11\n\n문단 >2026-04-10\n'), '.due')).toEqual(['2026-04-11'])
  })
  test('f23 수식 2개', () => {
    const got: string[] = []
    open(fixture('f23')).view.state.doc.descendants((n) => void (n.type.name.startsWith('math') && got.push(n.attrs['tex'] as string)))
    expect(got).toEqual(['E = mc^2', 'a_1'])
  })
  test('f24 첫 줄의 위키링크', () => expect(marks(open(fixture('f24')), '.wiki').slice(0, 3)).toEqual(['다른 기록 제목', '2026년 04월 13일', 'A_B*C 특수문자']))
  test('f25 블록 참조', () => {
    const got: string[] = []
    open(fixture('f25')).view.state.doc.descendants((n) => void (n.type.name === 'blockRef' && got.push(n.attrs['id'] as string)))
    expect(got[0]).toBe('85d378')
    expect(got).toContain('ffffff')
  })
  test.each([['f29', 3], ['f30', 2], ['f32', 2], ['f34', 7]])('%s 첨부 %i개', (id, n) => {
    let got = 0
    open(fixture(id)).view.state.doc.descendants((x) => void (['image', 'fileLink'].includes(x.type.name) && /^(?:[a-z]:|\\\\)/i.test(x.attrs['dest'] as string) && got++))
    expect(got).toBe(n)
  })
})

describe('입력 규칙', () => {
  test.each([
    ['# 제목', '# 제목'],
    ['### 제목', '### 제목'],
    ['- 하나\n둘', '- 하나\n- 둘'],
    ['* 하나', '* 하나'],
    ['3. 셋\n넷', '3. 셋\n4. 넷'],
    ['[] 할 일\n다음', '- [ ] 할 일\n- [ ] 다음'],
    ['- [x] 끝', '- [x] 끝'],
    ['> 인용', '> 인용'],
    ['**굵게** 뒤', '**굵게** 뒤'],
    ['앞 *기울임* 뒤', '앞 *기울임* 뒤'],
    ['~~취소~~ ==강조== `코드` 끝', '~~취소~~ ==강조== `코드` 끝'],
    ['[[기록]] 뒤', '[[기록]] 뒤'],
    ['값 $a^2$ 끝', '값 $a^2$ 끝'],
    ['가격 $5 그리고 $6', '가격 $5 그리고 $6'],
    ['[이름](https://a.b/c) 뒤', '[이름](https://a.b/c) 뒤'],
    ['```js\nlet a', '```js\nlet a\n```'],
    ['---\n글', '---\n\n글'],
    ['snake_case_name 그대로', 'snake_case_name 그대로'],
    ['2 * 3 * 4', '2 * 3 * 4']
  ])('%j', (typed, md) => {
    const r = open('')
    cursor(r, 1)
    type(r, typed)
    expect(r.markdown().trimEnd()).toBe(md)
    // 다시 열어도 같은 문서다
    expect(open(r.markdown()).markdown()).toBe(r.markdown())
  })
  test('서식 뒤에 쓰는 글자에는 서식이 붙지 않는다', () => {
    const r = open('')
    cursor(r, 1)
    type(r, '**가** 나')
    expect(r.view.dom.querySelector('strong')!.textContent).toBe('가')
  })
  test('규칙은 실행 취소로 되돌린다', () => {
    const r = open('')
    cursor(r, 1)
    type(r, '# ')
    expect(r.view.state.doc.firstChild!.type.name).toBe('heading')
    runEditorCommand(r.view, 'undo')
    expect(r.view.state.doc.firstChild!.type.name).toBe('paragraph')
  })
})

describe('키', () => {
  test('목록: Tab 들여쓰기, Shift+Tab, 빈 항목 Enter로 나가기', () => {
    const r = open('- 하나\n- 둘\n')
    cursor(r, at(r, '둘'))
    key(r, 'Tab')
    expect(r.markdown()).toBe('- 하나\n  - 둘\n')
    key(r, 'Tab', { shiftKey: true })
    expect(r.markdown()).toBe('- 하나\n- 둘\n')
    type(r, '\n')
    type(r, '\n')
    type(r, '글')
    expect(r.markdown()).toBe('- 하나\n- 둘\n\n글\n')
  })
  test('Backspace: 체크 → 목록 → 문단, 제목 → 문단', () => {
    const r = open('- [ ] 일\n\n# 제목\n')
    cursor(r, at(r, '일', false))
    key(r, 'Backspace')
    expect(r.markdown()).toBe('- 일\n\n# 제목\n')
    key(r, 'Backspace')
    expect(r.markdown()).toBe('일\n\n# 제목\n')
    cursor(r, at(r, '제목', false))
    key(r, 'Backspace')
    expect(r.markdown()).toBe('일\n\n제목\n')
  })
  test('체크 상자를 누르면 그 줄만 바뀐다', async () => {
    const src = '- [ ] 하나 >2026-04-10\r\n- [ ] 둘\r\n\r\n  \r\n끝'
    const r = open(src)
    r.view.dom.querySelectorAll('input')[1]!.click()
    await tick(5)
    expect(r.markdown()).toBe(src.replace('[ ] 둘', `[x] 둘 ✅ ${localDate()}`))
    r.view.dom.querySelectorAll('input')[1]!.click()
    await tick(5)
    expect(r.markdown()).toBe(src)
  })
  test('읽기 모드에서도 체크할 수 있고, 잠긴 기록에서는 안 된다', async () => {
    const r = open('- [ ] 일', { editable: false })
    r.view.dom.querySelector('input')!.click()
    await tick(5)
    expect(r.markdown()).toBe(`- [x] 일 ✅ ${localDate()}`)
    const locked = open('- [ ] 일', { editable: false, canToggle: false })
    locked.view.dom.querySelector('input')!.click()
    await tick(5)
    expect(locked.markdown()).toBe('- [ ] 일')
  })
  test('표: Tab은 다음 칸, 마지막 칸에서는 새 행, Enter는 아래 칸', () => {
    const r = open('| 가 | 나 |\n|---|:-:|\n| 1 | 2 |\n')
    cursor(r, at(r, '1'))
    key(r, 'Tab')
    type(r, '둘')
    expect(r.markdown()).toBe('| 가 | 나 |\n|---|:-:|\n| 1 | 둘 |\n')
    key(r, 'Tab')
    type(r, '새')
    expect(r.markdown()).toBe('| 가 | 나 |\n|---|:-:|\n| 1 | 둘 |\n| 새 |  |\n')
    cursor(r, at(r, '가'))
    key(r, 'Enter')
    type(r, '아래')
    expect(r.markdown()).toContain('| 아래 | 둘 |')
  })
  test('Alt+↓로 블록을 옮기면 원문이 따라간다', () => {
    const r = open('*하나*\n\n__둘__\n\n셋\n')
    cursor(r, at(r, '하나'))
    key(r, 'ArrowDown', { altKey: true })
    expect(r.markdown()).toBe('__둘__\n\n*하나*\n\n셋\n')
  })
  test('위키링크에서 Backspace는 글자로 푼다', () => {
    const r = open('[[기록 제목]]')
    cursor(r, 2)
    key(r, 'Backspace')
    expect(r.view.state.doc.textContent).toBe('[[기록 제목')
    expect(r.ui.getState().suggest).toMatchObject({ kind: 'wiki', query: '기록 제목' })
  })
  test('스니펫', () => {
    const r = open('', { snippets: { ';인사': '안녕하세요\n반갑습니다', ';할일': '- [ ] 하나\n- [ ] 둘' } })
    cursor(r, 1)
    type(r, ';인사')
    key(r, 'Tab')
    expect(r.markdown()).toBe('안녕하세요\n반갑습니다')
    type(r, '\n;할일')
    key(r, 'Tab')
    expect(r.markdown()).toBe('안녕하세요\n반갑습니다\n\n- [ ] 하나\n- [ ] 둘')
  })
  test('서식 단축키', () => {
    const r = open('가나 다라\n')
    pick(r, '가나')
    key(r, 'b', { metaKey: true })
    expect(r.markdown()).toBe('**가나** 다라\n')
    key(r, 'b', { metaKey: true })
    expect(r.markdown()).toBe('가나 다라\n')
  })
})

describe('/ 메뉴 검색', () => {
  test('초성은 영문 자판으로 읽은 것보다 앞선다', () => {
    expect(matchScore('ㅈㅁ', '제목 1', 'h1 heading')).toBeLessThan(matchScore('ㅈㅁ', '경고', 'callout warning')!)
    expect(matchScore('ㅗ1', '제목 1', 'h1 heading')).not.toBeNull()
    expect(matchScore('젬', '제목 1')).toBe(1)
    expect(matchScore('ㅊㅋ', '제목 1')).toBeNull()
  })
})

describe('날짜 자동 완성', () => {
  test('고르면 친 글자를 바꾼다. 날짜를 끝까지 쳤으면 뜨지 않는다', () => {
    const r = open('- [ ] 일')
    cursor(r, at(r, '일'))
    type(r, ' >12/31')
    const q = r.ui.getState().suggest!
    expect(q).toMatchObject({ kind: 'due', query: '12/31' })
    dateItems(q.query, true)[0]!.run(r.view, q)
    expect(r.markdown()).toMatch(/^- \[ \] 일 >\d{4}-12-31$/)
    expect(dateItems('2026-12-31', true)).toEqual([])
  })
})

describe('맡긴 사람', () => {
  test('띄어 쓴 이름을 고르면 _로 적고, 고치고 저장해도 \\가 붙지 않는다', () => {
    const r = open('- [ ] 견적\n')
    cursor(r, at(r, '견적'))
    type(r, ' @김 대')
    const q = r.ui.getState().suggest!
    expect(q).toMatchObject({ kind: 'date', query: '김 대', inTask: true })
    atItems(q.query, ['김_대리'])[0]!.run(r.view, q)
    type(r, '14:00 @kim_sj')
    expect(r.markdown()).toBe('- [ ] 견적 @김_대리 14:00 @kim_sj\n')
    const md = '- [ ] 자료 요청 @김_대리 14:00 (매주 금) >2026-12-25\n'
    const s = open(md)
    cursor(s, at(s, '자료'))
    type(s, '집')
    expect(s.markdown()).toBe(md.replace('자료', '자료집'))
    // 날짜는 그대로 열린다
    cursor(s, at(s, '자료집'))
    type(s, ' @정서연 >내')
    expect(s.ui.getState().suggest).toMatchObject({ kind: 'due', query: '내' })
  })
  const chips = (md: string): string[] => [...open(md).view.dom.querySelectorAll('.person')].map((e) => e.textContent!)
  test('할 일 첫 줄의 끝에 적은 이름만 표시한다', () => {
    expect(chips('- [ ] 업체 전화 @정서연 14:00-15:00 (매주 금) >2026-12-25\n- [x] 자료 @김대리\n')).toEqual(['@정서연', '@김대리'])
    expect(chips('- [ ] **견적** 받기 @정서연\n')).toEqual(['@정서연'])
    expect(chips('@정서연\n\n- 목록 @정서연\n- [ ] 메일 @정서연 님께 보내기\n- [ ] 이름 `@정서연`\n\n> - [ ] 인용 @정서연\n')).toEqual([])
  })
  test('할 일 줄에서만 사람을 권하고, 고르면 이름을 적는다', () => {
    const r = open('- [ ] 견적\n\n글\n')
    cursor(r, at(r, '견적'))
    type(r, ' @정')
    const q = r.ui.getState().suggest!
    expect(q).toMatchObject({ kind: 'date', query: '정', inTask: true })
    const items = atItems(q.query, ['김대리', '정서연'])
    expect(items.map((x) => x.label)).toEqual(['정서연'])
    items[0]!.run(r.view, q)
    expect(r.markdown()).toBe('- [ ] 견적 @정서연 \n\n글\n')
    expect(atItems('', ['정서연']).map((x) => x.group)).toEqual(['맡긴 사람', ...dateItems('', false).map(() => '날짜')])
    // 이름을 끝까지 치면 Enter가 줄바꿈으로 남는다
    expect(atItems('정서연', ['정서연'])).toEqual([])
    // 띄어 쓴 이름은 어떻게 쳐도 찾고, 뒤에 이어 적은 할 일에서는 열리지 않는다
    for (const q of ['김 대리', '김대리', '김_대', '김 대', 'ㄱㄷ']) expect(atItems(q, ['정서연', '김_대리', 'kim_sj'])[0]).toMatchObject({ id: '@김_대리', label: '김 대리' })
    expect(atItems('kim_', ['kim_sj'])[0]).toMatchObject({ label: 'kim_sj' })
    expect(atItems('정서연 내일', ['정서연'])).toEqual([])
    expect(atItems('김 이번', ['김_대리'])).toEqual([])
    cursor(r, at(r, '글'))
    type(r, ' @정')
    expect(r.ui.getState().suggest!.inTask).toBeUndefined()
    type(r, ' 서')
    expect(r.ui.getState().suggest).toBeNull()
  })
})

describe('결정', () => {
  test('/결정은 성공 상자를 만들고 제목 대신 내용을 앞세운다', () => {
    const r = open('')
    const item = filterSlash(slashItems({ ui: r.ui }), '결정')[0]!
    expect(item.id).toBe('decision')
    item.run(r.view, { kind: 'slash', query: '', from: 1, to: 1 })
    type(r, '1월 15일에 연다.')
    expect(r.markdown().trimEnd()).toBe('> [!SUCCESS] 결정\n> 1월 15일에 연다.')
    expect(r.view.dom.querySelector('.callout')!.hasAttribute('data-decision')).toBe(true)
    expect([...open('> [!SUCCESS] 결정\n> A안으로 한다.\n> 문구가 짧다.\n').view.dom.querySelectorAll('.detail')].map((e) => e.textContent)).toEqual(['문구가 짧다.'])
    expect(open('> [!SUCCESS] 완료\n> 끝\n').view.dom.querySelector('.callout')!.hasAttribute('data-decision')).toBe(false)
  })
})

describe('명령', () => {
  const KINDS: BlockKind[] = ['text', 'h1', 'h2', 'task', 'bullet', 'ordered', 'quote', 'callout', 'toggle', 'code']
  test.each(KINDS.flatMap((a) => KINDS.filter((b) => b !== a).map((b) => [a, b] as const)))('%s → %s', (a, b) => {
    const r = open('앞\n\n가운데 글\n\n뒤\n')
    cursor(r, at(r, '가운데'))
    if (a !== 'text') expect(turnInto(r.view, a)).toBe(true)
    cursor(r, at(r, '가운데'))
    expect(turnInto(r.view, b)).toBe(true)
    r.view.state.doc.check()
    const md = r.markdown()
    expect(md.startsWith('앞\n\n')).toBe(true)
    expect(md.endsWith('\n\n뒤\n')).toBe(true)
    const want: Partial<Record<BlockKind, string>> = { text: '가운데 글', h1: '# 가운데 글', h2: '## 가운데 글', task: '- [ ] 가운데 글', bullet: '- 가운데 글', ordered: '1. 가운데 글', quote: '> 가운데 글', code: '```\n가운데 글\n```' }
    if (want[b]) expect(md).toBe(`앞\n\n${want[b]}\n\n뒤\n`)
    else expect(md).toContain('가운데 글')
    // 한 번에 되돌린다
    for (let i = 0; i < (a === 'text' ? 1 : 2); i++) runEditorCommand(r.view, 'undo')
    expect(r.markdown()).toBe('앞\n\n가운데 글\n\n뒤\n')
  })
  test('여러 문단을 한 번에 목록으로', () => {
    const r = open('하나\n\n둘\n\n셋\n')
    cursor(r, at(r, '하나', false), at(r, '셋'))
    turnInto(r.view, 'task')
    expect(r.markdown()).toBe('- [ ] 하나\n- [ ] 둘\n- [ ] 셋\n')
    turnInto(r.view, 'ordered')
    expect(r.markdown()).toBe('1. 하나\n2. 둘\n3. 셋\n')
    turnInto(r.view, 'text')
    expect(r.markdown()).toBe('하나\n\n둘\n\n셋\n')
  })
  test('표: 행·열·정렬·정렬 순서', () => {
    const r = open('|이름|값|\n|-|-|\n|나|10|\n|가|9|\n')
    cursor(r, at(r, '10'))
    tableOps.sort(r.view, 1)
    expect(r.markdown()).toBe('|이름|값|\n|-|-|\n|가|9|\n|나|10|\n')
    tableOps.align(r.view, 'right')
    expect(r.markdown().split('\n')[1]).toMatch(/^\|\s*-+\s*\|\s*-+:\s*\|$/)
    tableOps.colAfter(r.view)
    tableOps.rowBefore(r.view)
    expect(r.view.state.doc.firstChild!.childCount).toBe(4)
    expect(r.view.state.doc.firstChild!.child(0).childCount).toBe(3)
    r.view.state.doc.check()
    tableOps.colDelete(r.view)
    tableOps.rowDelete(r.view)
    const again = open(r.markdown())
    expect(again.view.state.doc.textContent).toBe('이름값가9나10')
    tableOps.remove(r.view)
    expect(r.markdown().trim()).toBe('')
  })
  test('블록 복제·삭제·바꾸기', () => {
    const r = open('__하나__\n\n- a\n- b\n')
    duplicateBlock(r.view, 0)
    expect(r.markdown()).toBe('__하나__\n\n__하나__\n\n- a\n- b\n')
    deleteBlock(r.view, 0)
    expect(r.markdown()).toBe('__하나__\n\n- a\n- b\n')
    turnBlock(r.view, 0, 'h2')
    expect(r.markdown()).toBe('## __하나__\n\n- a\n- b\n')
    const li = at(r, 'a', false) - 2
    deleteBlock(r.view, li)
    expect(r.markdown()).toBe('## __하나__\n\n- b\n')
    moveBlock(r.view, 1)
    r.view.state.doc.check()
  })
  test('색과 링크', () => {
    const r = open('빨강 그리고 주소\n')
    pick(r, '빨강')
    applyStyle(r.view, 'color', '#e04040')
    expect(r.markdown()).toBe('<span style="color:#e04040">빨강</span> 그리고 주소\n')
    applyStyle(r.view, 'color', null)
    expect(r.markdown()).toBe('빨강 그리고 주소\n')
    setLink(r.view, at(r, '주소', false), at(r, '주소'), 'example.com/a')
    expect(r.markdown()).toBe('빨강 그리고 [주소](https://example.com/a)\n')
  })
  test('이미지 크기를 바꾸면 기존 문법으로 저장한다', () => {
    const src = fixture('f29')
    const r = open(src)
    let pos = -1
    r.view.state.doc.descendants((n, p) => void (pos < 0 && n.type.name === 'image' && (pos = p)))
    const n = r.view.state.doc.nodeAt(pos)!
    r.view.dispatch(r.view.state.tr.setNodeMarkup(pos, null, { ...n.attrs, width: 320, raw: null }))
    const out = r.markdown()
    expect(out).toContain('#snotion-width=320')
    expect(open(out).view.state.doc.nodeAt(pos)!.attrs).toMatchObject({ width: 320, dest: n.attrs['dest'] })
    // 원래 크기로 되돌리면 처음과 같다
    r.view.dispatch(r.view.state.tr.setNodeMarkup(pos, null, { ...r.view.state.doc.nodeAt(pos)!.attrs, width: null, raw: null }))
    expect(r.markdown()).toBe(src)
  })
  test('applyMark: 이미 있으면 뺀다', () => {
    const r = open('**가나다**\n')
    pick(r, '가나다')
    applyMark(r.view, 'bold')
    expect(r.markdown()).toBe('가나다\n')
  })
})

describe('붙여넣기', () => {
  test('Markdown은 블록으로', () => {
    const r = open('앞\n')
    cursor(r, at(r, '앞'))
    paste(r, { text: '# 제목\r\n\r\n- a\r\n- b' })
    expect(r.markdown()).toBe('앞\n\n# 제목\n\n- a\n- b\n')
  })
  test('한 줄은 글 안으로', () => {
    const r = open('앞뒤\n')
    cursor(r, at(r, '앞'))
    paste(r, { text: ' **굵게** ' })
    expect(r.markdown()).toBe('앞 **굵게** 뒤\n')
  })
  test('HTML과 병합 표', () => {
    const r = open('')
    cursor(r, 1)
    paste(r, { text: 'x', html: '<h2>제목</h2><p>글 <b>굵게</b> <script>alert(1)</script></p><table><tr><td colspan="2">가</td></tr><tr><td><p>1</p><p>2</p></td><td>3</td></tr></table>' })
    expect(r.markdown()).toBe('## 제목\n\n글 **굵게**\n\n| 가 |  |\n|---|---|\n| 1<br>2 | 3 |')
  })
  test('탭으로 나뉜 표와 주소', () => {
    const r = open('')
    cursor(r, 1)
    paste(r, { text: '이름\t값\n가\t1\n나\t2\n' })
    expect(r.markdown().trim()).toBe('| 이름 | 값 |\n|---|---|\n| 가 | 1 |\n| 나 | 2 |')
    const l = open('여기 글\n')
    pick(l, '여기')
    paste(l, { text: 'https://example.com/a_b_c' })
    expect(l.markdown()).toBe('[여기](https://example.com/a_b_c) 글\n')
  })
  test('이미지를 저장하는 동안 글을 써도 자리를 지킨다', async () => {
    on('attachments', 'addBytes', async (id: never, _b: never, name: never) => {
      await tick(20)
      return { id: 'a', entryId: id, fileName: name, isImage: true, ref: `${id}/${name}` }
    })
    const r = open('앞\n\n뒤\n')
    cursor(r, at(r, '앞'))
    paste(r, { files: [new File([new Uint8Array([1, 2])], 'image.png', { type: 'image/png' })] })
    cursor(r, at(r, '앞'))
    type(r, '글')
    await tick(50)
    expect(calls['attachments']!['addBytes']).toHaveBeenCalledOnce()
    expect(r.markdown()).toMatch(/^앞글\n\n!\[paste_\d+_\d+\]\(e1\/paste_\d+_\d+\.png\)\n\n뒤\n$/)
  })
  test('복사하면 Markdown 평문이 나간다', () => {
    const r = open('# 제목\n\n__굵게__ 글\n\n- [x] 일\n')
    const text = (from: number, to: number): string => {
      cursor(r, from, to)
      return r.view.serializeForClipboard(r.view.state.selection.content()).text
    }
    expect(text(1, r.view.state.doc.content.size - 3).trim()).toBe('# 제목\n\n__굵게__ 글\n\n- [x] 일')
    expect(text(at(r, '굵게', false), at(r, ' 글'))).toBe('__굵게__ 글')
  })
})

describe('파일 링크', () => {
  const XLSX = '[견적서.xlsx](file:///C:/업무/견적서.xlsx)'
  test('경로 한 줄을 붙여 넣으면 링크가 되고, 실행 취소를 한 번 하면 글자로 돌아간다', () => {
    const r = open('앞 뒤\n')
    cursor(r, at(r, '앞 '))
    paste(r, { text: '"C:\\업무 폴더\\견적 (최종) #2 100%.xlsx"' })
    expect(r.markdown()).toBe('앞 [견적 (최종) #2 100%.xlsx](file:///C:/업무%20폴더/견적%20%28최종%29%20%232%20100%25.xlsx)뒤\n')
    runEditorCommand(r.view, 'undo')
    expect(r.view.state.doc.textContent).toBe('앞 "C:\\업무 폴더\\견적 (최종) #2 100%.xlsx"뒤')
    runEditorCommand(r.view, 'undo')
    expect(r.markdown()).toBe('앞 뒤\n')
    // 링크 뒤에 이어 쓴 글은 링크가 아니다
    paste(r, { text: 'C:\\가.txt' })
    type(r, '글')
    expect(r.markdown()).toBe('앞 [가.txt](file:///C:/가.txt)글뒤\n')
  })
  test('저장한 뒤 다시 열어도 같은 파일을 가리킨다', () => {
    for (const p of ['\\\\server\\공유 자료\\보고서 [초안]_v1_.docx', 'C:\\R&D\\a&copy;b #1.txt', 'D:\\100%\\%20.txt', '/Users/kim/가격$표$ `x` *y*.md', '\\\\server\\share\\2026.07 회의\\']) {
      const r = open('')
      cursor(r, 1)
      paste(r, { text: p })
      const md = r.markdown()
      const again = open(md)
      const seen: unknown[][] = []
      on('app', 'openFileLink', async (...a: unknown[]) => { seen.push(a); return { status: 'opened' } })
      const a = again.view.dom.querySelector('a')!
      expect(a.textContent, md).toBe(p.split(/[\\/]/).filter(Boolean).pop())
      expect(readFileLink(a.getAttribute('href')!)!.path, md).toBe(p)
      expect(again.markdown()).toBe(md)
    }
  })
  test('여러 줄이나 코드 블록 안에서는 글자로 들어간다', () => {
    const r = open('')
    cursor(r, 1)
    paste(r, { text: 'C:\\가.txt\nC:\\나.txt' })
    expect(r.view.dom.querySelector('a')).toBeNull()
    const c = open('```\n코드\n```\n')
    cursor(c, at(c, '코드'))
    paste(c, { text: 'C:\\가.txt' })
    expect(c.markdown()).toBe('```\n코드C:\\가.txt\n```\n')
  })
  test('글을 고르고 붙여 넣으면 그 글에 링크를 건다', () => {
    const r = open('견적 보기\n')
    pick(r, '견적')
    paste(r, { text: 'C:\\업무\\견적서.xlsx' })
    expect(r.markdown()).toBe('[견적](file:///C:/업무/견적서.xlsx) 보기\n')
  })
  test('기록을 여는 것만으로는 아무것도 확인하지 않고, 눌러도 기록을 만들지 않는다', async () => {
    const seen: unknown[][] = []
    on('app', 'openFileLink', async (...a: unknown[]) => { seen.push(a); return { status: 'opened' } })
    const resolve = on('attachments', 'resolve', async () => ({}))
    const create = on('entries', 'create', async () => ({ id: 'x', title: 'x' }))
    const opened = on('attachments', 'open', async () => false)
    const src = `${XLSX} <file://server/share/a.txt> [경로](C:\\업무\\a (1).txt) [이상한 주소](file:)\n`
    const r = open(src)
    await tick(20)
    expect(r.markdown()).toBe(src)
    expect([seen.length, resolve.mock.calls.length]).toEqual([0, 0])
    const click = (el: Element, mod: boolean): boolean => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: mod }))
    const links = [...r.view.dom.querySelectorAll('a')]
    // 편집 중에는 웹 링크처럼 Ctrl을 누른 채 눌러야 열린다
    click(links[0]!, false)
    expect(seen).toEqual([])
    for (const a of links) click(a, true)
    click(r.view.dom.querySelector('.file')!, false)
    await tick(20)
    expect(seen.map(([ref]) => ref)).toEqual(['file:///C:/업무/견적서.xlsx', 'file://server/share/a.txt', 'file:', 'C:\\업무\\a (1).txt'])
    expect(opened).toHaveBeenCalledOnce()
    expect(create).not.toHaveBeenCalled()
  })
  test('첨부의 옛 주소는 지금처럼 첨부로 본다', () => {
    const r = open('[a](file:///C:/SNotion/attachments/0f8fad5b-d9cb-469f-a165-70867728950e/a.pdf)\n')
    expect(r.view.dom.querySelector('.file')?.textContent).toBe('a')
  })
  test('100MB가 넘어 첨부하지 못하면 링크로 넣을 수 있다', async () => {
    const small = new File(['1'], 'a.txt')
    const big = new File(['1'], '도면.zip')
    paths.set(small, 'C:\\업무\\a.txt').set(big, 'C:\\업무\\도면.zip')
    on('attachments', 'addFiles', async (id: never, [p]: [string]) => {
      if (p.endsWith('.zip')) throw new Error(`${TOO_BIG}: 도면.zip`)
      return [{ id: 'a', entryId: id, fileName: 'a.txt', isImage: false, ref: `${id}/a.txt` }]
    })
    const r = open('글\n')
    cursor(r, at(r, '글'))
    paste(r, { files: [small, big] })
    await tick(20)
    expect(r.markdown()).toBe('글[a.txt](e1/a.txt)\n')
    const t = useToasts.getState().items.at(-1)!
    expect([t.message, t.action?.label]).toEqual([`첨부하지 못했습니다. ${TOO_BIG}: 도면.zip`, '링크로 넣기'])
    t.action!.run()
    expect(r.markdown()).toBe('글[a.txt](e1/a.txt)[도면.zip](file:///C:/업무/도면.zip)\n')
  })
  test('/ 메뉴에서 고른 파일의 링크를 넣는다', async () => {
    on('app', 'pickFile', async () => ['/Users/kim/업무/견적서.xlsx'])
    const r = open('글 \n')
    cursor(r, at(r, '글'))
    const item = filterSlash(slashItems({ ui: r.ui }), '파일 링크')[0]!
    expect(item.id).toBe('file-link')
    item.run(r.view, { from: r.view.state.selection.from } as never)
    await tick(20)
    expect(r.markdown()).toContain('[견적서.xlsx](file:///Users/kim/업무/견적서.xlsx)')
  })
  test('복사해서 다른 곳에 붙여 넣어도 링크가 남는다', () => {
    const r = open(`${XLSX}\n`)
    cursor(r, 1, r.view.state.doc.content.size - 1)
    const { dom, text } = r.view.serializeForClipboard(r.view.state.selection.content())
    expect(text).toBe(XLSX)
    const to = open('')
    cursor(to, 1)
    paste(to, { text, html: dom.innerHTML })
    expect(to.markdown().trim()).toBe(XLSX)
  })
})

describe('찾기', () => {
  const opt = (o: Partial<FindOptions>): FindOptions => ({ text: '', replace: '', caseSensitive: false, word: false, regex: false, ...o })
  const count = (r: Rich, o: Partial<FindOptions>): number => {
    r.view.dispatch(r.view.state.tr.setMeta(findKey, { options: opt(o), at: 0 }))
    return findKey.getState(r.view.state)!.matches.length
  }
  test('대소문자·낱말·정규식·서식 경계', () => {
    const r = open('Note no**te** NOTE notebook [[note 기록]]\n')
    expect(count(r, { text: 'note' })).toBe(5)
    expect(count(r, { text: 'note', word: true })).toBe(4)
    expect(count(r, { text: 'NOTE', caseSensitive: true })).toBe(1)
    expect(count(r, { text: 'n.te\\b', regex: true })).toBe(4)
    expect(count(r, { text: '(', regex: true })).toBe(0)
  })
})

describe('조합 입력(흉내)', () => {
  test('조합 중의 키는 가로채지 않고, 끝난 글자는 그대로 남는다', async () => {
    const r = open('- 가\n\n끝')
    cursor(r, at(r, '가'))
    r.view.dom.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '' }))
    expect(r.view.composing).toBe(true)
    // 글자를 확정하는 Enter가 새 항목을 만들지 않는다
    const e = new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true })
    r.view.dom.dispatchEvent(e)
    expect(e.defaultPrevented).toBe(false)
    expect(r.markdown()).toBe('- 가\n\n끝')
    const p = r.view.dom.querySelector('li p')!
    p.firstChild!.nodeValue = '가하'
    await tick(5)
    p.firstChild!.nodeValue = '가한'
    await tick(5)
    r.view.dom.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '한' }))
    await tick(80)
    expect(r.view.composing).toBe(false)
    expect(r.markdown()).toBe('- 가한\n\n끝')
  })
})

describe('문서 바꿔 끼우기', () => {
  test('커서를 지키고 실행 취소 기록은 비운다', () => {
    const r = open('하나\n\n둘\n\n셋\n')
    cursor(r, at(r, '셋'))
    r.load('하나\n\n새 문단\n\n둘\n\n셋\n')
    expect(r.markdown()).toBe('하나\n\n새 문단\n\n둘\n\n셋\n')
    type(r, '!')
    expect(r.markdown()).toBe('하나\n\n새 문단\n\n둘\n\n셋!\n')
    runEditorCommand(r.view, 'undo')
    runEditorCommand(r.view, 'undo')
    expect(r.markdown()).toBe('하나\n\n새 문단\n\n둘\n\n셋\n')
  })
  test('목차', () => {
    const r = open('# 가 **나**\n\n글\n\n> ## 다\n\n### [[라]]\n')
    expect(r.headings().map((h) => [h.level, h.text])).toEqual([[1, '가 나'], [2, '다'], [3, '라']])
    r.jump(r.headings()[2]!.pos)
    expect(r.view.state.selection.$from.parent.type.name).toBe('heading')
  })
})

describe('끝낸 날', () => {
  const on = localDate()
  const check = (r: Rich, i = 0): void => {
    let pos = -1
    let n = 0
    r.view.state.doc.descendants((x, p) => { if (x.type.name === 'listItem' && x.attrs['checked'] !== null && n++ === i) pos = p })
    cursor(r, pos + 2)
    key(r, 'l', { ctrlKey: true, metaKey: true, code: 'KeyL' })
  }
  const undoKey = (r: Rich): void => { key(r, 'z', { ctrlKey: true, metaKey: true, code: 'KeyZ' }) }
  test.each([
    '- [ ] 업체 전화', '- [ ]   빈칸   여러  개   @정서연   14:00   >2026-12-25  ', '* [ ]\t탭\t이름\t14:00\t>2026-12-25', '  3) [ ] 번호  목록 @정서연 >2026-12-25', '- [ ] 시간이 먼저 14:00 @정서연 >2026-12-25',
    '- [ ] _기울임_ 과 __굵게__ 그리고 `코드  둘` 14:00', '- [ ] **굵은 이름** @정서연', '- [ ] [링크](<https://a.b/c d>) 확인 >2026-12-25', '- [ ] <b>태그</b> &amp; 글', '- [ ] 첫 줄 >2026-12-25\n  둘째  줄 _글_', '- [ ] 첫 줄  \n  둘째 줄', '- [ ] 첫 줄\\\n  둘째 줄',
    '- [ ] ✅ 표시로 시작', '- [ ] 앱 ✅ 2026-12-01 이후 할 일', '- [ ] 부모 @정서연\n  - [ ] 자식\n\n  문단', '- [ ] 👍🏽 이모지 😀 >2026-12-25', '- [ ] [[기록|별칭]] 보기 14:00'
  ].flatMap((t) => [[t], [t.replace(/\n/g, '\r\n')]]))('끝내면 본문 목록과 같은 자리에 적고, 취소하거나 되돌리면 원래 글이다: %j', (md) => {
    const src = `앞\n\n${md}\n\n끝  \n`.replace(/\r?\n/g, md.includes('\r') ? '\r\n' : '\n')
    const r = open(src)
    check(r)
    const t = scanTasks(src)[0]!
    const want = editTaskLine(src, { line: t.line, text: t.text, dueDate: t.due }, { done: true }, on)!
    expect(want).toContain(` ✅ ${on}`)
    expect(r.markdown()).toBe(want)
    check(r)
    expect(r.markdown()).toBe(src)
    undoKey(r)
    expect(r.markdown()).toBe(want)
    undoKey(r)
    expect(r.markdown()).toBe(src)
    // 끝낸 날이 적힌 본문을 새로 열어도 같다
    const again = open(want)
    check(again)
    expect(again.markdown()).toBe(src)
  })
  test('설정을 끄면 표시만 바뀌고, 남아 있던 끝낸 날은 두 번 적히지 않는다', () => {
    const r = open('- [ ] 가 >2026-12-25\n', { settings: { v5_done_date: 'false' } })
    check(r)
    expect(r.markdown()).toBe('- [x] 가 >2026-12-25\n')
    const old = open('- [ ] 가 ✅ 2026-12-01 14:00 >2026-12-25\n')
    check(old)
    expect(old.markdown()).toBe(`- [x] 가 ✅ ${on} 14:00 >2026-12-25\n`)
  })
  test('탭으로 들여쓴 하위 할 일도 취소하면 원래 글이다', () => {
    const src = '- 위\r\n\t* [ ]\t탭\t이름\t>2026-12-25\r\n'
    const r = open(src)
    check(r)
    // 하위 항목을 고치면 들여쓰기를 빈칸으로 쓴다(끝낸 날과 상관없는 편집기의 규칙)
    expect(r.markdown()).toBe(`- 위\r\n    * [x]\t탭\t이름 ✅ ${on}\t>2026-12-25\r\n`)
    check(r)
    expect(r.markdown()).toBe(src)
  })
  test('상자와 인용 안의 체크 상자에는 적지 않는다', () => {
    const r = open('> [!NOTE] 준비\n> - [ ] 가\n\n> - [ ] 나\n')
    check(r)
    check(r, 1)
    expect(r.markdown()).toBe('> [!NOTE] 준비\n> - [x] 가\n\n> - [x] 나\n')
  })
  test('옅게 보이고, 사람과 기한은 그대로 읽는다', () => {
    const r = open(`- [x] 가 ✅ ${on} @정서연 14:00 >2026-12-25\n- [ ] 나 ✅ 2026-12-01\n- [x] 앱 ✅ 2026-12-01 이후 일\n`)
    const seen = (c: string): (string | null)[][] => [...r.view.dom.querySelectorAll(c)].map((e) => [e.textContent, e.getAttribute('data-text')])
    expect(seen('.finished')).toEqual([[`✅ ${on}`, '오늘 끝냄'], ['✅ 2026-12-01', null]])
    expect(seen('.person').map((x) => x[0])).toEqual(['@정서연'])
    expect(seen('.due').map((x) => x[0])).toEqual(['>2026-12-25'])
  })
  test('끝낸 날은 기한이나 시간으로 읽지 않는다', () => {
    const r = open('- [ ] 가 ✅ 2026-12-23\n- [ ] 나 2026-12-23\n')
    const read = (text: string) => readLine(r.view.state, at(r, text))
    expect(read('가 ✅ 2026-12-23')).toBeNull()
    expect(read('나 2026-12-23')).not.toBeNull()
  })
})
describe('반복 할 일', () => {
  const day = (n: number): string => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
  test('체크하면 바로 위에 다음 할 일이 생기고, 다시 누르면 사라진다', () => {
    const md = `- [ ] **보고** 준비 (매일) >${day(0)}\n  - [ ] 자식\n- [ ] 다른 일\n`
    const r = open(md)
    cursor(r, at(r, '준비'))
    key(r, 'l', { ctrlKey: true, metaKey: true, code: 'KeyL' })
    expect(r.markdown()).toBe(`- [ ] **보고** 준비 (매일) >${day(1)}\n- [x] **보고** 준비 ✅ ${day(0)} (매일) >${day(0)}\n  - [ ] 자식\n- [ ] 다른 일\n`)
    expect([...r.view.dom.querySelectorAll('.repeat')].map((e) => e.textContent)).toEqual(['(매일)', '(매일)'])
    expect([...r.view.dom.querySelectorAll('.due')].map((e) => e.getAttribute('data-label'))).toEqual(['내일', null])
    cursor(r, at(r, '자식') - 8)
    r.view.dom.querySelectorAll<HTMLInputElement>('li > input')[1]!.click()
    return new Promise<void>((done) => setTimeout(() => { expect(r.markdown()).toBe(md); done() }, 20))
  })
  test('번호 목록에서도 다음 할 일이 생기고, 취소하면 원문으로 돌아간다', () => {
    const md = `1. [ ] 보고 (매일) >${day(0)}\n2. [ ] 다른 일\n`
    const r = open(md)
    cursor(r, at(r, '보고'))
    key(r, 'l', { ctrlKey: true, metaKey: true, code: 'KeyL' })
    expect(r.markdown()).toBe(`1. [ ] 보고 (매일) >${day(1)}\n2. [x] 보고 ✅ ${day(0)} (매일) >${day(0)}\n3. [ ] 다른 일\n`)
    r.view.dom.querySelectorAll<HTMLInputElement>('li > input')[1]!.click()
    return new Promise<void>((done) => setTimeout(() => { expect(r.markdown()).toBe(md); done() }, 20))
  })
  test("'>'에서 반복을 고른다", () => {
    expect(dateItems('매주금', true)[0]!.label).toBe('매주 금요일')
    expect(dateItems('반복', true).length).toBeGreaterThan(5)
    expect(dateItems('매주금', false)).toEqual([])
  })
  test.each([
    ['- [ ] 마감 **보고** @정서연 14:00', '정서연 14:00', /^- \[ \] 마감 \*\*보고\*\* \(쉬는 날이면 이전 영업일\) @정서연 14:00 \(매달 말일\) >\d{4}-\d\d-\d\d$/],
    ['- [ ] 마감 `보고` @정서연', '정서연', /^- \[ \] 마감 `보고` \(쉬는 날이면 이전 영업일\) @정서연 \(매달 말일\) >\d{4}-\d\d-\d\d$/],
    ['- [ ] **마감 보고**', '마감 보고', /^- \[ \] \*\*마감 보고\*\* \(쉬는 날이면 이전 영업일\) \(매달 말일\) >\d{4}-\d\d-\d\d$/]
  ])('꾸민 이름 뒤에서 골라도 표시와 규칙은 꾸미지 않는다: %s', (md, last, want) => {
    const r = open(md)
    cursor(r, at(r, last))
    type(r, ' >')
    const q = r.ui.getState().suggest!
    dateItems('매달 마지막 영업일', true).find((x) => x.label === '매달 마지막 영업일')!.run(r.view, q)
    expect(r.markdown()).toMatch(want)
  })
})

describe('원문 줄로 가기', () => {
  const md = ['# 회의', '', '', '- 하나', '  - [ ] 둘 >2026-12-24', '', '    둘의 설명', '  - 셋', '-', '  넷', '1. 다섯', '', '> [!SUCCESS] 결정: 여섯', '> 일곱', '> - 여덟', '', '> 아홉', '> > 열', '', '<details>', '<summary>접음</summary>', '', '열하나', '', '- 열둘', '</details>', '', '| 가 | 나 |', '|---|---|', '| 열셋 | 다 |', '', '```', '열넷', '```', '', '문단 첫 줄', '문단 둘째 줄', ''].join('\r\n')
  const textAt = (r: Rich, line: number): string => {
    const n = r.view.state.doc.nodeAt(r.posOf(line)!)!
    return `${n.type.name}:${n.textContent}`
  }
  const lineOf = (r: Rich, text: string): number => r.markdown().split('\n').findIndex((l) => l.includes(text))
  const all: [string, string][] = [['# 회의', 'heading:회의'], ['하나', 'paragraph:하나'], ['둘 >', 'paragraph:둘 >2026-12-24'], ['둘의 설명', 'paragraph:둘의 설명'], ['셋', 'paragraph:셋'], ['넷', 'paragraph:넷'], ['다섯', 'paragraph:다섯'], ['일곱', 'paragraph:일곱'], ['여덟', 'paragraph:여덟'],
    ['아홉', 'paragraph:아홉'], ['> > 열', 'paragraph:열'], ['열하나', 'paragraph:열하나'], ['열둘', 'paragraph:열둘'], ['열셋', 'tableRow:열셋다'], ['열넷', 'codeBlock:열넷'], ['둘째 줄', 'paragraph:문단 첫 줄문단 둘째 줄']]
  test('목록, 상자, 토글, 표 안의 줄까지 내려간다', () => {
    const r = open(md)
    expect(all.map(([text]) => textAt(r, lineOf(r, text)))).toEqual(all.map(([, want]) => want))
    expect(textAt(r, lineOf(r, '여섯'))).toMatch(/^callout:/)
    expect(r.posOf(0)).toBe(0)
  })
  test('고친 뒤에도 지금 줄을 찾고, 본문은 바뀌지 않는다', () => {
    const r = open(md)
    cursor(r, at(r, '하나'))
    type(r, '\n새 항목')
    cursor(r, at(r, '회의'))
    type(r, '\n새 문단')
    const before = r.markdown()
    const n = r.changes()
    expect(all.map(([text]) => textAt(r, lineOf(r, text)))).toEqual(all.map(([, want]) => want))
    expect(textAt(r, lineOf(r, '새 항목'))).toBe('paragraph:새 항목')
    r.showLine(lineOf(r, '열둘'))
    expect(r.view.dom.querySelector('.toggle')!.hasAttribute('data-open')).toBe(true)
    expect(r.view.state.selection.$from.parent.textContent).toBe('열둘')
    expect([r.markdown(), r.changes()]).toEqual([before, n])
  })
  test('모든 견본에서 줄이 어긋나지 않는다', () => {
    let seen = 0
    for (const [f, text] of FIXTURES) {
      const r = open(text)
      const lines = splitLines(text)
      lines.forEach((l, i) => {
        if (!/^\s*(?:[-*+]|\d+[.)]) +[^\s]/.test(l.t)) return
        const pos = r.posOf(i)
        const n = pos === null ? null : r.view.state.doc.nodeAt(pos)
        const word = /[\p{L}\p{N}]{2,}/u.exec(l.t.replace(/^\s*(?:[-*+]|\d+[.)]) +(?:\[.\] )?/, ''))?.[0]
        // 링크 주소처럼 화면에 글자로 보이지 않는 것은 빼고 본다
        if (n && word && r.view.state.doc.textContent.includes(word) && n.isTextblock) {
          seen++
          expect(n.textContent, `${f} ${i}: ${l.t}`).toContain(word)
        }
      })
      r.destroy()
      alive.splice(alive.indexOf(r), 1)
    }
    expect(seen).toBeGreaterThan(30)
  })
})

describe('본문의 할 일에서 날짜와 시간 읽기', () => {
  const today = localDate()
  const tomorrow = addDays(today, 1)
  /** 줄 끝에 ' >'를 치고 목록의 첫 줄을 고른다 */
  const choose = (r: Rich & { ui: ReturnType<typeof createUi> }): string => {
    type(r, ' >')
    const typed = r.markdown()
    const q = r.ui.getState().suggest!
    dueItems(q.query, readLine(r.view.state, q.from))[0]!.run(r.view, q)
    return typed
  }
  const end = (md: string, text: string): Rich & { changes: () => number; ui: ReturnType<typeof createUi> } => {
    const r = open(md)
    cursor(r, at(r, text))
    return r
  }

  test.each([
    ['- [ ] 내일 14시 업체 전화\n', '전화', `- [ ] 업체 전화 14:00 >${tomorrow}\n`],
    ['- [ ] 업체 전화 내일 오후 2시-4시\n', '4시', `- [ ] 업체 전화 14:00-16:00 >${tomorrow}\n`],
    ['1. [ ] 내일 업체 전화\n', '전화', `1. [ ] 업체 전화 >${tomorrow}\n`],
    ['- [ ] 내일 14시 **업체** [전화](https://example.com) 하기\n', '하기', `- [ ] **업체** [전화](https://example.com) 하기 14:00 >${tomorrow}\n`],
    ['- [ ] 내일 14시 **업체 전화**\n', '전화', `- [ ] **업체 전화** 14:00 >${tomorrow}\n`],
    ['- [ ] 내일 14시 업체 전화 @정서연\n', '정서연', `- [ ] 업체 전화 @정서연 14:00 >${tomorrow}\n`],
    ['- [ ] 내일 [[주간 회의]] 자료 보기\n', '보기', `- [ ] [[주간 회의]] 자료 보기 >${tomorrow}\n`],
    ['- [ ] 11시 부품 창고 확인\n', '확인', `- [ ] 부품 창고 확인 11:00 >${today}\n`]
  ])('%s', (md, text, want) => {
    const r = end(md, text)
    const typed = choose(r)
    expect(r.markdown()).toBe(want)
    // 한 번 되돌리면 '>'를 친 때로 돌아간다
    runEditorCommand(r.view, 'undo')
    expect(r.markdown()).toBe(typed)
  })
  test('목록의 이름과 순서', () => {
    const labels = (md: string, text: string, query = ''): string[] => {
      const r = end(md, text)
      type(r, ` >${query}`)
      const q = r.ui.getState().suggest!
      return dueItems(q.query, readLine(r.view.state, q.from)).map((x) => x.label)
    }
    expect(labels('- [ ] 내일 14시 업체 전화\n', '전화').slice(0, 2)).toEqual(['내일 14:00', '오늘'])
    expect(labels('- [ ] 11시 확인\n', '확인').slice(0, 2)).toEqual(['오늘 11:00', '오늘'])
    expect(labels('- [ ] 11시 확인\n', '확인', '내일').slice(0, 2)).toEqual(['내일 11:00', '내일'])
    expect(labels('- [ ] 매주 금요일 14시 주간 보고\n', '보고')[0]).toBe('매주 금 14:00')
    // 읽을 것이 없으면 전과 같다
    for (const md of ['- [ ] 4월 자료 정리\n', '- [ ] 정리 14:00\n', '- [ ] 내일 14시 정리\n']) expect(labels(md, '정리')[0]).toBe(md.includes('내일') ? '내일 14:00' : '오늘')
  })
  test('할 일의 이름이 없거나 코드거나 할 일이 아니면 읽지 않는다', () => {
    const read = (md: string, text: string): unknown => { const r = open(md); return readLine(r.view.state, at(r, text)) }
    expect(read('- [ ] 내일 14시\n', '14시')).toBeNull()
    expect(read('- [ ] `내일` 전화\n', '전화')).toBeNull()
    expect(read('- 내일 전화\n', '전화')).toBeNull()
    expect(read('> - [ ] 내일 전화\n', '전화')).toBeNull()
    expect(read(`- [ ] 내일 전화 >${today}\n`, today)).toBeNull()
    expect(read('- [ ] 내일 전화 뒤에 보고\n', '전화')).toBeNull()
  })
  test('옅은 글씨는 화면에만 있고 본문은 그대로다', () => {
    const md = '- [ ] 내일 14시 업체 전화\n- [x] 내일 끝낸 일\n- [ ] 그냥 할 일\n'
    const r = end(md, '업체 전화')
    const hint = (): (string | null)[] => [...r.view.dom.querySelectorAll('[data-read]')].map((e) => e.getAttribute('data-read'))
    expect(hint()).toEqual(['> 내일 14:00'])
    expect(r.markdown()).toBe(md)
    expect(r.changes()).toBe(0)
    cursor(r, at(r, '끝낸 일'))
    expect(hint()).toEqual([])
    cursor(r, at(r, '그냥 할 일'))
    expect(hint()).toEqual([])
  })
  test('할 일 추가 칸과 같은 날짜와 시간으로 읽는다', () => {
    for (const text of ['내일 14시 업체 전화', '업체 전화 금요일 오전 9시 반', '3일 뒤 확인', '매달 25일 정산', '@정서연에게 내일 자료 받기', '1월 5일 정산']) {
      const r = end(`- [ ] ${text}\n`, text)
      choose(r)
      const want = parseQuickTask(text)
      expect(parseTasks(r.markdown())[0], text).toMatchObject({ text: want.text, due: want.due })
    }
  })
})

describe('글 끝에서 이어 쓰기', () => {
  test.each(['# 2026년 12월 28일\n\n', '# 제목\n\n본문\n', '- 하나\n- 둘\n', '앞\n\n![](a.png)\n', ''])('%j의 끝에 커서를 둔다', (md) => {
    const r = open(md)
    r.writeOn()
    const { selection, doc } = r.view.state
    // 그림이나 구분선을 고른 채로 두면 치는 글이 그것을 지운다
    expect(selection.empty).toBe(true)
    expect(selection.$from.parent.isTextblock).toBe(true)
    expect(selection.$from.pos).toBe(selection.$from.end())
    expect(doc.content.size - selection.from).toBeLessThanOrEqual(3)
    r.view.dispatch(r.view.state.tr.insertText('끝'))
    expect(r.markdown().trimEnd().endsWith('끝')).toBe(true)
  })
})
