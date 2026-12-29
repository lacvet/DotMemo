// @vitest-environment happy-dom
import './harness'
import { joinBackward, splitBlock } from '@tiptap/pm/commands'
import { redo, undo } from '@tiptap/pm/history'
import { TextSelection } from '@tiptap/pm/state'
import { EditorSelection, EditorState } from '@codemirror/state'
import { expect, test } from 'vitest'
import { deleteBlock, moveBlock, turnBlock } from '../../../src/renderer/src/features/editor/commands'
import { runEditorCommand } from '../../../src/renderer/src/features/editor/input'
import { Rich } from '../../../src/renderer/src/features/editor/rich'
import { Source } from '../../../src/renderer/src/features/editor/source'
import { RichTrack, type Track } from '../../../src/renderer/src/features/editor/track'
import { SourceTrack } from '../../../src/renderer/src/features/editor/track-source'
import { createUi } from '../../../src/renderer/src/features/editor/ui'
import type { Lines } from '../../../src/renderer/src/lib/line-track'
import { digest, linesOf } from '../../../src/shared/voice-lines'

/** 되풀이할 수 있는 무작위 */
function dice(seed: number): (n: number) => number {
  let a = seed
  return (n) => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) % n
  }
}
/** 이름은 줄의 맨 앞에 둔다. 핀은 앞쪽을 따라가므로 이름이 있는 줄이 곧 핀이 있을 줄이다 */
const START = `# w1 회의\n\nw2 첫 문단\nw3 이어진 줄\n\n- w4 항목\n- w5 항목\n  - w6 안쪽\n  - w7 안쪽\n- [ ] w8 할 일\n\n> w9 인용\n\n1. w10 순서\n2. w11 순서\n\nw12 끝\n`
const NAMES = Array.from({ length: 12 }, (_, i) => `w${i + 1}`)
const has = (line: string | undefined, name: string): boolean => new RegExp(`${name}(?!\\d)`).test(line ?? '')

