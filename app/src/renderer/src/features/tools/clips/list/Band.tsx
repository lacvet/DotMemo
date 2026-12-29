/** 상태 띠 하나. 한 번에 하나만 보이고 위의 것이 먼저다 */
import { Info, type LucideIcon, Pause, SkipForward, TriangleAlert } from 'lucide-react'
import type { ReactElement } from 'react'
import { tr } from '../../../../../../shared/i18n'
import type { ClipsState } from '../../../../../../shared/tools/clips'
import { api } from '../../../../lib/api'
import { toast, toastError } from '../../../../lib/toast'
import { Button } from '../../../../ui'
import s from './list.module.css'
import { minutesLeft } from './useMinutes'

const run = (p: Promise<unknown>): void => void p.catch(toastError)
interface Act { label: string; run: () => void }

interface Props { state: ClipsState; now: number; failed: string | null; clearFailed: () => void; empty: () => void }
export function Band({ state: x, now, failed, clearFailed, empty }: Props): ReactElement | null {
  const band = (text: string, button?: Act | Act[], warn = false, Icon: LucideIcon = warn ? TriangleAlert : Info): ReactElement => (
    <div className={s.band} data-band data-warn={warn || undefined} role="status">
      <Icon size={15} aria-hidden />
      <span>{text}</span>{[button ?? []].flat().map((b) => <Button key={b.label} size="sm" onClick={b.run}>{b.label}</Button>)}
    </div>
  )
  const resume = { label: tr('다시 모으기'), run: () => run(api.clips.pause('none')) }
  const close = { label: tr('닫기'), run: () => run(api.clips.dismiss()) }
  if (failed) return band(failed, { label: tr('닫기'), run: clearFailed }, true)
  if (x.blocked) {
    const text = tr('macOS가 읽지 못하게 했습니다. 시스템 설정의 ‘다른 앱에서 붙여넣기’에서 DotMemo를 허용하세요.')
    return band(text, { label: tr('시스템 설정 열기'), run: () => run(api.clips.settings('paste')) }, true)
  }
  if (x.shut) {
    const text = tr('모아 둔 것을 열지 못했습니다. 지금 복사하는 것은 앱을 끌 때까지만 둡니다.')
    return band(text, [{ label: tr('다시 시도'), run: () => run(api.clips.retry()) }, { label: tr('비우고 새로 시작'), run: empty }], true)
  }
  if (x.stopped) return band(tr('복사한 것을 알아채지 못하고 있어 모으기를 멈췄습니다.'), { label: tr('다시 시작'), run: () => run(api.clips.restart()) }, true)
  // 방금 보낸 것. 잠깐 동안 되돌릴 수 있어 멈춤보다 먼저 보인다. 멈춘 것은 머리와 맨 아래에도 보인다
  if (x.undo) {
    return band(x.undo, [
      { label: tr('실행 취소'), run: () => run(api.clips.undo(true).then(() => { toast(tr('되돌렸습니다.')) })) },
      { label: tr('닫기'), run: () => run(api.clips.undo(false)) }
    ])
  }
  if (x.paused) {
    const text = x.paused.until === null
      ? tr('앱을 다시 켤 때까지 모으지 않습니다.')
      : tr('모으기를 멈췄습니다. {n}분 뒤에 다시 모읍니다.', { n: minutesLeft(x.paused.until, now) })
    return band(text, resume, true, Pause)
  }
  if (x.once) return band(tr('다음에 복사하는 것 하나는 남기지 않습니다.'), { label: tr('취소'), run: resume.run }, true, SkipForward)
  if (x.lost) return band(tr('암호를 푸는 열쇠를 읽지 못해 전에 모은 것을 비웠습니다. 되살릴 수 없습니다.'), close, true)
  if (x.big) return band(tr('방금 복사한 것은 너무 커서 남기지 않았습니다. 글은 10만 자, 그림은 10MB까지입니다.'), close)
  if (x.keyError) return band(x.keyError, { label: tr('단축키 정하기'), run: () => run(api.clips.settings('keys')) }, true)
  if (!x.files) {
    return band(x.canKeep
      ? tr('파일로 남기지 않습니다. 앱을 끄면 고정한 것까지 모두 지워집니다.')
      : tr('이 컴퓨터에서는 암호를 쓸 수 없어 파일로 남기지 않습니다. 앱을 끄면 모두 지워집니다.'))
  }
  return null
}
