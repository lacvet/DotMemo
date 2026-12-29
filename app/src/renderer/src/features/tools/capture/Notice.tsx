/** 찍지 못한 까닭과 할 일 */
import { type ReactElement, type ReactNode, useState } from 'react'
import { api } from '../../../lib/api'
import { toastError } from '../../../lib/toast'
import { Button } from '../../../ui'
import s from './panel.module.css'
import { tr } from '../../../../../shared/i18n'

export function Notice({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }): ReactElement {
  return (
    <div className={s.notice} role="alert">
      <h2>{title}</h2>
      <p>{children}</p>
      <div className={s.row}><Button variant="primary" autoFocus onClick={onClose}>{tr('닫기')}</Button></div>
    </div>
  )
}
/** 맥의 화면 기록 권한이 없다. 운영체제의 창은 사용자가 누를 때만 띄운다 */
export function Denied({ onClose }: { onClose: () => void }): ReactElement {
  const [said, setSaid] = useState('')
  const ask = async (): Promise<void> => {
    const ok = await api.capture.askPermission()
    setSaid(ok ? tr('권한을 받았습니다. 다시 찍으세요.') : tr('아직 권한이 없습니다. 시스템 설정에서 DotMemo를 켠 뒤 앱을 끝내고 다시 켜세요.'))
  }
  return (
    <div className={s.notice} role="alert">
      <h2>{tr('화면을 읽을 권한이 없습니다')}</h2>
      <p>{tr('macOS는 허락한 앱만 화면을 찍게 합니다. 찍은 그림은 이 컴퓨터에만 있고 밖으로 보내지 않습니다.')}</p>
      <ol>
        <li>{tr('권한 요청하기를 누르면 macOS가 묻습니다.')}</li>
        <li>{tr('시스템 설정의 \'화면 및 시스템 오디오 녹음\'(이전 macOS는 \'화면 기록\')에서 DotMemo를 켭니다.')}</li>
        <li>{tr('DotMemo를 끝내고 다시 켭니다.')}</li>
      </ol>
      <p className={s.dim}>{tr('켜져 있는데도 이 화면이 나오면 목록에서 DotMemo를 지우고 다시 넣으세요. 앱을 업데이트한 뒤에 그럴 수 있습니다.')}</p>
      <p role="status">{said}</p>
      <div className={s.row}>
        <Button variant="primary" autoFocus onClick={() => void ask().catch(toastError)}>{tr('권한 요청하기')}</Button>
        <Button onClick={() => void api.capture.openSettings().catch(toastError)}>{tr('시스템 설정 열기')}</Button>
        <Button variant="ghost" onClick={onClose}>{tr('닫기')}</Button>
      </div>
    </div>
  )
}
