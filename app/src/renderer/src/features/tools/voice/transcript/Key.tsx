/** 띠의 단추 하나. 받아쓰기 전 → 하는 중 → 말 찾기로 바뀐다. 퍼센트는 99에서 멎는다 */
import { CircleAlert, TextSearch } from 'lucide-react'
import type { CSSProperties, ReactElement, Ref } from 'react'
import { tr } from '../../../../../../shared/i18n'
import type { SpeechJob } from '../../../../../../shared/tools/speech'
import { voiceLong } from '../../../../../../shared/tools/voice'
import deck from '../deck.module.css'
import s from './key.module.css'
import { percent, type Say } from './model'

export interface KeyProps {
  ref?: Ref<HTMLButtonElement>
  say: Say
  job: SpeechJob | null
  open: boolean
  press(): void
}

export function Key({ ref, say, job, open, press }: KeyProps): ReactElement {
  const share = job && job.total > 0 ? job.at / job.total : 0
  const cup = <i className={s.cup} style={{ '--p': share } as CSSProperties} />
  const n = job ? percent(job) : 0
  const left = job?.left != null ? tr('약 {time} 남음', { time: voiceLong(job.left * 1000) }) : null
  const made = {
    before: {
      inner: (
        <>
          <TextSearch size={16} />
          <span>{tr('받아쓰기@@단추')}</span>
        </>
      ),
      label: tr('받아쓰기@@단추')
    },
    done: {
      inner: (
        <>
          <TextSearch size={16} />
          <span>{tr('말 찾기')}</span>
        </>
      ),
      label: tr('녹음에서 말 찾기')
    },
    run: {
      inner: (
        <>
          {cup}
          <b>{n}%</b>
          {left && <small>{left}</small>}
        </>
      ),
      label: [tr('받아쓰는 중'), `${n}%`, left].filter(Boolean).join(' ')
    },
    wait: {
      inner: (
        <>
          {cup}
          <b>{n}%</b>
          <small>{tr('기다리는 중')}</small>
        </>
      ),
      label: `${tr('기다리는 중')} ${n}%`
    },
    stop: {
      inner: (
        <>
          {cup}
          <b>{n}%</b>
          <small>{tr('멈춤@@받아쓰기')}</small>
        </>
      ),
      label: `${tr('멈춤@@받아쓰기')} ${n}%`
    },
    bad: {
      inner: (
        <>
          <CircleAlert size={15} />
          <span>{tr('받아쓰지 못함')}</span>
        </>
      ),
      label: tr('받아쓰지 못함')
    }
  }[say]
  return (
    <button
      ref={ref}
      type="button"
      className={`${deck.btn} ${s.key}`}
      data-say={say}
      data-lead={say === 'done' || undefined}
      aria-label={made.label}
      title={made.label}
      aria-expanded={say === 'before' ? undefined : open}
      onClick={press}
    >
      {made.inner}
    </button>
  )
}
