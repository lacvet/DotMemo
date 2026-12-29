/** 작업자가 보낸 작은 그림. 이름은 '파일' 또는 '파일/레이어' */
import { type ReactElement, useEffect, useRef } from 'react'
import { THUMB } from '../engine/state'
import { usePaint } from '../store'

export function Thumb({ name, className }: { name: string; className?: string | undefined }): ReactElement {
  const ref = useRef<HTMLCanvasElement>(null)
  const image = usePaint((x) => x.thumbs.get(name))
  useEffect(() => {
    const g = ref.current!.getContext('2d')!
    g.clearRect(0, 0, THUMB.w, THUMB.h)
    if (image) g.drawImage(image, 0, 0)
  }, [image])
  return <canvas ref={ref} className={className} width={THUMB.w} height={THUMB.h} aria-hidden />
}
