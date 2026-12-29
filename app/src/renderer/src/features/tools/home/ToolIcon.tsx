/** 도구의 아이콘과 색, 만든 것의 작은 그림 */
import { Wrench } from 'lucide-react'
import type { CSSProperties, ReactElement } from 'react'
import type { WorkItem } from '../../../../../shared/tools/works'
import { iconOf } from './icons'
import { usePicture } from './works'
import s from './icon.module.css'

/** 도구의 색. themes.css에 없는 도구는 강조색을 쓴다 */
export const colorOf = (id: string): string => `var(--tool-${id}, var(--accent-2))`
export const toneOf = (id: string): CSSProperties => ({ '--c': colorOf(id) }) as CSSProperties
export function ToolIcon({ id, size }: { id: string; size: number }): ReactElement {
  const src = iconOf(id)
  return src ? <img src={src} alt="" width={size} height={size} draggable={false} /> : <Wrench size={size} strokeWidth={1.5} aria-hidden />
}
/** 작은 그림의 모서리에 만든 도구를 붙인다 */
export function Thumb({ w, small }: { w: WorkItem; small?: boolean }): ReactElement {
  const picture = usePicture(w)
  return (
    <span className={s.thumb} data-small={small || undefined} style={toneOf(w.tool)}>
      {picture && <img src={picture} alt="" draggable={false} />}
      <ToolIcon id={w.tool} size={small ? 14 : 16} />
    </span>
  )
}
