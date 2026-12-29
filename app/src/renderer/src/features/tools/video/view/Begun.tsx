/** '바로 하기'로 열었을 때 다음에 할 일을 미리 보기 위에 적어 둔다. 한 번 고치면 접힌다. 알림으로 띄우면 막 끌어야 할 시간 줄을 덮는다 */
import type { ReactElement } from 'react'
import type { FilmJob } from '../../../../../../shared/tools/video'
import { Button } from '../../../../ui'
import { BarNote, FloatBar } from '../../../../ui/tool'
import { useNarrow } from '../../common/narrow'
import { keyOf } from '../commands'
import { useVideo, type VideoState } from '../state/store'
import { tr } from '../../../../../../shared/i18n'

/** 자막은 쓸 칸이 바로 켜지므로 적을 말이 없다 */
const SAY: Partial<Record<FilmJob, () => readonly [text: string, sub: string]>> = {
  trim: () => [tr('시간 줄에서 영상의 양 끝을 끌어 앞뒤를 자르세요'), tr('보고 있는 장면의 앞을 자르려면 {head}, 뒤를 자르려면 {tail}를 누릅니다.', { head: keyOf('head'), tail: keyOf('tail') })],
  hide: () => [tr('상자를 이름이 있는 자리로 끌어다 놓으세요'), tr('처음부터 끝까지 가립니다. 필요한 때만 가리려면 시간 줄에서 양 끝을 끌어 줄입니다.')]
}
function sayOf({ job, draft, history, sources }: VideoState): FilmJob | null {
  // 끄는 동안에는 상자가 갈 자리를 비켜 준다. 원본을 찾지 못했다는 띠가 뜨면 그것이 먼저다
  if (!job || draft || history?.past.length !== job.past || [...sources.values()].some((f) => f.state !== 'ok')) return null
  return job.what
}
export function Begun(): ReactElement | null {
  const what = useVideo(sayOf)
  const narrow = useNarrow()
  const say = what && SAY[what]?.()
  if (!say) return null
  return (
    <FloatBar label={tr('바로 하기')} place="top">
      <div role="status"><BarNote sub={!narrow && say[1]}>{say[0]}</BarNote></div>
      <Button size="sm" onClick={() => useVideo.setState({ job: null })}>{tr('알겠습니다')}</Button>
    </FloatBar>
  )
}
