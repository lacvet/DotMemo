/** 맡겨 둔 일의 카드: 어디까지 했는지, 왜 기다리는지, 꺼도 되는지, 안 되면 무엇을 할지 */
import {
  CircleAlert,
  CircleCheck,
  Clapperboard,
  Gauge,
  Leaf,
  ListOrdered,
  type LucideIcon,
  MemoryStick,
  Mic,
  Pause,
  Play,
  Plug,
  Video,
  Zap
} from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'
import { tr } from '../../../../../../shared/i18n'
import type { HearOrder, SpeechFail, SpeechJob, SpeechWait } from '../../../../../../shared/tools/speech'
import { voiceClock, voiceLong } from '../../../../../../shared/tools/voice'
import { percent } from './model'
import s from './transcript.module.css'

export interface JobProps {
  job: SpeechJob
  /** 먼저 받아쓰는 기록의 제목. 잠긴 기록이거나 모르면 null */
  ahead: string | null
  order(what: HearOrder): void
  quit(): void
  copy(): void
  settings(): void
}
const GEMS = 24

export function Job(p: JobProps): ReactElement {
  const { job } = p
  return job.state === 'failed' ? <Trouble {...p} fail={job.fail ?? 'engine'} /> : <Working {...p} />
}

const nameOf = (job: SpeechJob): string => {
  if (job.checking) return tr('받아쓰기 파일을 확인하는 중')
  if (job.state === 'running') return job.rush ? tr('빠르게 받아쓰는 중') : tr('받아쓰는 중')
  if (job.state === 'paused') return tr('멈춤@@받아쓰기')
  return job.wait === 'queue' ? tr('차례를 기다리는 중') : tr('기다리는 중')
}
const WAIT_ICON: Record<SpeechWait, LucideIcon> = { queue: ListOrdered, battery: Plug, memory: MemoryStick, voice: Mic, screen: Video, video: Clapperboard }
function waitText(wait: SpeechWait, ahead: string | null): string {
  if (wait === 'battery') return tr('배터리로 쓰는 중이라 기다립니다. 전원을 꽂으면 저절로 이어서 합니다.')
  if (wait === 'memory') return tr('메모리를 기다리는 중입니다. 다른 프로그램을 닫으면 시작합니다.')
  if (wait === 'voice') return tr('녹음하는 동안 기다립니다. 녹음이 끝나면 저절로 이어서 합니다.')
  if (wait === 'screen') return tr('화면을 녹화하는 동안 기다립니다. 녹화가 끝나면 저절로 이어서 합니다.')
  if (wait === 'video') return tr('동영상을 만드는 동안 기다립니다. 다 만들면 저절로 이어서 합니다.')
  return ahead === null
    ? tr('다른 녹음을 먼저 받아쓰고 있습니다. 끝나면 저절로 시작합니다.')
    : tr('‘{title}’의 녹음을 먼저 받아쓰고 있습니다. 끝나면 저절로 시작합니다.', { title: ahead })
}

function Why({ icon: Icon, tone, children }: { icon: LucideIcon; tone?: 'wait' | 'bad'; children: ReactNode }): ReactElement {
  return (
    <p className={s.why} data-why={tone}>
      <Icon size={15} />
      <span>{children}</span>
    </p>
  )
}
export function Gems({ job }: { job: SpeechJob }): ReactElement {
  const share = job.total > 0 ? (job.at / job.total) * GEMS : 0
  return (
    <div className={s.gems} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent(job)} aria-label={tr('받아쓰는 중')}>
      {Array.from({ length: GEMS }, (_, i) => (
        <i key={i} data-full={i < Math.floor(share) || undefined} data-now={i === Math.floor(share) || undefined} />
      ))}
    </div>
  )
}
function Act({
  icon: Icon,
  main,
  quiet,
  onClick,
  children
}: {
  icon?: LucideIcon
  main?: boolean
  quiet?: boolean
  onClick(): void
  children: string
}): ReactElement {
  return (
    <button type="button" className={s.btn} data-main={main || undefined} data-quiet={quiet || undefined} onClick={onClick}>
      {Icon && <Icon size={14} />}
      {children}
    </button>
  )
}

