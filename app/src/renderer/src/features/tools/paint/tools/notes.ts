/** 글과 도형. 다시 고칠 수 있는 레이어가 된다 */
import { Shapes, Type } from 'lucide-react'
import { boundsOf } from '../../common/annotate/kinds'
import { type Draft, type Layer as Mark, unitOf } from '../../common/annotate/model'
import { envOf, paintLayer } from '../../common/annotate/paint'
import { isTiny, pulled } from '../../common/annotate/place'
import type { LayerState } from '../engine/state'
import { paint, usePaint } from '../store'
import { overlay } from '../view/overlay'
import type { Drag, Press, Tool } from './types'
import { TOOL_KEYS } from '../shortcuts'
import { tr, trLater } from '../../../../../../shared/i18n'

const { getState: now, setState: set } = usePaint
const unitNow = (): number => unitOf(now().doc!.w)

function shape(from: Press): Drag {
  const { opts, ink, back } = now()
  const brush = { kind: opts.shape, ink: from.second ? back : ink, size: opts.line }
  const unit = unitNow()
  const env = envOf(unit)
  const at = (p: Press): Draft => pulled(brush, { from, to: p, path: [], straight: p.shift, side: null }, null, unit)
  return {
    move(p) {
      const l: Mark = { ...at(p), id: 0 }
      overlay.show('mark', (g, v) => {
        g.translate(v.x + l.x * v.z, v.y + l.y * v.z)
        g.scale(v.z, v.z)
        paintLayer(g, l, env)
      })
    },
    up(p) {
      const l = at(p)
      if (!isTiny(l, unit)) {
        // 작업자가 그릴 때까지 겹친 그림을 남겨 깜빡이지 않게 한다
        void paint.notes.add(l, unit, tr('도형 넣기'), 'shapes').finally(() => requestAnimationFrame(() => overlay.show('mark', null)))
      } else overlay.show('mark', null)
    },
    cancel: () => overlay.show('mark', null)
  }
}

// ── 글 ──
export type Letters = Pick<Mark, 'ink' | 'size' | 'mono'>
/** 쓰는 중인 글. id가 있으면 그 레이어를 고친다 */
export interface Writing extends Letters {
  id: number | null
  unit: number
  x: number
  y: number
  text: string
}
function textAt(p: Press): LayerState | undefined {
  return now().doc!.layers.findLast((l) => {
    if (l.hidden || l.locked || l.mark?.kind !== 'text') return false
    const b = boundsOf(l.mark, envOf(l.unit!))
    return p.x >= b.x && p.y >= b.y && p.x < b.x + b.w && p.y < b.y + b.h
  })
}
export function rewrite(l: LayerState): void {
  const { mark, unit } = l
  if (mark?.kind !== 'text') return
  void paint.send.layers.pick(l.id)
  // 쓰는 동안 아래에 같은 글이 비치지 않게 감춘다
  void paint.send.layers.peek(l.id, { opacity: 0 })
  set({ writing: { id: l.id, unit: unit!, x: mark.x, y: mark.y, text: mark.text ?? '', ink: mark.ink, size: mark.size, ...(mark.mono && { mono: true }) } })
}
export function finishWriting(): void {
  const { writing: w } = now()
  if (!w) return
  set({ writing: null })
  const { id, unit, x, y, text, ink, size, mono } = w
  const done = !text.trim()
  if (id !== null) {
    void paint.send.files.halt()
    if (done) void paint.send.layers.drop(id)
    else void paint.send.notes.set(id, { text, ink, size, mono: !!mono }, tr('글 고치기'), 'type')
  } else if (!done) void paint.send.notes.add({ kind: 'text', x, y, w: 0, h: 0, ink, size, text, ...(mono && { mono }) }, unit, tr('글 넣기'), 'type')
}
export const NOTES: Tool[] = [
  {
    id: 'text', ...TOOL_KEYS.text, icon: Type, cursor: 'text', options: ['letter', 'mono'], hint: trLater('글을 쓸 자리를 누릅니다. 쓴 글을 누르면 다시 고칩니다. 다 쓰면 Esc를 누릅니다.'),
    press(p) {
      const { writing, ink, opts } = now()
      // 바깥을 누르면 쓰던 글을 마친다
      if (writing) finishWriting()
      else {
        const known = textAt(p)
        if (known) rewrite(known)
        else set({ writing: { id: null, unit: unitNow(), x: p.x, y: p.y, text: '', ink, size: opts.letter, ...(opts.mono && { mono: true }) } })
      }
      return undefined
    },
    tune: (o) => { const { writing: w } = now(); if (w) set({ writing: { ...w, size: o.letter, mono: o.mono } }) },
    leave: finishWriting
  },
  {
    id: 'shape', ...TOOL_KEYS.shape, icon: Shapes, cursor: 'crosshair', options: ['shape', 'line'],
    hint: trLater('끌어서 그립니다. Shift를 누르면 비율이나 각도를 맞춥니다. 그린 뒤에도 레이어를 골라 고칠 수 있습니다.'), press: shape
  }
]
