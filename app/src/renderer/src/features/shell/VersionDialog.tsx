/** 버전 기록의 한 판을 지금이나 바로 앞 판과 견주어 본다. 글을 견주는 diff가 커서 열 때 읽는다 */
import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState, type ReactElement } from 'react'
import type { Entry, Snapshot } from '../../../../shared/types'
import { api } from '../../lib/api'
import { friendlyTime } from '../../lib/format'
import { toast, toastError } from '../../lib/toast'
import { Button, Dialog, EmptyState, Select } from '../../ui'
import { MarkdownView } from '../editor'
import { flushAll } from './actions'
import { diffVersions } from './diff'
import s from './page.module.css'
import { tr } from '../../../../shared/i18n'

const run = (p: Promise<unknown>): void => void p.catch(toastError)

type Mode = 'current' | 'previous' | 'preview'
export function VersionDialog({ entry, version, previous, onClose }: { entry: Entry; version: Snapshot; previous?: Snapshot; onClose: () => void }): ReactElement {
  const client = useQueryClient()
  const [mode, setMode] = useState<Mode>('current')
  const result = useMemo(() => (mode === 'preview' ? null : mode === 'current' ? diffVersions(version.content, entry.content) : diffVersions(previous?.content ?? '', version.content)), [mode, version, previous, entry.content])
  const same = result && !result.added && !result.removed
  const restore = async (): Promise<void> => {
    await flushAll()
    const now = (await api.entries.get(entry.id))!.content
    await api.snapshots.restore(version.id)
    await client.invalidateQueries({ queryKey: ['entry', entry.id] })
    onClose()
    // 되돌린 뒤에 적은 글이 있으면 덮지 않는다
    const back = async (): Promise<void> => {
      await flushAll()
      const kept = await api.tasks.undoEdits([{ id: entry.id, title: entry.title, before: now, after: version.content }])
      if (kept.length) toast(tr('그 뒤에 고친 글이 있어 그대로 두었습니다. 되돌리기 전 내용은 버전 기록에 있습니다.'))
    }
    toast(tr('{friendlyTime} 버전으로 되돌렸습니다.', { friendlyTime: friendlyTime(version.createdAt) }), { label: tr('실행 취소'), run: () => run(back()) })
  }
  const options = [{ value: 'current' as const, label: tr('지금 내용과 비교') }, ...(previous ? [{ value: 'previous' as const, label: tr('바로 전 버전과 비교') }] : []), { value: 'preview' as const, label: tr('이 버전 읽기') }]
  return (
    <Dialog
      title={tr('{friendlyTime} 남긴 버전', { friendlyTime: friendlyTime(version.createdAt) })}
      width={760}
      onClose={onClose}
      footer={<><Button onClick={onClose}>{tr('닫기')}</Button><Button variant="primary" disabled={entry.isLocked || !!entry.deletedAt || version.content === entry.content} onClick={() => run(restore())}>{tr('이 버전으로 되돌리기')}</Button></>}
    >
      <div className={s.versionPage}>
        <div className={s.versionBar}>
          <Select label={tr('보기 방식')} value={mode} options={options} onChange={setMode} />
          <span>{result && (same ? tr('차이가 없습니다') : tr('추가 {added}줄 · 삭제 {removed}줄', { added: result.added, removed: result.removed }))}</span>
        </div>
        {!result ? (
          <div className={s.versionPreview}><MarkdownView markdown={version.content} entryId={entry.id} /></div>
        ) : same ? (
          <EmptyState title={tr('두 내용이 같습니다')} />
        ) : (
          <div className={s.diff}>
            {result.rows.map((r, i) => r.kind === 'gap'
              ? <div key={i} data-kind="gap">{tr('같은 내용 {count}줄', { count: r.count })}</div>
              : <div key={i} data-kind={r.kind}>{r.parts.map((p, n) => (p.hit ? <mark key={n}>{p.text}</mark> : p.text))}</div>)}
          </div>
        )}
      </div>
    </Dialog>
  )
}