function Working(p: JobProps): ReactElement {
  const { job, order } = p
  const run = job.state === 'running'
  const say = run ? 'run' : job.state === 'waiting' ? 'wait' : 'stop'
  const name = nameOf(job)
  const quit = (
    <Act quiet onClick={p.quit}>
      {tr('그만두기')}
    </Act>
  )
  const hold = (
    <Act icon={Pause} onClick={() => order('pause')}>
      {tr('멈추기@@그만')}
    </Act>
  )
  return (
    <section className={s.job} data-say={say} aria-label={name}>
      <header>
        <b role="status">{name}</b>
        <em>{percent(job)}%</em>
      </header>
      <Gems job={job} />
      {!job.checking && (
        <p className={s.facts}>
          <span>{tr('{all} 가운데 {now}까지', { all: voiceClock(job.total * 1000), now: voiceClock(job.at * 1000) })}</span>
          {run && <span>{job.left === null ? tr('남은 시간은 조금 더 해 봐야 압니다') : tr('약 {time} 남음', { time: voiceLong(job.left * 1000) })}</span>}
        </p>
      )}
      <div className={s.whys}>
        {job.state === 'paused' ? (
          <Why icon={CircleCheck}>{tr('{time}까지 한 글은 그대로 있습니다. 이어서 하면 그다음부터 합니다.', { time: voiceClock(job.at * 1000) })}</Why>
        ) : (
          <>
            {job.state === 'waiting' && job.wait ? (
              <Why icon={WAIT_ICON[job.wait]} tone="wait">
                {waitText(job.wait, p.ahead)}
              </Why>
            ) : (
              <Why icon={Gauge}>{job.rush ? tr('다른 프로그램이 느려질 수 있습니다.') : tr('컴퓨터를 쓰는 동안에는 천천히, 자리를 비우면 빨리 합니다.')}</Why>
            )}
            <Why icon={CircleCheck}>{tr('앱이나 컴퓨터를 꺼도 됩니다. 다시 켜면 이어서 합니다.')}</Why>
          </>
        )}
      </div>
      <div className={s.acts}>
        {job.state === 'paused' ? (
          <>
            <Act icon={Play} main onClick={() => order('resume')}>
              {tr('이어서 하기')}
            </Act>
            {quit}
          </>
        ) : job.state === 'waiting' ? (
          <>
            {job.wait === 'battery' && (
              <Act icon={Zap} onClick={() => order('rush')}>
                {tr('기다리지 않고 하기')}
              </Act>
            )}
            {hold}
            {quit}
          </>
        ) : (
          <>
            {job.rush ? (
              <Act icon={Leaf} onClick={() => order('ease')}>
                {tr('천천히')}
              </Act>
            ) : (
              <Act icon={Zap} onClick={() => order('rush')}>
                {tr('지금 빨리')}
              </Act>
            )}
            {hold}
            {quit}
          </>
        )}
      </div>
    </section>
  )
}

function troubleOf(fail: SpeechFail, at: number): { title: string; what: string } {
  if (fail === 'memory')
    return { title: tr('메모리가 모자라 시작하지 못했습니다'), what: tr('2GB가 필요합니다. 다른 프로그램을 닫고 다시 하세요. 녹음은 그대로 있습니다.') }
  if (fail === 'unsupported')
    return {
      title: tr('이 컴퓨터에서는 받아쓰기를 쓸 수 없습니다'),
      what: tr('컴퓨터를 다시 켠 뒤에도 메모리 2GB를 얻지 못했습니다. 녹음과 듣기는 그대로 쓸 수 있습니다.')
    }
  if (fail === 'engine')
    return {
      title: tr('받아쓰기를 시작하지 못했습니다'),
      what: tr('회사 보안 프로그램이 막았을 수 있습니다. 내용을 복사해 담당자에게 물어보세요. 녹음과 듣기는 그대로 쓸 수 있습니다.')
    }
  if (fail === 'model')
    return { title: tr('받아쓰기 파일이 바뀌었거나 없습니다'), what: tr('설정에서 파일을 다시 고르면 이어서 합니다. 여기까지 받아쓴 글은 그대로 있습니다.') }
  return {
    title: tr('여러 곳을 잇달아 받아쓰지 못해 멈췄습니다'),
    what: tr('{time}까지 한 글은 그대로 있습니다. 이어서 하면 그다음부터 합니다.', { time: voiceClock(at * 1000) })
  }
}
function Trouble(p: JobProps & { fail: SpeechFail }): ReactElement {
  const { job, fail, order } = p
  const { title, what } = troubleOf(fail, job.at)
  return (
    <section className={s.job} data-say="bad" role="alert">
      <header>
        <b>{title}</b>
      </header>
      {job.at > 0 && fail !== 'unsupported' && <Gems job={job} />}
      <div className={s.whys}>
        <Why icon={CircleAlert} tone="bad">
          {what}
        </Why>
      </div>
      <div className={s.acts}>
        {(fail === 'memory' || fail === 'engine') && (
          <Act main onClick={() => order('resume')}>
            {tr('다시 시도')}
          </Act>
        )}
        {fail === 'engine' && <Act onClick={p.copy}>{tr('내용 복사')}</Act>}
        {fail === 'unsupported' && <Act onClick={() => order('cancel')}>{tr('닫기')}</Act>}
        {fail === 'model' && (
          <Act main onClick={p.settings}>
            {tr('설정 열기')}
          </Act>
        )}
        {fail === 'gave-up' && (
          <>
            <Act main onClick={() => order('resume')}>
              {tr('이어서 하기')}
            </Act>
            <Act quiet onClick={p.quit}>
              {tr('그만두기')}
            </Act>
          </>
        )}
      </div>
    </section>
  )
}
