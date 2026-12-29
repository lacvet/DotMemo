/** 자막 파일을 들이고 내보낸다 */
import { CAPTION_FILES, type CaptionFile, readCues, textOf, writeCues } from '../../../../../../shared/tools/captions'
import { api } from '../../../../lib/api'
import { toast, toastError } from '../../../../lib/toast'
import { captionsOf, setCaptions } from '../project/edits'
import { longOf } from '../project/model'
import { isStyled } from '../project/styles'
import { edit, undo } from './edit'
import { fileName, tellSaved } from './make'
import { pause } from './screen'
import { shown, useVideo } from './store'
import { sentences, tr } from '../../../../../../shared/i18n'

const MOST = 5 * 1024 * 1024
export const isCaption = (name: string): boolean => CAPTION_FILES.some((x) => name.toLowerCase().endsWith(`.${x}`))

/** 읽어서 있던 자막과 바꾼다. 되돌리기 한 번으로 돌아온다 */
function put(name: string, text: string): void {
  const p = shown()
  if (!p || !longOf(p)) throw new Error(tr('먼저 영상을 넣고 자막을 가져오세요.'))
  const cues = readCues(text)
  if (!cues.length) throw new Error(tr('‘{name}’에서 자막을 찾지 못했습니다. SRT나 VTT 파일인지 보세요.', { name }))
  const late = cues.filter((c) => c.from >= longOf(p)).length
  if (late === cues.length) throw new Error(tr('‘{name}’의 자막은 모두 영상이 끝난 뒤의 것이라 넣지 않았습니다.', { name }))
  const had = captionsOf(p).length
  pause()
  edit(tr('자막 가져오기'), (q) => setCaptions(q, cues))
  const { history } = useVideo.getState()
  const also = [had && tr('있던 자막 {had}개와 바꾸었습니다.', { had }), late && tr('영상이 끝난 뒤의 {late}개는 뺐습니다.', { late })]
  toast(sentences(tr('자막 {n}개를 가져왔습니다.', { n: captionsOf(shown()!).length }), ...also), {
    label: tr('되돌리기'), run: () => { if (useVideo.getState().history === history) undo() }
  })
}
export async function openCaptions(): Promise<void> {
  try {
    const got = await api.video.pickCaptions()
    if (got) put(got.name, got.text)
  } catch (e) {
    toastError(e)
  }
}
/** 끌어다 놓은 자막 파일 */
export async function readCaptions(files: readonly File[]): Promise<void> {
  const [f, more] = files
  if (!f) return
  if (more) throw new Error(tr('자막 파일은 하나만 놓으세요. 가져오면 있던 자막과 바뀝니다.'))
  if (f.size > MOST) throw new Error(tr('자막 파일이 너무 큽니다.'))
  put(f.name, textOf(new Uint8Array(await f.arrayBuffer())))
}
/** 자막만 파일로 적는다 */
export async function saveCaptions(as: CaptionFile): Promise<void> {
  const p = shown()
  if (!p) return
  try {
    const made = await api.video.saveSmall(fileName(p.name, as), new TextEncoder().encode(writeCues(captionsOf(p), as)))
    tellSaved(made, isStyled(p, 'caption') ? tr('자막 파일에는 글과 시각만 담기고 모양은 빠집니다.') : '')
  } catch (e) {
    toastError(e)
  }
}