interface Desk {
  track: Track
  text(): string
  step(roll: (n: number) => number): void
  end(): void
}
function rich(): Desk {
  const element = document.createElement('div')
  document.body.append(element)
  const r: Rich = new Rich({ element, ui: createUi(), entryId: 'e1', editable: true, canToggle: () => true, paragraphFocus: () => false, keys: { settings: () => ({}), snippets: () => ({}), command: (id) => runEditorCommand(r.view, id) } }, START)
  const { view } = r
  let n = 0
  const spots = (): number[] => {
    const out: number[] = []
    view.state.doc.descendants((b, pos) => { if (b.isTextblock) for (let i = 0; i <= b.content.size; i++) out.push(pos + 1 + i) })
    return out
  }
  const put = (pos: number): void => view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos)))
  /** 이름 가운데를 자르지 않는다 */
  const safe = (pos: number): number => { const { parent, parentOffset } = view.state.doc.resolve(pos); const t = parent.textBetween(0, parent.content.size, undefined, ' '); return /\d/.test(t[parentOffset] ?? '') || /[w\d]/.test(t[parentOffset - 1] ?? '') ? pos - parentOffset : pos }
  return {
    track: new RichTrack(r, element, () => true), text: () => r.markdown(), end: () => { r.destroy(); element.remove() },
    step(roll) {
      const all = spots()
      const pos = safe(all[roll(all.length)]!)
      put(pos)
      const $p = view.state.doc.resolve(pos)
      const kind = roll(14)
      if (kind < 4) view.dispatch(view.state.tr.insertText(['가', '나 ', '다라'][roll(3)]!))
      else if (kind === 4) {
        // 이름 앞에 넣은 글과 이름 사이는 나누지 않는다. 그때는 이름이 아니라 앞쪽을 따라간다
        const [a, b] = [$p.parent.textBetween(0, $p.parentOffset, undefined, '\n'), $p.parent.textBetween($p.parentOffset, $p.parent.content.size, undefined, '\n')]
        if (!/[^\n]$/.test(a) || !/^[^\n]*w\d/.test(b)) splitBlock(view.state, view.dispatch)
      }
      else if (kind === 5) { put($p.start()); joinBackward(view.state, view.dispatch) }
      else if (kind === 6) deleteBlock(view, $p.before(Math.max(1, $p.depth)))
      else if (kind === 7) moveBlock(view, roll(2) ? 1 : -1)
      else if (kind === 8) undo(view.state, view.dispatch)
      else if (kind === 9) redo(view.state, view.dispatch)
      else if (kind === 10) turnBlock(view, $p.before(1), (['paragraph', 'h2', 'task', 'bullet'] as never[])[roll(4)]!)
      else if (kind === 11) view.dispatch(view.state.tr.insert($p.before(1), r.editor.schema.nodes['paragraph']!.create(null, r.editor.schema.text(`새 글 ${n++}`))))
      else if (kind === 13) {
        // 지우개로 줄을 비우고 앞줄에 합친다
        if ($p.parent.content.size) view.dispatch(view.state.tr.delete($p.start(), $p.end()))
        if (roll(3)) joinBackward(view.state, view.dispatch)
      }
      else { const to = safe(all[Math.min(all.length - 1, all.indexOf(pos) + roll(30))] ?? pos); if (to > pos) view.dispatch(view.state.tr.delete(pos, to)) }
    }
  }
}
function source(): Desk {
  const element = document.createElement('div')
  document.body.append(element)
  const s = new Source({ element, editable: true, wrap: true, tabSize: 4, spellcheck: false, keys: { settings: () => ({}), snippets: () => ({}), command: () => false }, onChange: () => {}, onBlur: () => {} }, START)
  const { view } = s
  let n = 0
  const line = (roll: (n: number) => number) => view.state.doc.line(1 + roll(view.state.doc.lines))
  return {
    track: new SourceTrack(s, element, () => true), text: () => s.text(), end: () => { s.destroy(); element.remove() },
    step(roll) {
      const l = line(roll)
      const kind = roll(10)
      if (kind < 3) view.dispatch({ changes: { from: roll(2) ? l.from : l.to, insert: ['가', '나 ', '다라'][roll(3)]! } })
      else if (kind === 3) view.dispatch({ changes: { from: roll(2) ? l.from : l.to, insert: '\n' } })
      else if (kind === 4 && l.from) view.dispatch({ changes: { from: l.from - 1, to: l.from } })
      else if (kind === 5) view.dispatch({ changes: { from: l.from, to: Math.min(view.state.doc.length, l.to + 1) } })
      else if (kind === 6) s.history(roll(2) ? 'undo' : 'redo')
      else if (kind === 7) view.dispatch({ changes: { from: l.from, insert: `새 글 ${n++}\n` } })
      else if (kind === 9) {
        view.dispatch({ changes: { from: l.from, to: l.to } })
        if (l.from && roll(3)) view.dispatch({ changes: { from: l.from - 1, to: l.from } })
      }
      else if (l.number < view.state.doc.lines) {
        // 아랫줄과 바꾼다
        const b = view.state.doc.line(l.number + 1)
        view.dispatch({ changes: { from: l.from, to: b.to, insert: `${b.text}\n${l.text}` }, selection: EditorSelection.cursor(l.from) })
      }
      expect(view.state).toBeInstanceOf(EditorState)
    }
  }
}
test.each([['블록 편집기', rich, 450, 0.04], ['원문 편집기', source, 450, 0.01]] as const)('%s: 아무렇게나 고쳐도 엉뚱한 줄에 붙지 않는다', (_name, make, rounds, most) => {
  let [seen, lost] = [0, 0]
  const wrong: string[] = []
  const strayed: string[] = []
  for (let seed = 1; seed <= rounds; seed++) {
    const roll = dice(seed)
    const d = make()
    let saved: Lines | null = null
    let broken = false
    d.track.start({ wrote: () => null, saved: (l) => { saved = l }, loaded: () => {}, moved: () => {} })
    const at = linesOf(START)
    d.track.lay(digest(START), NAMES.map((key, i) => ({ key, group: 'v', at: i, line: at.findIndex((l) => has(l, key)) })))
    for (let i = 0; i < 24; i++) {
      d.step(roll)
      if (roll(4) || i < 3) continue
      const text = d.text()
      d.track.taken(text)
      d.track.stored(text)
      const lines = linesOf(text)
      for (const [key, line] of saved!.at) {
        seen++
        const now = lines.findIndex((l) => has(l, key))
        // 제목은 줄바꿈을 <br>로 적어 여러 줄이 한 줄이 된다. 그 줄을 다시 문단으로 바꾸면 핀은 맨 앞을 따라간다
        if (d.text().includes('<br>') || broken) broken = true
        else if (line !== null && now >= 0 && line !== now) wrong.push(`${seed}/${i} ${key}: ${lines[line]} ≠ ${lines[now]}`)
        // 이름이 지워진 줄의 핀이 다른 이름의 줄로 갔다. 두 줄을 합친 뒤 제 글만 지웠을 때만 있다
        else if (line !== null && now < 0 && NAMES.some((k) => has(lines[line], k))) strayed.push(`${seed}/${i} ${key}: ${lines[line]}`)
        // 합친 줄에는 이른 것만 보인다
        if (line === null && now >= 0 && NAMES.filter((k) => has(lines[now], k)).length === 1) lost++
      }
    }
    d.end()
  }
  expect(wrong.slice(0, 5)).toEqual([])
  expect(strayed.length / seen, strayed.slice(0, 5).join('\n')).toBeLessThan(0.001)
  expect(seen).toBeGreaterThan(5000)
  expect(lost / seen).toBeLessThan(most)
})
