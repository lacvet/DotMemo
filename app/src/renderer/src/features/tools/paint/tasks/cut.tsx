/** 배경 지우기. 지울 곳을 점선으로 보이고, 누른 곳을 더하거나 뺀다 */
import { Eraser } from 'lucide-react'
import type { ReactElement } from 'react'
import { create } from 'zustand'
import { SliderRow } from '../../../../ui/tool'
import type { CutState, Spot } from '../engine/parts/cut'
import { tellError } from '../refusal'
import { paint, usePaint } from '../store'
import { latest } from '../tools/latest'
import { fading } from '../view/after'
import { edgeOf } from '../view/outline'
import { overlay } from '../view/overlay'
import s from './cut.module.css'
import { beginTask, endTask } from './task'
import { tr } from '../../../../../../shared/i18n'

/** 사진의 고른 배경에서 물건을 건드리지 않는 값 */
const FIRST = 26
const useCut = create<{ tolerance: number; spots: readonly Spot[] }>()(() => ({ tolerance: FIRST, spots: [] }))
const { getState: now, setState: set } = useCut
let send = latest(async (_: null) => {})

function show({ sel, share }: CutState): void {
  if (usePaint.getState().task?.id !== 'cut') return
  const edge = sel && edgeOf(sel)
  overlay.show('cut', edge && ((g, v) => overlay.dashed(g, v, edge.path)), edge?.flows)
  usePaint.setState({ say: share && share < 0.01 ? tr('지울 곳 1% 아래') : tr('지울 곳 {n}%', { n: Math.round(share * 100) }) })
}
function change(p: Partial<ReturnType<typeof now>>): void {
  set(p)
  send.push(null)
}
function close(): void {
  overlay.show('cut', null)
  usePaint.setState({ say: null })
  endTask('cut')
}
export function beginCut(): void {
  set({ tolerance: FIRST, spots: [] })
  send = latest(async () => show(await paint.cut.pick(now().tolerance, now().spots)))
  beginTask({
    id: 'cut', icon: Eraser, ok: tr('지우기'), say: tr('점선 안을 지웁니다'), more: tr('누르면 더하고, Alt와 누르면 뺍니다'), Controls, cursor: 'crosshair',
    hands: {
      press(p) {
        const { w, h } = usePaint.getState().doc!
        if (p.x >= 0 && p.y >= 0 && p.x < w && p.y < h) change({ spots: [...now().spots, { x: p.x, y: p.y, off: p.alt || p.second }] })
        return undefined
      },
      // 더하거나 뺀 것만 하나씩 되돌린다
      typed(e) {
        if (e.code !== 'KeyZ' || !(e.ctrlKey || e.metaKey) || e.shiftKey || !now().spots.length) return false
        change({ spots: now().spots.slice(0, -1) })
        return true
      }
    },
    async run() {
      await fading(async () => {
        overlay.show('cut', null)
        await paint.cut.apply()
      })
      close()
    },
    cancel() {
      close()
      void paint.send.files.halt()
    }
  })
  paint.cut.open(FIRST).then(show, (e: unknown) => {
    close()
    tellError(e)
  })
}
function Controls(): ReactElement {
  const tolerance = useCut((x) => x.tolerance)
  const set = (v: number): void => change({ tolerance: v })
  return <div className={s.slide}><SliderRow label={tr('허용 오차')} min={0} max={90} reset={FIRST} value={tolerance} onChange={set} onDone={set} /></div>
}
