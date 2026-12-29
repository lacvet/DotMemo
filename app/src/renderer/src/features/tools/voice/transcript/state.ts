/** 띠가 보는 받아쓰기의 지금: 받아쓰기 파일과 맡긴 일. 판을 열지 않아도 읽는다 */
import { useEffect, useState } from 'react'
import type { Hearing, SpeechModel } from '../../../../../../shared/tools/speech'
import { api } from '../../../../lib/api'

export interface SpeechNow {
  model: SpeechModel | null
  hearing: Hearing
}
const NONE: Hearing = { jobs: [], unsupported: false }

export function useSpeech(): SpeechNow {
  const [model, setModel] = useState<SpeechModel | null>(null)
  const [hearing, setHearing] = useState<Hearing>(NONE)
  useEffect(() => {
    let here = true
    const file = (): void =>
      void api.voice.model().then(
        (m) => {
          if (here) setModel(m)
        },
        () => {}
      )
    const jobs = (): void =>
      void api.voice.hearing().then(
        (h) => {
          if (here) setHearing(h)
        },
        () => {}
      )
    file()
    jobs()
    // 파일은 설정에서 바꾼다. 돌아오면 다시 본다
    window.addEventListener('focus', file)
    const offs = [api.on('voice:hearing', setHearing), api.on('tool:changed', file), api.on('company:changed', file)]
    return () => {
      here = false
      window.removeEventListener('focus', file)
      for (const off of offs) off()
    }
  }, [])
  return { model, hearing }
}
/** 먼저 받아쓰는 기록의 제목. 잠긴 기록이면 적지 않는다 */
export function useAhead(entry: string | null): string | null {
  const [title, setTitle] = useState<string | null>(null)
  useEffect(() => {
    setTitle(null)
    if (entry === null) return
    let here = true
    api.entries.get(entry).then(
      (e) => {
        if (here && e && !e.isLocked) setTitle(e.title || null)
      },
      () => {}
    )
    return () => {
      here = false
    }
  }, [entry])
  return title
}
