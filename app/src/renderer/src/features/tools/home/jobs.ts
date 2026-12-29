/** '도구' 화면의 카드에서 도구를 고르지 않고 바로 하는 일 */
import { Captions, Eraser, EyeOff, type LucideIcon, Scan, ScanText, Scissors, UnfoldVertical } from 'lucide-react'
import type { FilmJob } from '../../../../../shared/tools/video'
import type { WorkItem } from '../../../../../shared/tools/works'
import { api } from '../../../lib/api'
import { EXPERT, openFilmAs, SIMPLE } from '../common/modes'
import { callTool } from '../start'
import { type Msg, trLater } from '../../../../../shared/i18n'

/** 따로 켠다. more: 켠 뒤에 바로 할 일 */
export const begin = (command: string, ...more: string[]): Promise<unknown> => callTool(command, undefined, 'alone', ...more)

export interface Mode {
  label: Msg
  icon: LucideIcon
  note: Msg
  title: Msg
  /** 켜는 도구. 회사가 껐으면 보이지 않는다 */
  tool: string
  run(): Promise<unknown>
}
const film = (expert: boolean) => async (): Promise<unknown> => {
  openFilmAs(expert)
  return begin('video')
}
export const MODES: Readonly<Record<string, readonly Mode[]>> = {
  paint: [
    { ...SIMPLE, tool: 'capture', note: trLater('찍은 자리에서 화살표, 글, 가리기'), title: trLater('화면을 찍고 그 자리에서 바로 표시합니다'), run: () => begin('capture', 'mark') },
    { ...EXPERT, tool: 'paint', note: trLater('레이어, 배경 지우기, 색 맞추기'), title: trLater('그림 편집 창을 엽니다'), run: () => begin('paint') }
  ],
  video: [
    { ...SIMPLE, tool: 'video', note: trLater('자르고, 가리고, 자막 넣기'), title: trLater('동영상 편집을 간단 모드로 엽니다'), run: film(false) },
    { ...EXPERT, tool: 'video', note: trLater('여러 줄, 장면 전환, 효과, 소리'), title: trLater('동영상 편집을 전문가 모드로 엽니다'), run: film(true) }
  ]
}

export interface Job {
  label: Msg
  icon: LucideIcon
  tool: string
  /** 있는 녹화에 하는 일이면 어느 것인지 묻는 말과, 편집 창이 열고 바로 할 일 */
  clip?: { ask: Msg; job: FilmJob }
  run?(): Promise<unknown>
}
export const JOBS: Readonly<Record<string, readonly Job[]>> = {
  picture: [
    { label: trLater('이름 가리고 캡처'), icon: EyeOff, tool: 'capture', run: () => begin('capture', 'cover') },
    { label: trLater('화면 글자 복사'), icon: ScanText, tool: 'capture', run: () => begin('capture_text') },
    { label: trLater('긴 화면을 한 장으로'), icon: UnfoldVertical, tool: 'capture', run: () => begin('capture_scroll') },
    { label: trLater('배경 지우기'), icon: Eraser, tool: 'paint', run: () => begin('paint', 'cut') },
    { label: trLater('비뚤어진 사진 바로잡기'), icon: Scan, tool: 'paint', run: () => begin('paint', 'quad') }
  ],
  movie: [
    { label: trLater('녹화에 자막 넣기'), icon: Captions, tool: 'video', clip: { ask: trLater('어느 녹화에 넣을까요?'), job: 'caption' } },
    { label: trLater('앞뒤 잘라 내기'), icon: Scissors, tool: 'video', clip: { ask: trLater('어느 녹화를 자를까요?'), job: 'trim' } },
    { label: trLater('화면 속 이름 가리기'), icon: EyeOff, tool: 'video', clip: { ask: trLater('어느 녹화에서 가릴까요?'), job: 'hide' } }
  ]
}
/** 녹화를 동영상 편집으로 열고 바로 그 일을 시작한다. 아직 파일로 저장하지 않은 것은 녹화한 파일의 이름으로 부른다 */
export const editClip = (w: WorkItem, job: FilmJob): Promise<unknown> =>
  (w.path ? api.works.open(w.id, job) : api.record.edit(w.id.slice(w.id.indexOf(':') + 1), job))
