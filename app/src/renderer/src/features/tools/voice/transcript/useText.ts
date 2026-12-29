/** 녹음 하나의 받아쓴 글. 받아쓰는 중이면 조각이 끝날 때마다 다시 읽는다 */
import { useEffect, useMemo, useState } from 'react'
import type { SpeechJob } from '../../../../../../shared/tools/speech'
import type { Voice } from '../../../../../../shared/tools/voice'
import { api } from '../../../../lib/api'
import { toastError } from '../../../../lib/toast'
import { type Row, rowsOf } from './model'

const NONE: readonly Row[] = []

/** 아직 읽지 않았으면 null */
export function useRows(voice: Voice, job: SpeechJob | null): readonly Row[] | null {
  const [got, setGot] = useState<{ voice: string; rows: readonly Row[] } | null>(null)
  const { id, transcript } = voice
  const at = job?.at
  const state = job?.state
  // biome-ignore lint/correctness/useExhaustiveDependencies: 글이 늘거나 파일이 바뀔 때 다시 읽는다
  useEffect(() => {
    let here = true
    api.voice.heard(id).then((t) => {
      if (here) setGot({ voice: id, rows: t ? rowsOf(t) : NONE })
    }, toastError)
    return () => {
      here = false
    }
  }, [id, transcript, at, state])
  return useMemo(() => (got?.voice === id ? got.rows : null), [got, id])
}
