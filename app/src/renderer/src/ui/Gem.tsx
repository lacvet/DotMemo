/** 빈 화면의 작은 그림. 앱 아이콘처럼 접힌 마름모 위에 그 화면의 아이콘을 얹는다. 색은 테마에서 온다 */
import type { LucideIcon } from 'lucide-react'
import type { ReactElement } from 'react'
import s from './gem.module.css'

export function Gem({ icon: Icon, size = 'md', tone }: { icon: LucideIcon; size?: 'sm' | 'md'; tone?: 'good' | 'bad' }): ReactElement {
  return (
    <span className={s.gem} data-size={size} data-tone={tone} aria-hidden="true">
      <i /><i />
      <Icon size={size === 'sm' ? 16 : 24} strokeWidth={size === 'sm' ? 2.25 : 1.75} />
    </span>
  )
}
