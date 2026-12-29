/** 설정의 ‘점검’: 이은 서버가 실제로 답하는지, 얼마나 빠른지, 답의 모양을 지키는지 본다. 누를 때만 보낸다 */
import { Check, CircleAlert, X } from 'lucide-react'
import { type ReactElement, type ReactNode, useState } from 'react'
import type { AiCheck } from '../../../../shared/ai'
import { tr } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import { toastError } from '../../lib/toast'
import { Button } from '../../ui'
import { useAiWork } from './run'
import s from './ai.module.css'

const seconds = (n: number): string => num(n < 10 ? Math.max(1, Math.round(n * 10)) / 10 : Math.round(n))
const Line = ({ ok, children }: { ok: boolean; children: ReactNode }): ReactElement => (
  <li>{ok ? <Check size={16} aria-label={tr('됩니다')} /> : <CircleAlert size={16} aria-label={tr('확인하세요')} />}<span>{children}</span></li>
)

/** 이은 뒤의 단추 줄. 점검이 도는 동안에는 멈추기만 둔다 */
export function ServerCheck({ children }: { children: ReactNode }): ReactElement {
  const work = useAiWork()
  const [got, setGot] = useState<AiCheck | null>(null)
  const go = async (): Promise<void> => { setGot(null); setGot(await work.check()) }
  return (
    <>
      <div className={s.line}>
        {work.going
          ? <><span role="status" className={s.muted}>{tr('점검하는 중입니다. 서버가 바쁘면 오래 걸립니다.')}</span><Button size="sm" icon={X} onClick={work.stop}>{tr('멈추기@@그만')}</Button></>
          : <><Button size="sm" onClick={() => void go().catch(toastError)}>{tr('점검')}</Button>{children}</>}
      </div>
      {work.error && <p className={s.bad} role="alert">{work.error}</p>}
      {got && (
        <ul className={s.checked} aria-label={tr('점검 결과')}>
          <Line ok>
            {tr('답을 받았습니다. 첫 글자까지 {n}초 걸렸습니다.', { n: seconds(got.first) })}
            {got.speed !== null && ` ${tr('그 뒤로 1초에 약 {n}자를 씁니다.', { n: num(Math.max(1, Math.round(got.speed))) })}`}
          </Line>
          {got.thinks && <Line ok={false}>{tr('모델이 먼저 생각한 뒤에 답해 첫 글자가 늦습니다. ‘바꾸기’에서 ‘생각하지 않고 바로 답하기’를 켜 보세요. 켜도 생각하는 모델이 있습니다.')}</Line>}
          <Line ok={got.shape}>
            {got.shape ? tr('할 일 뽑기와 일정 만들기에 필요한 답의 모양을 지킵니다.')
              : tr('서버가 답의 모양을 맞춰 주지 않습니다. 할 일 뽑기와 일정 만들기가 가끔 실패할 수 있습니다. 서버 관리자에게 구조화된 출력(response_format)을 쓸 수 있는지 물어보세요.')}
          </Line>
        </ul>
      )}
    </>
  )
}
