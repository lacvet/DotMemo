/** 고른 글과 도형의 색, 굵기, 글을 고친다. 옮기기 도구의 옵션 줄에 보인다 */
import { PaintBucket, Type } from 'lucide-react'
import type { ReactElement } from 'react'
import { Button, Segmented } from '../../../../ui'
import { type Size, SIZES } from '../../common/annotate/model'
import { layerNow, paint, usePaint } from '../store'
import { rewrite } from '../tools/notes'
import { OPTIONS } from '../tools/options'
import { named, tr } from '../../../../../../shared/i18n'

export function MarkOptions(): ReactElement | null {
  const l = usePaint(() => layerNow())
  const ink = usePaint((x) => x.ink)
  const { mark } = l ?? {}
  if (!l || !mark || ['spot', 'cover', 'mosaic', 'picture'].includes(mark.kind)) return null
  const letters = mark.kind === 'text' || mark.kind === 'number'
  const set = paint.send.notes.set
  return (
    <>
      <Segmented
        label={letters ? tr('글자 크기') : tr('굵기')} value={String(mark.size)}
        options={named((letters ? OPTIONS.letter.options : SIZES).map((o) => ({ value: String(o.value), label: o.label })))}
        onChange={(v) => void set(l.id, { size: Number(v) as Size }, tr('굵기 바꾸기'), 'sliders')}
      />
      <Button size="sm" icon={PaintBucket} disabled={mark.ink === ink} onClick={() => void set(l.id, { ink }, tr('색 바꾸기'), 'paint-bucket')}>{tr('주 색으로 바꾸기')}</Button>
      {mark.kind === 'text' && <Button size="sm" icon={Type} onClick={() => rewrite(l)}>{tr('글 고치기')}</Button>}
    </>
  )
}
