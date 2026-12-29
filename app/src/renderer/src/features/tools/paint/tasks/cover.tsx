/** 가리기. 끌어서 덮고, 덮은 것은 저장하기 전까지 옮기거나 지울 수 있다 */
import { EyeOff } from 'lucide-react'
import type { ReactElement } from 'react'
import { create } from 'zustand'
import { BLACK, normal, unitOf } from '../../common/annotate/model'
import { Button, Segmented } from '../../../../ui'
import { paint, usePaint } from '../store'
import { overlay } from '../view/overlay'
import { beginTask, endTask } from './task'
import { type Msg, tr, trLater } from '../../../../../../shared/i18n'

type Kind = 'cover' | 'mosaic'
const useCover = create<{ kind: Kind }>()(() => ({ kind: 'cover' }))
const SAY: Record<Kind, Msg> = {
  cover: trLater('저장한 그림에는 가린 내용이 남지 않습니다'), mosaic: trLater('글자는 맞혀 볼 수 있습니다. 개인정보는 단색으로 가리세요')
}
/** 이보다 작게 끌면 잘못 누른 것으로 본다 */
const LEAST = 3

async function add(b: { x: number; y: number; w: number; h: number }): Promise<void> {
  const { kind } = useCover.getState()
  const { w } = usePaint.getState().doc!
  const seed = kind === 'mosaic' ? { seed: crypto.getRandomValues(new Uint32Array(1))[0]! } : {}
  await paint.send.notes.add({ kind, ...b, ink: BLACK, size: 1, ...seed }, unitOf(w), kind === 'cover' ? tr('가리기') : tr('모자이크'), 'eye-off')
}
export function beginCover(): void {
  const { kind } = useCover.getState()
  beginTask({
    id: 'cover', icon: EyeOff, say: tr('가릴 곳을 끌어서 덮으세요'), more: tr(SAY[kind]), Controls, cursor: 'crosshair', stays: true,
    cancel() {
      overlay.show('cover', null)
      endTask('cover')
    },
    hands: {
      press(from) {
        let b = { x: from.x, y: from.y, w: 0, h: 0 }
        return {
          move(p) {
            b = normal({ x: from.x, y: from.y, w: p.x - from.x, h: p.y - from.y })
            overlay.show('cover', (g, v) => {
              const [x, y, w, h] = [v.x + b.x * v.z, v.y + b.y * v.z, b.w * v.z, b.h * v.z]
              g.fillStyle = kind === 'cover' ? BLACK : 'rgb(139 141 152 / 0.75)'
              g.fillRect(x, y, w, h)
              g.strokeStyle = 'rgb(255 255 255 / 0.8)'
              g.strokeRect(x, y, w, h)
            })
          },
          up() {
            // 작업자가 덮을 때까지 남겨 가린 것이 다시 비치지 않게 한다
            if (Math.min(b.w, b.h) >= LEAST) void add(b).then(() => paint.read.frame()).finally(() => overlay.show('cover', null))
            else overlay.show('cover', null)
          },
          cancel: () => overlay.show('cover', null)
        }
      }
    }
  })
}
function Controls(): ReactElement {
  const kind = useCover((x) => x.kind)
  const sel = usePaint((x) => x.doc?.sel?.box)
  return (
    <>
      {sel && <Button onClick={() => void add(sel)}>{tr('고른 곳 덮기')}</Button>}
      <Segmented
        label={tr('가리는 방법')} value={kind} options={[{ value: 'cover', label: tr('단색') }, { value: 'mosaic', label: tr('모자이크') }]}
        onChange={(v) => {
          useCover.setState({ kind: v })
          beginCover()
        }}
      />
    </>
  )
}
