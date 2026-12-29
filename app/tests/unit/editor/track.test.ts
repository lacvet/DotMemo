// @vitest-environment happy-dom
import './harness'
import { TextSelection } from '@tiptap/pm/state'
import { closeHistory, redo, undo } from '@tiptap/pm/history'
import { joinBackward, joinForward, splitBlock } from '@tiptap/pm/commands'
import { afterEach, describe, expect, test } from 'vitest'
import { deleteBlock, moveBlock, turnBlock } from '../../../src/renderer/src/features/editor/commands'
import { runEditorCommand } from '../../../src/renderer/src/features/editor/input'
import { Rich } from '../../../src/renderer/src/features/editor/rich'
import { RichTrack } from '../../../src/renderer/src/features/editor/track'
import { createUi } from '../../../src/renderer/src/features/editor/ui'
import type { Lines, Pin } from '../../../src/renderer/src/lib/line-track'
import { digest, linesOf } from '../../../src/shared/voice-lines'

const alive: Rich[] = []
afterEach(() => {
  for (const r of alive.splice(0)) r.destroy()
  document.body.replaceChildren()
})
/** 기록 하나. 줄의 첫 낱말을 이름으로 하는 핀을 놓는다 */
function open(md: string, pinned: string[] = [], o: { stamps?: boolean } = {}) {
  const element = document.createElement('div')
  document.body.append(element)
  const r: Rich = new Rich({
    element, ui: createUi(), entryId: 'e1', editable: true, canToggle: () => true, paragraphFocus: () => false,
    keys: { settings: () => ({}), snippets: () => ({}), command: (id) => runEditorCommand(r.view, id) }
  }, md)
  alive.push(r)
  let saved: Lines | null = null
  let n = 0
  const wrote: boolean[] = []
  const track = new RichTrack(r, element, () => true)
  const off = track.start({
    wrote: (free): Pin | null => {
      wrote.push(free)
      return free && o.stamps ? { key: `새${++n}`, group: 'v', at: 10_000 + n } : null
    },
    saved: (x) => { saved = x }, loaded: () => {}, moved: () => {}
  })
  const lines = linesOf(md)
  track.lay(digest(md), pinned.map((key, i) => ({ key, group: 'v', at: i, line: lines.findIndex((l) => l.includes(key)) })))
  return {
    r, track, off, wrote,
    /** 저장한 본문에서 핀이 있는 줄의 글 */
    save(): Record<string, string | null> {
      const text = r.markdown()
      track.taken(text)
      track.stored(text)
      const now = linesOf(text)
      expect(saved!.body).toBe(digest(text))
      return Object.fromEntries([...saved!.at].map(([k, l]) => [k, l === null ? null : now[l]!]))
    }
  }
}
function at(r: Rich, text: string, after = true): number {
  let hit = -1
  r.view.state.doc.descendants((n, p) => { if (hit < 0 && n.isText && n.text!.includes(text)) hit = p + n.text!.indexOf(text) + (after ? text.length : 0) })
  if (hit < 0) throw new Error(`없음: ${text}`)
  return hit
}
const caret = (r: Rich, pos: number): void => r.view.dispatch(r.view.state.tr.setSelection(TextSelection.create(r.view.state.doc, pos)))
const type = (r: Rich, text: string): void => [...text].forEach((c) => r.view.dispatch(r.view.state.tr.insertText(c)))
/** 글이 든 블록의 자리 */
const blockOf = (r: Rich, text: string): number => r.view.state.doc.resolve(at(r, text)).before(1)
const itemOf = (r: Rich, text: string): number => {
  const $p = r.view.state.doc.resolve(at(r, text))
  for (let d = $p.depth; d > 0; d--) if ($p.node(d).type.name === 'listItem') return $p.before(d)
  throw new Error('항목이 아니다')
}
const shift = (r: Rich, text: string, dir: -1 | 1): void => {
  caret(r, at(r, text))
  moveBlock(r.view, dir)
}
const DOC = '가격 이야기\n\n- 표준 묶음\n- 넉넉한 묶음\n  - 안쪽 줄\n- [ ] 안내 글 쓰기\n\n끝맺음 문단\n이어진 줄\n'
const ALL = ['가격', '표준', '넉넉한', '안쪽', '안내', '끝맺음', '이어진']

