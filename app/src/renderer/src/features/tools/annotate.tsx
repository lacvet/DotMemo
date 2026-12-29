/** 기록 안의 그림을 주석으로 연다. 창은 앱에 하나이고, 코드는 처음 열 때 읽는다 */
import { lazy, type ReactElement, Suspense } from 'react'
import { create } from 'zustand'
import type { Marks } from '../../../../shared/tools/paint'
import type { Doc } from './common/annotate/model'

/** ref: 본문의 그림을 바꿔 넣을 새 첨부 · replaced: 같은 자리의 파일을 바꾸었다 */
export type Annotated = { ref: string } | 'replaced' | null
export interface AnnotateRequest {
  /** 본문에 적힌 참조 */
  dest: string
  entryId: string
  /** 달던 주석. 도중에 앱이 잠겨 창이 사라져도 잠금을 풀면 이어서 단다 */
  doc?: Doc
  /** 그림 편집 창으로 넘긴다. 달던 것이 없으면 기록에 있는 것을 연다 */
  edit(marks?: Marks): Promise<void>
  done(r: Annotated): void
}
const useRequest = create<{ now: AnnotateRequest | null }>()(() => ({ now: null }))
const ImageDialog = lazy(() => import('./common/annotate/ImageDialog').then((m) => ({ default: m.ImageDialog })))

export const annotateImage = (dest: string, entryId: string, edit: AnnotateRequest['edit']): Promise<Annotated> =>
  new Promise((resolve) => useRequest.setState({
    now: {
      dest, entryId, edit,
      done(r) {
        useRequest.setState({ now: null })
        resolve(r)
      }
    }
  }))
/** 화면에 알리지 않고 적어만 둔다. 다시 열릴 때 읽는다 */
const keepDoc = (doc: Doc): void => {
  const { now } = useRequest.getState()
  if (now) now.doc = doc
}
export function AnnotateHost(): ReactElement | null {
  const now = useRequest((x) => x.now)
  return now && <Suspense fallback={null}><ImageDialog {...now} onDoc={keepDoc} /></Suspense>
}
/** 주석을 달고 같은 형식으로 다시 저장할 수 있는 그림인지. 움직이는 그림은 한 장만 남으므로 받지 않는다 */
export const canAnnotate = (dest: string): boolean => !/^(?:https?|data):/i.test(dest) && /\.(?:png|jpe?g|webp)(?:$|[>#\s])/i.test(dest)
