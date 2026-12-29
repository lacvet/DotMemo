/** 조정과 효과의 목록. 지금 그림으로 만든 작은 그림을 보고 고른다 */
import { ChevronDown } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { Button, Popover } from '../../../../ui'
import { type Kernel, KERNELS } from '../kernels'
import { paint, usePaint } from '../store'
import s from './effect.module.css'
import { openFx } from './fx'
import { peek, unpeek } from './peek'
import { type Msg, tr, trLater } from '../../../../../../shared/i18n'

const HEADS: Partial<Record<Kernel['kind'], Msg>> = { more: trLater('더 많은 효과') }
export function Gallery({ label, kinds }: { label: string; kinds: readonly Kernel['kind'][] }): ReactElement {
  const [open, setOpen] = useState(false)
  return (
    <Popover
      align="end" width={352} open={open} onOpenChange={setOpen}
      trigger={<Button variant="ghost" size="sm">{label}<ChevronDown size={14} /></Button>}
    >
      <div className={s.gallery}>
        {kinds.map((k) => <Group key={k} kind={k} onPick={() => setOpen(false)} />)}
      </div>
    </Popover>
  )
}
function Group({ kind, onPick }: { kind: Kernel['kind']; onPick: () => void }): ReactElement {
  const [images, setImages] = useState<ReadonlyMap<string, ImageBitmap>>(new Map())
  const has = usePaint((x) => x.doc !== null)
  useEffect(() => unpeek, [])
  useEffect(() => {
    if (!has) return
    let on = true
    void paint.fx.samples(kind).then((list) => { if (on) setImages(new Map(list.map((x) => [x.id, x.image]))) }, () => {})
    return () => { on = false }
  }, [kind, has])
  return (
    <section aria-label={tr(HEADS[kind] ?? trLater('기본'))} onPointerLeave={unpeek}>
      {HEADS[kind] && <h4>{tr(HEADS[kind])}</h4>}
      {KERNELS.filter((k) => k.kind === kind).map((k) => (
        <button
          key={k.id} type="button" onPointerEnter={() => peek(k.id)} onFocus={(e) => { if (e.target.matches(':focus-visible')) peek(k.id) }}
          onClick={() => { onPick(); openFx(k.id) }}
        >
          <Sample image={images.get(k.id)} />
          {tr(k.name)}
        </button>
      ))}
    </section>
  )
}
function Sample({ image }: { image: ImageBitmap | undefined }): ReactElement {
  const c = useRef<HTMLCanvasElement>(null)
  useEffect(() => { if (image) c.current?.getContext('2d')?.drawImage(image, 0, 0) }, [image])
  return <canvas ref={c} width={204} height={136} />
}
