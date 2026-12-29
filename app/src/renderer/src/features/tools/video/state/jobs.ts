/** '도구' 화면의 '바로 하기'에서 연 영상에 그 일을 바로 시작한다. 넣은 것은 되돌리기로 뺄 수 있다 */
import type { FilmJob } from '../../../../../../shared/tools/video'
import { mainClips } from '../project/model'
import { insert } from './acts'
import { select } from './edit'
import { useMode } from './mode'
import { shown, useVideo } from './store'

const JOBS: Readonly<Record<FilmJob, () => void>> = {
  caption: () => {
    // 전문가 모드에서는 넣은 자막이 차례로 보이는 판도 함께 연다
    useMode.setState({ panel: 'captions' })
    insert('caption')
  },
  // 고른 조각만 양 끝을 끌 수 있다
  trim: () => select(mainClips(shown()!)[0]?.id ?? null),
  // 4초만 가리면 나머지에 이름이 그대로 남는다
  hide: () => insert('hide', null, true)
}
export function beginJob(id: string | null): void {
  if (id === null || !Object.hasOwn(JOBS, id) || !shown()) return
  const what = id as FilmJob
  JOBS[what]()
  // 좁은 창에서는 속성 판이 미리 보기를 덮는다. 글을 쓸 때만 편다
  useVideo.setState({ job: { what, past: useVideo.getState().history!.past.length }, ...(what !== 'caption' && { panel: false }) })
}
