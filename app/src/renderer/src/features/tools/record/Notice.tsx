/** 찍지 못한 까닭과 할 일 */
import { type ReactElement, type ReactNode, useState } from 'react'
import type { RecordState } from '../../../../../shared/tools/record'
import { api } from '../../../lib/api'
import { toastError } from '../../../lib/toast'
import { Button } from '../../../ui'
import { dock, useKeys } from '../common/Dock'
import s from './record.module.css'
import { tr } from '../../../../../shared/i18n'

export const closeBar = (): void => void api.record.close().catch(() => {})
/** 고른 것을 그대로 두고 새 막대를 연다 */
type From = RecordState['from']
export const again = (from: From): void => void api.record.start('again', from ?? undefined).catch(toastError)

export function Notice({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }): ReactElement {
  useKeys({ Escape: closeBar })
  return (
    <section className={`${dock.card} ${s.notice}`} role="alert">
      <h2>{title}</h2>
      {children}
      <div className={s.row}>
        {actions}
        <Button variant={actions ? 'ghost' : 'primary'} autoFocus={!actions} onClick={closeBar}>{tr('닫기')}</Button>
      </div>
    </section>
  )
}
/** 맥의 화면 기록 권한이 없다. 운영체제의 창은 사용자가 누를 때만 띄운다 */
export function Denied({ from }: { from: From }): ReactElement {
  const [said, setSaid] = useState('')
  const ask = async (): Promise<void> => {
    if (await api.record.askScreen()) again(from)
    else setSaid(tr('아직 권한이 없습니다. 시스템 설정에서 DotMemo를 켠 뒤 앱을 끝내고 다시 켜세요.'))
  }
  return (
    <Notice
      title={tr('화면을 읽을 권한이 없습니다')} actions={(
        <>
          <Button variant="primary" autoFocus onClick={() => void ask().catch(toastError)}>{tr('권한 요청하기')}</Button>
          <Button onClick={() => void api.record.openSettings('screen').catch(toastError)}>{tr('시스템 설정 열기')}</Button>
        </>
      )}
    >
      <p>{tr('macOS는 허락한 앱만 화면을 찍게 합니다. 찍은 영상은 이 컴퓨터에만 있고 밖으로 보내지 않습니다.')}</p>
      <ol>
        <li>{tr('권한 요청하기를 누르면 macOS가 묻습니다.')}</li>
        <li>{tr('시스템 설정의 \'화면 및 시스템 오디오 녹음\'(이전 macOS는 \'화면 기록\')에서 DotMemo를 켭니다.')}</li>
        <li>{tr('DotMemo를 끝내고 다시 켭니다.')}</li>
      </ol>
      <p role="status">{said}</p>
    </Notice>
  )
}
/** kept: 찍은 것은 디스크에 있다 */
/** opening: 앞서 만든 영상을 열다가 */
export function Trouble({ why, kept, opening, from, retry }: { why: string; kept: boolean; opening: boolean; from: From; retry: () => void }): ReactElement {
  const mic = !kept && why.toLowerCase().includes(tr('마이크').toLowerCase())
  return (
    <Notice
      title={opening ? tr('영상을 열지 못했습니다') : kept ? tr('영상을 마무리하지 못했습니다') : tr('녹화하지 못했습니다')} actions={(
        <>
          {kept
            ? <Button variant="primary" autoFocus onClick={retry}>{tr('다시 해 보기')}</Button>
            : <Button variant="primary" autoFocus onClick={() => again(from)}>{opening ? tr('새로 찍기') : tr('다시 고르기')}</Button>}
          {mic && <Button onClick={() => void api.record.openSettings('mic').catch(toastError)}>{tr('시스템 설정 열기')}</Button>}
        </>
      )}
    >
      <p>{why}</p>
      {kept && <p className={s.dim}>{tr('찍은 것은 컴퓨터에 남아 있습니다. 지금 닫아도 앱을 다시 켤 때 이어서 마무리합니다.')}</p>}
    </Notice>
  )
}
