/** 띠에 붙는 받아쓰기: 단추가 말할 것, 판을 여닫기, 처음의 안내 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Voice } from '../../../../../../shared/tools/voice'
import { api } from '../../../../lib/api'
import { toastError } from '../../../../lib/toast'
import type { VoiceGoto } from '../../../../../../shared/tools/voice'
import { type Say, sayOf } from './model'
import { useAhead, useSpeech } from './state'
import type { Spot } from './Transcript'

/** 안내를 읽은 컴퓨터인지. 컴퓨터마다 한 번이다 */
const TOLD = 'sntn.voice.text-told'

export function useTranscribe(entryId: string, voice: Voice | null, voices: readonly Voice[], choose: (id: string) => void) {
  const { model, hearing } = useSpeech()
  const job = hearing.jobs.find((j) => j.voice === voice?.id) ?? null
  const say: Say | null =
    voice &&
    sayOf({ job, text: voice.transcript !== null, sound: voice.url !== null, ready: !!model?.ready, off: !!model?.off, unsupported: hearing.unsupported })
  const [open, setOpen] = useState(false)
  const [asking, setAsking] = useState(false)
  const [woke, setWoke] = useState(0)
  const [focus, setFocus] = useState(0)
  const [spots, setSpots] = useState<Spot[] | null>(null)
  const [goto, setGoto] = useState<number | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  const ahead = useAhead(job?.wait === 'queue' ? (hearing.jobs[0]?.entry ?? null) : null)
  const shown = open && !!voice && (voice.transcript !== null || job !== null)

  // 전체 찾기나 알림에서 왔다. 그 녹음을 고르고 판을 연다
  const [wanted, setWanted] = useState<VoiceGoto | null>(null)
  useEffect(() => {
    const take = (): void => {
      const x = JSON.parse(sessionStorage.getItem('sntn:voice-goto') ?? 'null') as VoiceGoto | null
      if (x?.entry !== entryId) return
      sessionStorage.removeItem('sntn:voice-goto')
      setWanted(x)
    }
    take()
    window.addEventListener('sntn:voice-goto', take)
    return () => window.removeEventListener('sntn:voice-goto', take)
  }, [entryId])
  useEffect(() => {
    const v = wanted && voices.find((x) => x.id === wanted.voice || (!!wanted.attachment && x.transcript === wanted.attachment))
    if (!v) return
    choose(v.id)
    setOpen(true)
    if (wanted.at === null) setFocus((n) => n + 1)
    else setGoto(wanted.at)
    setWanted(null)
  }, [wanted, voices, choose])

  const start = (): void => {
    if (!voice) return
    api.voice.hear(voice.id, 'start').then(() => setOpen(true), toastError)
  }
  const press = (): void => {
    if (say === 'before') {
      if (localStorage.getItem(TOLD)) start()
      else setAsking(true)
    } else if (say === 'done' && !shown) {
      setOpen(true)
      setFocus((n) => n + 1)
    } else setOpen(!shown)
  }
  const agree = (): void => {
    localStorage.setItem(TOLD, '1')
    setAsking(false)
    start()
  }
  const close = useCallback((): void => {
    setOpen(false)
    requestAnimationFrame(() => button.current?.focus())
  }, [])
  return {
    model,
    unsupported: hearing.unsupported,
    job,
    say,
    shown,
    ahead,
    press,
    close,
    button,
    asking,
    agree,
    refuse: () => setAsking(false),
    woke,
    wake: useCallback(() => setWoke((n) => n + 1), []),
    focus,
    goto,
    spots,
    setSpots
  }
}
export type Transcribing = ReturnType<typeof useTranscribe>
