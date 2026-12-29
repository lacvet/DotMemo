/** 트레이와 맥의 메뉴 막대에 내는 줄. 창을 열지 않고 지금 모으는지 보고 멈춘다 */
import type { MenuItemConstructorOptions } from 'electron'
import { tr } from '../../../shared/i18n'
import type { PauseFor } from '../../../shared/tools/clips'

export interface TrayStatus {
  /** off: 켜지 않았거나 지금 쓸 수 없다. stopped: 알림이 끊겼거나 읽기가 막혔다 */
  mode: 'off' | 'on' | 'paused' | 'stopped'
  until: number | null
  once: boolean
}
export interface TrayActions {
  open: () => void
  pause: (how: PauseFor) => void
  restart: () => void
}

/** 꺼져 있으면 null. 표에 적은 '클립보드 모음' 한 줄만 남는다 */
export function clipsTray(s: TrayStatus, now: number, act: TrayActions): MenuItemConstructorOptions[] | null {
  if (s.mode === 'off') return null
  const open = { label: tr('클립보드 모음 열기'), click: act.open }
  if (s.mode === 'on') {
    return [
      { label: tr('클립보드 모으는 중'), enabled: false },
      open,
      { label: tr('다음 한 번만 빼기'), enabled: !s.once, click: () => act.pause('once') },
      {
        label: tr('멈추기'),
        submenu: [
          { label: tr('10분'), click: () => act.pause('10') },
          { label: tr('1시간'), click: () => act.pause('60') },
          { label: tr('앱을 다시 켤 때까지'), click: () => act.pause('restart') }
        ]
      }
    ]
  }
  const left = s.mode === 'paused' && s.until !== null ? Math.max(1, Math.ceil((s.until - now) / 60_000)) : null
  return [
    { label: left === null ? tr('클립보드 모으기 멈춤') : tr('클립보드 모으기 멈춤 · {n}분 남음', { n: left }), enabled: false },
    open,
    { label: tr('다시 모으기'), click: s.mode === 'stopped' ? act.restart : () => act.pause('none') }
  ]
}
