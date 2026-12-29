/** 설정의 ‘점검’: 이은 서버가 답하는지, 얼마나 빠른지, 답의 모양, 그림 읽기와 임베딩을 본다. 누를 때만 보낸다 */
import { Check, CircleAlert, CircleHelp, Minus, X } from 'lucide-react'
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
/** 없어도 되는 것. 안 되어도 고칠 일이 아니므로 경고로 보이지 않는다. ok가 null이면 서버가 바쁘거나 끊겨 보지 못한 것이다 */
const Extra = ({ ok, children }: { ok: boolean | null; children: ReactNode }): ReactElement => (
  <li>
    {ok ? <Check size={16} aria-label={tr('됩니다')} /> : ok === null ? <CircleHelp size={16} aria-label={tr('확인하지 못함')} /> : <Minus size={16} aria-label={tr('안 됩니다')} />}
    <span>{children}</span>
  </li>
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
          <Extra ok={got.sees}>
            {got.sees ? tr('그림을 읽습니다.') : got.sees === null ? tr('그림을 읽는지는 확인하지 못했습니다. 서버가 바쁘지 않을 때 다시 점검하세요.')
              : tr('시험 그림의 숫자를 읽지 못했습니다. 그림을 읽는 모델이 아닐 수 있습니다.')}
          </Extra>
          <Extra ok={got.embeds === null ? null : got.embeds !== false}>
            {got.embeds ? tr('뜻이 비슷한 글을 찾는 데 쓰는 임베딩이 됩니다. 모델: {name}', { name: got.embeds })
              : got.embeds === null ? tr('임베딩이 되는지는 확인하지 못했습니다. 서버가 바쁘지 않을 때 다시 점검하세요.')
                : tr('이 주소에서 임베딩 모델을 찾지 못했습니다.')}
          </Extra>
        </ul>
      )}
      {got && <p className={s.muted}>{tr('그림 읽기와 임베딩은 지금 있는 AI 기능에 쓰지 않으므로 없어도 됩니다.')}</p>}
    </>
  )
}
