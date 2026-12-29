/** 휴지통의 첨부 파일. 지운 파일은 30일 동안 남아 있어 원래 기록에 다시 붙일 수 있다 */
import { useQuery } from '@tanstack/react-query'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Paperclip, RotateCcw } from 'lucide-react'
import { useRef, type ReactElement } from 'react'
import { showTitle } from '../../../../shared/day-title'
import { api, type TrashedFile } from '../../lib/api'
import { fileSize, friendlyTime } from '../../lib/format'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { Button, confirm } from '../../ui'
import { itemMenu, openItems, trashItems } from './item-menu'
import p from './parts.module.css'
import s from './rows.module.css'
import { tr } from '../../../../shared/i18n'

export const useTrashFiles = (): TrashedFile[] | undefined => useQuery({ queryKey: ['attachments', 'trash'], queryFn: () => api.attachments.trash() }).data

async function restore(f: TrashedFile): Promise<void> {
  const a = await api.attachments.restoreTrash(f.stored)
  toast(tr('‘{fileName}’ 파일을 ‘{entryTitle}’ 기록에 복원했습니다.', { fileName: a.fileName, entryTitle: showTitle(f.entryTitle) }), { label: tr('기록 열기'), run: () => useUi.getState().openEntry(f.entryId) })
}
export async function purgeFiles(files: TrashedFile[]): Promise<void> {
  const one = files.length === 1
  if (!(await confirm({ title: one ? tr('‘{fileName}’ 파일을 영구 삭제할까요?', { fileName: files[0]!.fileName }) : tr('첨부 파일 {n}개를 모두 영구 삭제할까요?', { n: files.length }), message: tr('되돌릴 수 없습니다.'), confirmLabel: one ? tr('영구 삭제') : tr('파일 비우기'), danger: true }))) return
  const n = await api.attachments.removeTrash(files.map((f) => f.stored))
  toast(tr('첨부 파일 {n}개를 영구 삭제했습니다.', { n }))
}

export function TrashFiles({ files }: { files: TrashedFile[] }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const v = useVirtualizer({ count: files.length, getScrollElement: () => box.current, estimateSize: () => 38, overscan: 10, paddingEnd: 48 })
  return (
    <div className={p.scroll} ref={box}>
      <div style={{ height: v.getTotalSize(), position: 'relative' }}>
        {v.getVirtualItems().map((r) => {
          const f = files[r.index]!
          return (
            <div key={f.stored} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: r.size, transform: `translateY(${r.start}px)`, padding: '0 8px' }}>
              <div className={s.row} data-trash-file={f.fileName} {...itemMenu(() => [...trashItems(null, () => void restore(f).catch(toastError), () => void purgeFiles([f]).catch(toastError)), { separator: true }, ...openItems(f.entryId)])}>
                <Paperclip size={15} />
                <span className={s.link} title={f.fileName}><span className="truncate">{f.fileName}</span></span>
                <span className={s.end} style={{ maxWidth: '70%' }}>
                  <span className={s.acts}>
                    <Button size="sm" icon={RotateCcw} onClick={() => void restore(f).catch(toastError)}>{tr('복원')}</Button>
                    <Button size="sm" variant="ghost" onClick={() => void purgeFiles([f]).catch(toastError)}>{tr('영구 삭제')}</Button>
                  </span>
                  <button type="button" className={`${s.source} truncate`} title={tr('기록 열기')} onClick={() => useUi.getState().openEntry(f.entryId)}>{showTitle(f.entryTitle)}</button>
                  <span style={{ minWidth: 56, textAlign: 'right', whiteSpace: 'nowrap' }}>{fileSize(f.fileSize)}</span>
                  <span className="truncate">{tr('{friendlyTime} 삭제', { friendlyTime: friendlyTime(f.deletedAt) })}</span>
                  <span className={f.daysLeft <= 3 ? s.late : undefined} style={{ minWidth: 64, textAlign: 'right', whiteSpace: 'nowrap' }}>{f.daysLeft ? tr('{daysLeft}일 남음', { daysLeft: f.daysLeft }) : tr('곧 삭제')}</span>
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
