/** 지금 편집기에서 고른 글을 쥐고 있다가, 창에서 만든 글을 그 자리에 넣는다. 그동안 글이 바뀌었으면 넣지 않는다 */
import { Fragment, type Node } from '@tiptap/pm/model'
import { AllSelection, NodeSelection } from '@tiptap/pm/state'
import { parseMarkdown } from './engine'
import type { Rich } from './rich'
import type { Source } from './source'

/** over: 고른 글을 바꾼다 · below: 고른 글 아래 · end: 맨 아래 · whole: 본문 전체를 바꾼다 */
export type PutWhere = 'over' | 'below' | 'end' | 'whole'
export interface Held {
  /** 고른 글. 고르지 않았으면 빈 글 */
  picked: string
  whole: string
  editable: boolean
  /** 고른 글을 이 글로 바꿀 수 있는지. 목록의 일부에 문단을 넣는 것처럼 들어가지 않는 것도 있다 */
  swaps(md: string): boolean
  /** 넣었으면 true. 그동안 글이 바뀌었으면 false */
  put(md: string, where: PutWhere): boolean
}

export const holdRich = (r: Rich): Held => {
  const { state } = r.view
  const { doc, selection, schema } = state
  const { $from, $to, from, to } = selection
  // 모두 고른 것은 본문 전체와 같다
  const some = !selection.empty && !(selection instanceof NodeSelection || selection instanceof AllSelection) && !!doc.textBetween(from, to, ' ').trim()
  // 한 문단 안이면 그 글자만, 여러 문단에 걸치면 걸친 블록을 통째로 다룬다
  const inside = some && $from.sameParent($to) && $from.parent.isTextblock
  const range = some && !inside ? $from.blockRange($to) : null
  const [start, end] = inside ? [from, to] : range ? [range.start, range.end] : [0, 0]
  const nodes = inside ? [schema.nodes['paragraph']!.create(null, $from.parent.cut($from.parentOffset, $to.parentOffset).content)] : range ? Array.from({ length: range.endIndex - range.startIndex }, (_, i) => range.parent.child(range.startIndex + i)) : []
  const code = inside && !!$from.parent.type.spec.code
  /** 고른 자리에 들어갈 모양. 들어가지 않으면 null */
  const fit = (md: string): Fragment | null => {
    if (code) return Fragment.from(schema.text(md.replace(/^\s*(`{3,})[^\n]*\n([\s\S]*?)\n\1\s*$/, '$2')))
    const made = parseMarkdown(schema, md)
    if (inside) return made.length === 1 && made[0]!.type.name === 'paragraph' ? made[0]!.content : null
    if (!range) return null
    const tries = [Fragment.from(made), ...(made.length === 1 && made[0]!.type === range.parent.type ? [made[0]!.content] : [])]
    return tries.find((f) => range.parent.canReplace(range.startIndex, range.endIndex, f)) ?? null
  }
  return {
    swaps: (md) => some && !!md.trim() && !!fit(md),
    picked: some ? wrapped(r, nodes, range?.parent.type.name) : '', whole: r.source, editable: r.view.editable,
    put(md, where) {
      const { view } = r
      if (view.isDestroyed || !view.editable || !view.state.doc.eq(doc)) return false
      const made = parseMarkdown(schema, md)
      const swap = where === 'over' ? fit(md) : null
      const { tr } = view.state
      if (where === 'whole') tr.replaceWith(0, doc.content.size, made)
      else if (where === 'end') tr.insert(doc.content.size, made)
      else if (swap) tr.replaceWith(start, end, swap)
      // 고른 자리에 들어가지 않는 모양이면 바깥 블록째 바꾸지 않고 그 아래에 넣는다
      else tr.insert($to.after(1), made)
      view.dispatch(tr.scrollIntoView())
      view.focus()
      return true
    }
  }
}
/** 목록의 항목만 고르면 목록으로 감싸야 '- '가 남는다 */
function wrapped(r: Rich, nodes: readonly Node[], parent: string | undefined): string {
  const { schema } = r.view.state
  const list = parent && nodes[0] && !schema.topNodeType.contentMatch.matchType(nodes[0].type) ? schema.nodes[parent] : undefined
  return r.fragment(list ? [list.create(null, nodes as never)] : nodes).trim()
}

export const holdSource = (s: Source): Held => {
  const { state } = s.view
  const { doc } = state
  let { from, to } = state.selection.main
  // 끝의 줄바꿈까지 고르면 다음 줄이 이어 붙거나 다음 줄 아래에 들어간다
  while (to > from && /\s/.test(state.sliceDoc(to - 1, to))) to--
  while (from < to && state.sliceDoc(from, from + 1) === '\n') from++
  return {
    swaps: (md) => to > from && !!md.trim(), picked: state.sliceDoc(from, to), whole: doc.toString(), editable: !state.readOnly,
    put(md, where) {
      if (s.view.state.readOnly || !s.view.state.doc.eq(doc)) return false
      const at = where === 'end' ? doc.length : doc.lineAt(to).to
      const changes = where === 'whole' ? { from: 0, to: doc.length, insert: md } : where === 'over' ? { from, to, insert: md } : { from: at, insert: `${at ? '\n\n' : ''}${md}\n` }
      s.view.dispatch({ changes, scrollIntoView: true })
      s.view.focus()
      return true
    }
  }
}
