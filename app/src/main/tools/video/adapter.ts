/** 운영체제에 닿는 것. 시험에서는 가짜로 바꾼다 */
import { type BrowserWindow, dialog, type OpenDialogOptions, shell } from 'electron'
import { IMAGE_FILES, SOUND_FILES, VIDEO_FILES } from '../../../shared/tools/video'
import { previewDir } from '../../platform/os'
import { tr, trLater } from '../../../shared/i18n'

export interface VideoAdapter {
  /** 가져올 파일을 고르게 한다. 고르지 않으면 비어 있다 */
  pick(owner: BrowserWindow, what: 'media' | 'captions' | 'one'): Promise<string[]>
  toss(path: string): Promise<void>
  /** 미리 보기 파일을 두는 폴더 */
  lights(): string
}
const FILTERS = {
  media: [
    { name: trLater('영상, 소리, 그림'), extensions: [...VIDEO_FILES, ...SOUND_FILES, ...IMAGE_FILES] }, { name: trLater('영상'), extensions: [...VIDEO_FILES] },
    { name: trLater('소리'), extensions: [...SOUND_FILES] }, { name: trLater('그림'), extensions: [...IMAGE_FILES] }
  ],
  one: [{ name: trLater('영상, 소리, 그림'), extensions: [...VIDEO_FILES, ...SOUND_FILES, ...IMAGE_FILES] }],
  captions: [{ name: trLater('자막'), extensions: ['srt', 'vtt', 'txt'] }]
}
const TITLES = { media: trLater('가져오기'), one: trLater('원본 다시 잇기'), captions: trLater('자막 가져오기') }
export const real: VideoAdapter = {
  async pick(owner, what) {
    // 윈도우의 최근 항목에 이름을 남기지 않는다. 앱이 잠긴 동안에도 거기서는 보인다
    const o: OpenDialogOptions = {
      title: tr(TITLES[what]), properties: ['openFile', 'dontAddToRecent', ...(what === 'media' ? ['multiSelections' as const] : [])], filters: FILTERS[what].map((x) => ({ name: tr(x.name), extensions: [...x.extensions] }))
    }
    return (await dialog.showOpenDialog(owner, o)).filePaths
  },
  toss: (path) => shell.trashItem(path),
  lights: previewDir
}
