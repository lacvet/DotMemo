/** 단계의 그림을 읽는다. 큰 그림은 지금 보는 것 하나만 들고 있는다 */
import { useEffect, useState } from 'react'
import { api } from '../../../lib/api'
import { toastError } from '../../../lib/toast'
import { pictureCanvas } from '../common/picture'

export interface Picture {
  id: string
  source: HTMLCanvasElement
  bytes: Uint8Array<ArrayBuffer>
}
export async function readPicture(shot: string): Promise<Picture> {
  const bytes = await api.steps.picture(shot)
  return { id: shot, bytes, source: await pictureCanvas(bytes) }
}
/** 없으면 null. 바뀌는 동안에는 앞의 것을 보이지 않는다 */
export function usePicture(shot: string | null): Picture | null {
  const [now, setNow] = useState<Picture | null>(null)
  useEffect(() => {
    if (!shot) return
    let gone = false
    void readPicture(shot).then((p) => { if (!gone) setNow(p) }, toastError)
    return () => { gone = true }
  }, [shot])
  return now?.id === shot ? now : null
}

/** 초안의 작은 그림. 그림은 고치지 않으므로 번호가 같으면 다시 읽지 않는다 */
export function useSmall(draft: string | null, shot: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!draft || !shot) {
      setUrl(null)
      return
    }
    let gone = false
    let made: string | null = null
    void api.steps.small(draft, shot).then((bytes) => {
      if (gone || !bytes) return
      made = URL.createObjectURL(new Blob([bytes]))
      setUrl(made)
    }, toastError)
    return () => {
      gone = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [draft, shot])
  return url
}
