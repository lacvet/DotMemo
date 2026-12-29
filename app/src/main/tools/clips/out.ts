/** 고른 것에서 클립보드에 적을 것을 만든다 */
import { cells } from '../../../shared/clips/find'
import { tr } from '../../../shared/i18n'
import { csvToTable } from '../../../shared/markdown-table'
import { type Clip, type ClipOut, type ClipSep, CLIP_SEPS, type CopyAs } from '../../../shared/tools/clips'
import type { ClipStore } from './store'

export interface Made {
  out: ClipOut
  /** 합친 수 */
  count: number
  /** 넣는 것이 그림이면 그 크기 */
  size?: { width: number; height: number }
}

const gone = (): Error => new Error(tr('복사할 수 없는 것입니다.'))

/** all: 고를 수 있는 것. 모은 것에 스니펫을 더해 넘길 수 있다 */
export async function compose(store: ClipStore, ids: readonly string[], as: CopyAs, sep: ClipSep, all: readonly Clip[] = store.list()): Promise<Made> {
  const clips = ids.map((id) => all.find((c) => c.id === id)).filter((c): c is Clip => !!c)
  if (!clips.length || clips.length !== ids.length) throw gone()
  if (clips.length === 1) {
    const clip = clips[0]!
    if (clip.kind === 'image') {
      const picture = as === 'rich' ? await store.picture(clip.id) : undefined
      if (!picture) throw gone()
      return { out: { png: picture.png }, count: 1, size: { width: picture.width, height: picture.height } }
    }
    if (as === 'markdown') {
      if (clip.kind !== 'table') throw gone()
      return { out: { text: csvToTable(cells(clip.text)) }, count: 1 }
    }
    return { out: { text: clip.text, ...(as === 'rich' && clip.html ? { html: clip.html } : {}) }, count: 1 }
  }
  // 합칠 때는 글만. 그림은 합친 글에 들어가지 않는다
  const words = clips.filter((c) => c.kind !== 'image').map((c) => c.text)
  if (!words.length || as === 'markdown') throw gone()
  return { out: { text: words.join(CLIP_SEPS[sep]) }, count: words.length }
}
