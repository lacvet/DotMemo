/** 켜는 화면. 무엇이 남고 무엇을 거르지 못하는지 같은 크기로 보이고, 기간을 고르게 한다. Enter를 눌러도 켜지지 않는다 */
import { ArrowRight, Building2, Check, Clock, EyeOff, HardDrive, type LucideIcon, Shield, ShieldAlert, ShieldCheck, TriangleAlert } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { MASKED_KINDS } from '../../../../../shared/clips/sort'
import { tr } from '../../../../../shared/i18n'
import { maskPrivate } from '../../../../../shared/privacy'
import { localDate } from '../../../../../shared/text'
import { type ClipPeriod, DEFAULT_PERIOD } from '../../../../../shared/tools/clips'
import { api } from '../../../lib/api'
import { toastError } from '../../../lib/toast'
import { Button, confirm, Segmented } from '../../../ui'
import { iconOf } from '../home/icons'
import { close } from './Panel'
import s from './clips.module.css'

/** 앱이 실제로 가리는 모양을 그대로 보인다 */
const masked = (text: string): string => maskPrivate(text, MASKED_KINDS, localDate(new Date()))

interface Example { icon: LucideIcon; from: string; to: string; result?: string; warn?: boolean; i: number }
function Sample({ icon: Icon, from, to, result, warn, i }: Example): ReactElement {
  return (
    <li data-warn={warn || undefined} style={{ animationDelay: `${120 + i * 70}ms` }}>
      <code>{from}</code><ArrowRight size={14} aria-hidden />
      <span><Icon size={15} aria-hidden />{to}{result && <code>{result}</code>}</span>
    </li>
  )
}

export function Enable({ canKeep }: { canKeep: boolean }): ReactElement {
  const [chosen, setPeriod] = useState<ClipPeriod>(DEFAULT_PERIOD)
  const [busy, setBusy] = useState(false)
  const period = canKeep ? chosen : 'quit'
  const card = useRef<HTMLDivElement>(null)
  // 처음 초점은 창 자체다. 켜기가 먼저 눌려 있지 않다
  useEffect(() => card.current?.focus(), [])
  const turnOn = async (): Promise<void> => {
    if (await api.clips.enable(period)) return
    const message = tr('지금 데이터에서 모은 것이 아닌 클립보드 모음이 이 컴퓨터에 남아 있습니다. 데이터 폴더를 바꿨거나 백업을 복원한 뒤일 수 있습니다. 켜면 고정한 것까지 모두 지워지며 되돌릴 수 없습니다.')
    if (await confirm({ title: tr('전에 모은 것을 지우고 켤까요?'), message, confirmLabel: tr('지우고 켜기'), danger: true })) await api.clips.enable(period, true)
  }
  const enable = (): void => {
    setBusy(true)
    void turnOn().catch(toastError).finally(() => setBusy(false))
  }
  const number = tr('담당 900101-1234567')
  const periods: { value: ClipPeriod; label: string }[] = [
    { value: 'quit', label: tr('앱을 끌 때까지') }, { value: '1', label: tr('1일') }, { value: '7', label: tr('7일') }, { value: '30', label: tr('30일') }
  ]
  return (
    <div ref={card} className={`${s.card} ${s.enable}`} role="dialog" aria-label={tr('클립보드 모음')} tabIndex={-1}>
      <header>
        <img src={iconOf('clips') ?? undefined} alt="" width={44} height={44} draggable={false} />
        <div>
          <h2>{tr('복사한 것을 모아 둘까요?')}</h2>
          <p>{tr('다른 앱에서 복사한 글, 표, 그림을 모아 두었다가 다시 찾아 씁니다. 지금은 꺼져 있습니다.')}</p>
        </div>
      </header>
      <div className={s.body}>
        <ul className={s.samples}>
          <Sample i={0} icon={Check} from={tr('회의는 3시, 3층입니다')} to={tr('그대로 남습니다')} />
          <Sample i={1} icon={EyeOff} from="Summer74#" to={tr('10분 동안 가려 두고 지웁니다')} />
          <Sample i={2} icon={Shield} from={number} to={tr('번호를 가려서 남깁니다')} result={masked(number)} />
          <Sample i={3} icon={TriangleAlert} from="spring2026" to={tr('비밀번호여도 그대로 남습니다')} warn />
        </ul>
        <div className={s.two}>
          <section>
            <h3><ShieldCheck size={16} aria-hidden />{tr('걸러냅니다')}</h3>
            <ul>
              <li>{tr('비밀번호 앱이 표시한 것은 읽지 않습니다.')}</li>
              <li>{tr('비밀번호로 보이는 것은 파일에 적지 않습니다.')}</li>
              <li>{tr('개인정보 번호는 가린 글만 남깁니다.')}</li>
            </ul>
          </section>
          <section data-warn="true">
            <h3><ShieldAlert size={16} aria-hidden />{tr('다 걸러내지는 못합니다')}</h3>
            <ul>
              <li>{tr('기호가 없는 비밀번호는 그대로 남을 때가 많습니다.')}</li>
              <li>{tr('그림 속의 비밀번호와 번호는 보지 않습니다.')}</li>
              <li>{tr('내 계정으로 도는 다른 프로그램은 막지 못합니다.')}</li>
            </ul>
          </section>
        </div>
        <ul className={s.notes}>
          <li><HardDrive size={16} aria-hidden /><span>{!canKeep
            ? tr('이 컴퓨터에서는 암호를 쓸 수 없어 파일로 남기지 않습니다. 앱을 끄면 모두 지워집니다.')
            : period === 'quit' ? tr('파일로 남기지 않습니다. 앱을 끄면 고정한 것까지 모두 지워집니다.')
              : tr('이 컴퓨터에만 암호로 바꿔 둡니다. 백업과 맞추기에 넣지 않고, 다른 컴퓨터나 다른 사용자는 읽지 못합니다.')}</span></li>
          <li><Clock size={16} aria-hidden /><span>{period === 'quit'
            ? tr('앱이 켜져 있을 때만 모읍니다. 메모리를 100MB까지 더 씁니다.')
            : tr('앱이 켜져 있을 때만 모으고 지웁니다. 앱을 켜지 않으면 기간이 지나도 남아 있습니다. 메모리를 100MB까지 더 씁니다.')}</span></li>
          <li><Building2 size={16} aria-hidden /><span>{tr('회사 컴퓨터라면 클립보드를 모아도 되는지 먼저 확인하세요.')}</span></li>
        </ul>
      </div>
      <div className={s.keep}>
        <b>{tr('두는 기간')}</b>
        {canKeep ? <Segmented value={period} options={periods} onChange={setPeriod} label={tr('두는 기간')} /> : <span>{tr('앱을 끌 때까지')}</span>}
      </div>
      <footer>
        <span>{tr('언제든 끌 수 있고, 끄면 모두 지웁니다.')}</span>
        <Button onClick={close}>{tr('그만두기@@시작 전')}</Button>
        <Button variant="primary" onClick={enable} disabled={busy}>{tr('켜기')}</Button>
      </footer>
    </div>
  )
}