describe('핀이 글을 따라간다', () => {
  test('놓은 줄이 그대로 돌아온다', () => {
    expect(open(DOC, ALL).save()).toEqual({ 가격: '가격 이야기', 표준: '- 표준 묶음', 넉넉한: '- 넉넉한 묶음', 안쪽: '  - 안쪽 줄', 안내: '- [ ] 안내 글 쓰기', 끝맺음: '끝맺음 문단', 이어진: '이어진 줄' })
  })
  test('글을 고쳐도 그대로다', () => {
    const { r, save } = open(DOC, ALL)
    caret(r, at(r, '표준 묶음', false))
    type(r, '새 ')
    r.view.dispatch(r.view.state.tr.insertText('모두 바꾼 글', at(r, '안쪽 줄', false), at(r, '안쪽 줄')))
    expect(save()).toMatchObject({ 표준: '- 새 표준 묶음', 안쪽: '  - 모두 바꾼 글', 안내: '- [ ] 안내 글 쓰기' })
  })
  test('위에 줄을 더하고 지워도 따라간다', () => {
    const { r, save } = open(DOC, ALL)
    r.view.dispatch(r.view.state.tr.insert(0, ['하나', '둘', '셋'].map((t) => r.editor.schema.nodes['paragraph']!.create(null, r.editor.schema.text(t)))))
    deleteBlock(r.view, blockOf(r, '가격'))
    expect(save()).toMatchObject({ 가격: null, 표준: '- 표준 묶음', 이어진: '이어진 줄' })
  })
  test('줄을 옮기면 함께 간다', () => {
    const { r, save } = open(DOC, ALL)
    shift(r, '넉넉한', -1)
    shift(r, '가격', 1)
    expect(r.markdown()).toMatch(/^- 넉넉한 묶음\n {2}- 안쪽 줄\n- 표준 묶음[\s\S]*가격/)
    expect(save()).toMatchObject({ 가격: '가격 이야기', 표준: '- 표준 묶음', 넉넉한: '- 넉넉한 묶음', 안쪽: '  - 안쪽 줄' })
  })
  test('같은 글이 되풀이되어도 옮긴 줄을 따라간다', () => {
    const { r, track } = open('- 확인\n- 가\n- 확인\n- 확인\n')
    track.lay(digest('- 확인\n- 가\n- 확인\n- 확인\n'), [{ key: '셋째', group: 'v', at: 1, line: 2 }])
    const list = r.view.state.doc.child(0)
    caret(r, 1 + list.child(0).nodeSize + list.child(1).nodeSize + 3)
    moveBlock(r.view, -1)
    const text = r.markdown()
    expect(text).toBe('- 확인\n- 확인\n- 가\n- 확인\n')
    track.taken(text)
    expect(track.now()).toBeNull()
    track.stored(text)
    expect(track.now()!.at.get('셋째')).toBe(1)
  })
  test('가운데서 나누면 앞줄에, 맨 앞에서 나누면 글을 따라간다', () => {
    const a = open(DOC, ALL)
    caret(a.r, at(a.r, '가격'))
    splitBlock(a.r.view.state, a.r.view.dispatch)
    expect(a.save()).toMatchObject({ 가격: '가격', 표준: '- 표준 묶음' })
    const b = open(DOC, ALL)
    caret(b.r, at(b.r, '가격', false))
    splitBlock(b.r.view.state, b.r.view.dispatch)
    expect(b.save()).toMatchObject({ 가격: '가격 이야기' })
    // 맨 앞에 글을 넣은 뒤 그 뒤에서 나누면 앞줄에 남는다
    const c = open(DOC, ALL)
    caret(c.r, at(c.r, '가격', false))
    type(c.r, '앞말 ')
    splitBlock(c.r.view.state, c.r.view.dispatch)
    expect(c.save()).toMatchObject({ 가격: '앞말 ' })
  })
  test('두 줄을 합치면 이른 것이 남고, 되돌리면 돌아온다', () => {
    const { r, save } = open('첫 줄\n\n둘째 줄\n\n셋째 줄\n', ['첫', '둘째', '셋째'])
    caret(r, at(r, '둘째', false))
    joinBackward(r.view.state, r.view.dispatch)
    expect(save()).toEqual({ 첫: '첫 줄둘째 줄', 둘째: null, 셋째: '셋째 줄' })
    undo(r.view.state, r.view.dispatch)
    expect(save()).toEqual({ 첫: '첫 줄', 둘째: '둘째 줄', 셋째: '셋째 줄' })
  })
  test('지웠다가 되돌리면 돌아오고, 다시 실행하면 사라진다', () => {
    const { r, save } = open(DOC, ALL)
    deleteBlock(r.view, itemOf(r, '넉넉한'))
    expect(save()).toMatchObject({ 넉넉한: null, 안쪽: null, 안내: '- [ ] 안내 글 쓰기' })
    undo(r.view.state, r.view.dispatch)
    expect(save()).toMatchObject({ 넉넉한: '- 넉넉한 묶음', 안쪽: '  - 안쪽 줄' })
    redo(r.view.state, r.view.dispatch)
    expect(save()).toMatchObject({ 넉넉한: null, 안쪽: null })
  })
  test('여러 줄에 걸쳐 지우면 온전히 지운 줄만 잃는다', () => {
    const { r, save } = open('첫 줄\n\n둘째 줄\n\n셋째 줄\n', ['첫', '둘째', '셋째'])
    r.view.dispatch(r.view.state.tr.delete(at(r, '첫'), at(r, '셋째')))
    expect(save()).toEqual({ 첫: '첫 줄', 둘째: null, 셋째: null })
    undo(r.view.state, r.view.dispatch)
    expect(save()).toEqual({ 첫: '첫 줄', 둘째: '둘째 줄', 셋째: '셋째 줄' })
  })
  test('제목이나 할 일로 바꿔도 그대로다', () => {
    const { r, save } = open(DOC, ALL)
    turnBlock(r.view, blockOf(r, '가격'), 'h2')
    turnBlock(r.view, blockOf(r, '끝맺음'), 'task')
    expect(save()).toMatchObject({ 가격: '## 가격 이야기' })
    expect(save()['끝맺음']).toContain('끝맺음')
  })
  test('비운 줄의 핀은 숨었다가 다시 적으면 돌아온다', () => {
    const { r, save } = open('첫 줄\n\n둘째 줄\n', ['첫', '둘째'])
    r.view.dispatch(r.view.state.tr.delete(at(r, '첫 줄', false), at(r, '첫 줄')))
    expect(save()).toEqual({ 첫: null, 둘째: '둘째 줄' })
    caret(r, 1)
    type(r, '다시')
    expect(save()).toEqual({ 첫: '다시', 둘째: '둘째 줄' })
  })
  describe('글이 없어진 줄의 핀은 이웃 줄로 가지 않는다', () => {
    /** 지우개를 누른 것처럼 지운다. 줄의 맨 앞이면 앞줄에 합친다 */
    const rub = (r: Rich, times: number): void => {
      for (let i = 0; i < times; i++) {
        const { $from } = r.view.state.selection
        if ($from.parentOffset) r.view.dispatch(r.view.state.tr.delete($from.pos - 1, $from.pos))
        else joinBackward(r.view.state, r.view.dispatch)
      }
    }
    const fresh = () => {
      const x = open('첫 줄\n\n끝 줄\n', [], { stamps: true })
      caret(x.r, at(x.r, '첫 줄'))
      splitBlock(x.r.view.state, x.r.view.dispatch)
      type(x.r, '한글')
      expect(x.save()).toEqual({ 새1: '한글' })
      // 잠시 쉬었다. 앞에 적은 것과 따로 되돌아간다
      x.r.view.dispatch(closeHistory(x.r.view.state.tr))
      return x
    }
    test('새 줄을 적고 한 번에 되돌린다', () => {
      const { r, save } = fresh()
      undo(r.view.state, r.view.dispatch)
      expect(r.markdown()).toBe('첫 줄\n\n끝 줄\n')
      expect(save()).toEqual({ 새1: null })
      redo(r.view.state, r.view.dispatch)
      expect(save()).toEqual({ 새1: '한글' })
    })
    test('지우개로 다 지우고 앞줄에 합친다. 되돌리면 돌아온다', () => {
      const { r, save } = fresh()
      rub(r, 2)
      expect(save()).toEqual({ 새1: null })
      rub(r, 1)
      expect(r.markdown()).toBe('첫 줄\n\n끝 줄\n')
      expect(save()).toEqual({ 새1: null })
      for (let i = 0; i < 9 && !r.markdown().includes('한글'); i++) undo(r.view.state, r.view.dispatch)
      expect(save()).toEqual({ 새1: '한글' })
    })
    test('지우개로 지운 것을 하나씩 되돌리고 다시 실행한다', () => {
      const { r, save } = fresh()
      for (let i = 0; i < 3; i++) {
        rub(r, 1)
        r.view.dispatch(closeHistory(r.view.state.tr))
      }
      const seen = (go: typeof undo): (string | null)[] => [1, 2, 3].map(() => {
        go(r.view.state, r.view.dispatch)
        return save()['새1']!
      })
      expect(seen(undo)).toEqual([null, '한', '한글'])
      expect(seen(redo)).toEqual(['한', null, null])
      expect(seen(undo)).toEqual([null, '한', '한글'])
    })
    test('비운 줄로 아랫줄을 당겨 온다. 되돌리면 돌아온다', () => {
      const { r, save } = fresh()
      rub(r, 2)
      r.view.dispatch(closeHistory(r.view.state.tr))
      joinForward(r.view.state, r.view.dispatch)
      expect(r.markdown()).toBe('첫 줄\n\n끝 줄\n')
      expect(save()).toEqual({ 새1: null })
      for (let i = 0; i < 9 && !r.markdown().includes('한글'); i++) undo(r.view.state, r.view.dispatch)
      expect(save()).toEqual({ 새1: '한글' })
    })
    test('합친 자리에 줄을 새로 만들면 새 시각이 붙는다', () => {
      const { r, save } = fresh()
      rub(r, 3)
      splitBlock(r.view.state, r.view.dispatch)
      type(r, '다른 글')
      expect(save()).toEqual({ 새1: null, 새2: '다른 글' })
      undo(r.view.state, r.view.dispatch)
      redo(r.view.state, r.view.dispatch)
      expect(save()).toEqual({ 새1: null, 새2: '다른 글' })
    })
    test('비운 줄을 통째로 지우거나 옮긴다', () => {
      const a = fresh()
      rub(a.r, 2)
      deleteBlock(a.r.view, a.r.view.state.selection.$from.before(1))
      expect(a.save()).toEqual({ 새1: null })
      type(a.r, '!')
      expect(a.save()).toMatchObject({ 새1: null })
      const b = fresh()
      rub(b.r, 2)
      moveBlock(b.r.view, 1)
      expect(b.save()).toEqual({ 새1: null })
      type(b.r, '다시')
      expect(b.save()).toEqual({ 새1: '다시' })
    })
    test('비운 줄까지 걸쳐 지운다', () => {
      const { r, save } = fresh()
      rub(r, 2)
      r.view.dispatch(r.view.state.tr.delete(at(r, '첫 줄'), at(r, '끝 줄', false)))
      expect(r.markdown()).toBe('첫 줄끝 줄\n')
      expect(save()).toEqual({ 새1: null })
    })
    test('표시도 지운 줄의 이웃에 붙지 않는다', () => {
      const { r, track } = fresh()
      rub(r, 3)
      expect(track.pin({ key: '표시', group: null, at: 5 })).toBe(false)
    })
  })
  test('저장하는 사이에 더 고쳤으면 저장한 본문의 줄로 알린다', () => {
    const { r, track } = open('첫 줄\n\n둘째 줄\n\n셋째 줄\n', ['첫', '둘째', '셋째'])
    const text = r.markdown()
    track.taken(text)
    deleteBlock(r.view, blockOf(r, '첫 줄'))
    caret(r, at(r, '셋째', false))
    type(r, '더 ')
    let got: Lines | null = null
    // 저장했다고 알릴 때의 줄은 앞 본문의 것이다
    ;(track as unknown as { pins: { on: { saved: (l: Lines) => void } } }).pins.on.saved = (l) => { got = l }
    track.stored(text)
    expect([...got!.at]).toEqual([['첫', null], ['둘째', 2], ['셋째', 4]])
    expect(track.now()).toBeNull()
  })
  test('저장한 뒤에 받은 시각도 그사이 고친 만큼 옮겨 놓는다', () => {
    const { r, track, save } = open('첫 줄\n\n둘째 줄\n', [])
    const text = r.markdown()
    track.taken(text)
    track.stored(text)
    r.view.dispatch(r.view.state.tr.insert(0, r.editor.schema.nodes['paragraph']!.create(null, r.editor.schema.text('맨 위'))))
    expect(track.lay(digest('다른 본문'), [{ key: '둘째', group: 'v', at: 0, line: 2 }])).toBe(false)
    expect(track.lay(digest(text), [{ key: '둘째', group: 'v', at: 0, line: 2 }])).toBe(true)
    expect(save()).toEqual({ 둘째: '둘째 줄' })
  })
  test('본문을 다시 읽으면 핀을 치우고 다시 놓을 수 있다', () => {
    const { r, track, save } = open('첫 줄\n', ['첫'])
    r.load('새 줄\n\n첫 줄\n')
    track.loaded('새 줄\n\n첫 줄\n')
    expect(track.now()!.at.size).toBe(0)
    track.lay(digest('새 줄\n\n첫 줄\n'), [{ key: '첫', group: 'v', at: 0, line: 2 }])
    expect(save()).toEqual({ 첫: '첫 줄' })
  })
})

