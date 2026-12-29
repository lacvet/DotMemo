/** 찍기 전에 물을 것: 화면 권한과, 앞서 끝내지 못한 절차 */
import { ImageOff } from 'lucide-react'
import { type ReactElement, useState } from 'react'
import { tr } from '../../../../../shared/i18n'
import type { StepsLeft } from '../../../../../shared/tools/steps'
import { api } from '../../../lib/api'
import { dayTime } from '../../../lib/format'
import { toastError } from '../../../lib/toast'
import { Button } from '../../../ui'
import { dock, useKeys } from '../common/Dock'
import { useSmall } from './pictures'
import s from './steps.module.css'

const close = (): void => void api.steps.leave().catch(toastError)

export function Denied(): ReactElement {
  const [said, setSaid] = useState('')
  useKeys({ Escape: close })
  const ask = async (): Promise<void> => {
    if (await api.steps.askScreen()) await api.steps.goOn()
    else setSaid(tr('아직 권한이 없습니다. 시스템 설정에서 DotMemo를 켠 뒤 앱을 끝내고 다시 켜세요.'))
  }
  return (
    <section className={`${dock.card} ${s.denied}`} role="alert">
      <h2>{tr('화면을 읽을 권한이 없습니다')}</h2>
      <p>{tr('macOS는 허락한 앱만 화면을 찍게 합니다. 찍은 화면은 이 컴퓨터에만 있고 밖으로 보내지 않습니다.')}</p>
      <ol>
        <li>{tr('권한 요청하기를 누르면 macOS가 묻습니다.')}</li>
        <li>{tr('시스템 설정의 \'화면 및 시스템 오디오 녹음\'(이전 macOS는 \'화면 기록\')에서 DotMemo를 켭니다.')}</li>
        <li>{tr('DotMemo를 끝내고 다시 켭니다.')}</li>
      </ol>
      <p role="status">{said}</p>
      <div className={s.row}>
        <Button variant="primary" autoFocus onClick={() => void ask().catch(toastError)}>{tr('권한 요청하기')}</Button>
        <Button onClick={() => void api.steps.openSettings().catch(toastError)}>{tr('시스템 설정 열기')}</Button>
        <Button variant="ghost" onClick={close}>{tr('닫기')}</Button>
      </div>
    </section>
  )
}

export function LeftCard({ left }: { left: StepsLeft }): ReactElement {
  const picture = useSmall(left.id, left.first)
  useKeys({ Escape: close })
  const run = (f: () => Promise<void>) => (): void => void f().catch(toastError)
  return (
    <section className={`${dock.card} ${s.left}`} aria-label={tr('끝내지 않은 절차가 있습니다')}>
      <span className={s.leftShot}>{picture ? <img src={picture} alt="" draggable={false} /> : <ImageOff size={18} aria-hidden />}</span>
      <div>
        <h2>{tr('끝내지 않은 절차가 있습니다')}</h2>
        <p>{tr('‘{title}’ · {n}단계 · {when}', { title: left.title || tr('제목 없는 절차'), n: left.count, when: dayTime(left.at) })}</p>
        <div className={s.row}>
          <Button variant="primary" autoFocus onClick={run(() => api.steps.goOn())}>{tr('이어서 찍기')}</Button>
          <Button onClick={run(() => api.steps.finish())}>{tr('다듬기@@절차')}</Button>
          <span className={s.space} />
          <Button variant="ghost" onClick={run(() => api.steps.fresh())}>{tr('새로 시작')}</Button>
        </div>
        <small>{tr('새로 시작해도 앞의 것은 \'끝내지 않은 절차\'에 남습니다.')}</small>
      </div>
    </section>
  )
}
