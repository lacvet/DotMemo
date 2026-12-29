/** 창의 머리: 찾기, 멈추기, 지우기와 설정. 그 아래 종류 */
import { Ellipsis, Eraser, Pause, Play, Search, Settings, SkipForward, Trash2 } from 'lucide-react'
import type { ReactElement, Ref } from 'react'
import { tr } from '../../../../../../shared/i18n'
import type { ClipFilter, ClipsState, PauseFor } from '../../../../../../shared/tools/clips'
import { api } from '../../../../lib/api'
import { IconButton, Menu, Segmented } from '../../../../ui'
import s from './list.module.css'

const KINDS: readonly { value: ClipFilter; name: () => string }[] = [
  { value: 'all', name: () => tr('모두') }, { value: 'text', name: () => tr('글') }, { value: 'table', name: () => tr('표') },
  { value: 'image', name: () => tr('그림') }, { value: 'link', name: () => tr('링크') }, { value: 'pin', name: () => tr('고정@@상태') }
]

interface Props {
  state: ClipsState
  q: string
  kind: ClipFilter
  active: string | undefined
  find: Ref<HTMLInputElement>
  back: () => HTMLElement | null
  onFind: (q: string) => void
  onFocus: () => void
  onKind: (kind: ClipFilter) => void
  onSheet: (name: 'clear') => void
  run: (p: Promise<unknown>) => void
  /** 모은 것을 지웠다. 골라 둔 것은 더 없을 수 있다 */
  onWiped: () => void
}
export function Head({ state: x, q, kind, active, find, back, onFind, onFocus, onKind, onSheet, run, onWiped }: Props): ReactElement {
  const pause = (how: PauseFor): void => run(api.clips.pause(how))
  const still = x.stopped || x.blocked || !!x.paused || x.once
  const forget = (minutes: 10 | 60): void => {
    onWiped()
    run(api.clips.removeRecent(minutes))
  }
  return (
    <>
      <header className={s.head}>
        <Search size={18} aria-hidden />
        <input
          // biome-ignore lint/a11y/noAutofocus: 열면 바로 찾는다
          autoFocus ref={find} value={q} spellCheck={false} onChange={(e) => onFind(e.target.value)} onFocus={onFocus}
          role="combobox" aria-expanded aria-controls="clips-list" aria-activedescendant={active}
          aria-label={tr('클립보드 모음에서 찾기')} placeholder={tr('글, 이름, ‘어제’로 찾기')}
        />
        {still ? (
          <IconButton icon={Play} label={tr('다시 모으기')} onClick={() => (x.stopped || x.blocked ? run(api.clips.restart()) : pause('none'))} />
        ) : (
          <Menu
            align="end" backTo={back}
            trigger={<IconButton icon={Pause} label={tr('멈추기')} />}
            items={[
              { label: tr('다음 한 번만 빼기'), icon: SkipForward, onSelect: () => pause('once') },
              { separator: true },
              { label: tr('10분 동안 멈추기'), icon: Pause, onSelect: () => pause('10') },
              { label: tr('1시간 동안 멈추기'), icon: Pause, onSelect: () => pause('60') },
              { label: tr('앱을 다시 켤 때까지'), icon: Pause, onSelect: () => pause('restart') }
            ]}
          />
        )}
        <Menu
          align="end" backTo={back}
          trigger={<IconButton icon={Ellipsis} label={tr('지우기와 설정')} />}
          items={[
            { label: tr('최근 10분 지우기'), icon: Eraser, onSelect: () => forget(10) },
            { label: tr('최근 1시간 지우기'), icon: Eraser, onSelect: () => forget(60) },
            { label: tr('모두 지우기…'), icon: Trash2, danger: true, onSelect: () => onSheet('clear') },
            { separator: true },
            // 끄는 것과 기간은 설정에 있다
            { label: tr('설정'), icon: Settings, onSelect: () => run(api.clips.settings('keys')) }
          ]}
        />
      </header>
      <div className={s.kinds}>
        <Segmented value={kind} options={KINDS.map((k) => ({ value: k.value, label: k.name() }))} onChange={onKind} label={tr('종류')} />
      </div>
    </>
  )
}