describe('처음 적은 줄에 붙인다', () => {
  test('빈 줄에 첫 글자를 적은 때 하나', () => {
    const { r, save, wrote } = open('첫 줄\n\n둘째 줄\n', [], { stamps: true })
    caret(r, at(r, '첫 줄'))
    splitBlock(r.view.state, r.view.dispatch)
    expect(wrote).toEqual([])
    type(r, '새로 적은 글')
    expect(wrote.filter(Boolean)).toHaveLength(1)
    expect(save()).toEqual({ 새1: '새로 적은 글' })
    // 이미 있던 줄도 시각이 없으면 처음 고친 때 붙는다
    caret(r, at(r, '둘째 줄'))
    type(r, '!')
    expect(save()).toEqual({ 새1: '새로 적은 글', 새2: '둘째 줄!' })
  })
  test('여러 줄을 붙여 넣으면 첫 줄에만', () => {
    const { r, save } = open('첫 줄\n', [], { stamps: true })
    const p = (t: string) => r.editor.schema.nodes['paragraph']!.create(null, r.editor.schema.text(t))
    r.view.dispatch(r.view.state.tr.insert(0, [p('하나'), p('둘'), p('셋')]))
    expect(save()).toEqual({ 새1: '하나' })
  })
  test('옮기기, 모양 바꾸기, 나누기, 되돌리기로는 붙지 않는다', () => {
    const { r, wrote } = open(DOC, [], { stamps: true })
    shift(r, '넉넉한', -1)
    turnBlock(r.view, blockOf(r, '가격'), 'h2')
    caret(r, at(r, '끝맺음'))
    splitBlock(r.view.state, r.view.dispatch)
    deleteBlock(r.view, blockOf(r, '끝맺음'))
    undo(r.view.state, r.view.dispatch)
    expect(wrote).toEqual([])
  })
  test('표시는 마지막에 적은 줄에 붙고, 시각과 겹쳐도 된다', () => {
    const { r, track, save } = open('첫 줄\n\n둘째 줄\n', [], { stamps: true })
    expect(track.pin({ key: '표시', group: null, at: 5 })).toBe(false)
    caret(r, at(r, '둘째 줄'))
    type(r, '!')
    expect(track.pin({ key: '표시', group: null, at: 5 })).toBe(true)
    expect(save()).toEqual({ 표시: '둘째 줄!', 새1: '둘째 줄!' })
  })
})
