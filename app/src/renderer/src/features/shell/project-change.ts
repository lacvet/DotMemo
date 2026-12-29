/**
 * 프로젝트를 만들고, 이름을 바꾸고, 옮기는 일. 본문의 #이름이 다시 적힐 수 있어 편집 중인 글을 먼저 저장하고,
 * 다시 적었으면 알리고 되돌릴 수 있게 한다.
 */
import { sentences, tr } from '../../../../shared/i18n'
import type { MarkChange, MarkUndo } from '../../../../shared/types'
import { api } from '../../lib/api'
import { toast, toastError, waiting } from '../../lib/toast'
import { flushEditors } from '../editor'

/** 스마트 폴더는 구버전과 같이 프로젝트를 이름으로 저장하므로 이름이 바뀌면 함께 고친다 */
export async function renameFolders(from: string, to: string): Promise<void> {
  if (from === to) return
  for (const f of await api.smartFolders.list()) if (f.filterProject === from) await api.smartFolders.save({ ...f, filterProject: to })
}
/** 저장하고 기다림 표시를 두고 한다. 본문이 많으면 다시 적는 데 1초 가까이 걸린다 */
async function saved<R>(op: () => Promise<R>): Promise<R> {
  await flushEditors()
  await api.window.saveAll()
  const done = waiting(tr('# 표시를 확인하고 있습니다.'))
  try {
    return await op()
  } finally {
    done()
  }
}
async function back(undo: MarkUndo): Promise<void> {
  const r = await saved(() => api.projects.undoMarks(undo))
  if (!r) return toast(tr('그 뒤에 이름이나 자리를 다시 바꿔서 되돌리지 않았습니다.'))
  for (const p of undo.projects) await renameFolders(p.to.name, p.from.name)
  if (r.left) toast(tr('이름을 되돌렸습니다. 기록 {left}개는 옛 이름으로 적을 수 없어 # 표시를 그대로 두었습니다.', { left: r.left }))
}
function told(marks: MarkChange | null | undefined): void {
  if (!marks) return
  const { undo } = marks
  const text = sentences(
    marks.changed && tr('기록 {n}개의 # 표시를 새 이름으로 바꿨습니다.', { n: marks.changed }),
    marks.missed && tr('기록 {n}개의 # 표시는 새 이름으로 적을 수 없어 그대로 두었습니다.', { n: marks.missed }))
  if (text) toast(text, undo ? { label: tr('실행 취소'), run: () => void back(undo).catch(toastError) } : undefined)
}
export async function changeProject<R>(op: () => Promise<R>, marks: (r: R) => MarkChange | null | undefined): Promise<R> {
  const r = await saved(op)
  told(marks(r))
  return r
}
