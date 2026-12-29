/** 처음 한 번의 안내. 녹음은 법과 회사 규칙이 걸린 일이라 컴퓨터마다 한 번은 읽게 한다 */
import { original, sentences, tr, trLater } from '../../../../../shared/i18n'
import { ChevronDown, FileAudio, Mic, ShieldCheck, Users } from 'lucide-react'
import { type ReactElement, useEffect, useRef } from 'react'
import { api } from '../../../lib/api'
import { useQuery } from '@tanstack/react-query'
import { toastError } from '../../../lib/toast'
import { Button, Dialog } from '../../../ui'
import { iconOf } from '../home/icons'
import s from './ask.module.css'
import { beat, useVoice } from './live'
import { MicMenu } from './LiveStrip'
import { tallOf } from './wave'

const RULES = [
  [Users, trLater('내가 함께하는 대화만 녹음하세요'), trLater('내가 끼지 않은 비공개 대화를 녹음하면 통신비밀보호법 위반이 될 수 있습니다. 함께 있는 사람에게도 녹음한다고 알려 주세요.')],
  [ShieldCheck, trLater('회사의 녹음 규칙은 따로 확인하세요'), trLater('법과 별개로 녹음을 막거나 허락을 받게 하는 곳이 있습니다.')]
] as const

export default function Ask(): ReactElement | null {
  const live = useVoice((x) => x.live)
  const { data: sync } = useQuery({ queryKey: ['sync'], queryFn: () => api.sync.state() })
  const started = useRef(false)
  if (live?.phase !== 'ask') return null
  const mic = live.mics.find((m) => m.id === live.mic)?.name ?? tr('마이크 고르기')
  const quit = (): void => { if (!started.current) void api.voice.cancel().catch(toastError) }
  const begin = (): void => {
    started.current = true
    void api.voice.agree().catch(toastError)
  }
  return (
    <Dialog title={tr('녹음하기 전에')} width={480} bare onClose={quit} className={s.ask}>
      <header><img src={iconOf('voice') ?? undefined} alt="" width={48} height={48} draggable={false} /><div><h2>{tr('녹음하기 전에')}</h2><p>{tr('이 컴퓨터에서 처음 한 번만 알립니다.')}</p></div></header>
      <ul>
        {RULES.map(([Icon, name, note]) => <li key={original(name)}><Icon size={18} /><b>{tr(name)}</b><p>{tr(note)}</p></li>)}
        <li>
          <FileAudio size={18} /><b>{tr('소리는 이 기록에 첨부 파일로 남습니다')}</b>
          <p>{sentences(tr('인터넷으로 보내지 않습니다.'), sync?.folder ? tr('맞추기를 켜 두어 맞추기 폴더에도 들어갑니다. 그 폴더를 함께 보는 사람도 들을 수 있습니다.') : tr('백업에도 다른 첨부처럼 들어갑니다.'))}</p>
        </li>
      </ul>
      <div className={s.mic}>
        <Mic size={16} />
        <MicMenu live={live}><button type="button" aria-label={tr('마이크: {name}', { name: mic })}><span className="truncate">{mic}</span><ChevronDown size={14} /></button></MicMenu>
        <Level />
      </div>
      <p className={s.near}>{tr('마이크에 들리는 소리만 담습니다. 헤드셋으로 하는 온라인 회의는 상대의 말이 담기지 않으니 ‘화면 녹화’에서 컴퓨터 소리를 켜세요.')}</p>
      {live.why && <p className={s.why} role="alert">{live.why}</p>}
      <footer><Button onClick={quit}>{tr('그만두기@@시작 전')}</Button><Button variant="primary" autoFocus onClick={begin}>{tr('녹음 시작')}</Button></footer>
    </Dialog>
  )
}
/** 지금 들어오는 소리. 마이크를 제대로 골랐는지 시작하기 전에 안다 */
function Level(): ReactElement {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const t = setInterval(() => ref.current?.style.setProperty('--at', String(Math.max(0, ...beat.recent.slice(-3).map(tallOf)))), 100)
    return () => clearInterval(t)
  }, [])
  return <span ref={ref} className={s.level} role="img" aria-label={tr('지금 들어오는 소리')} title={tr('지금 들어오는 소리')} />
}
