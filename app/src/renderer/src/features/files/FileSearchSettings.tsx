/** 설정 '데이터'의 첨부 파일 속 글자 찾기: 켜고 끄기, 읽는 상태, 다 읽지 못한 파일 */
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, ChevronRight, FileText, Image } from 'lucide-react'
import { Fragment, type ReactElement, useEffect, useState } from 'react'
import { fileKind, type FileSearchMode, whyLabel } from '../../../../shared/file-search'
import { type Msg, tr, trLater } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import { api, type FileSearchState, type FileWait } from '../../lib/api'
import { fileSize } from '../../lib/format'
import { toastError } from '../../lib/toast'
import { Button, confirm, Segmented } from '../../ui'
import { MiddleName } from './results'
import s from './settings.module.css'

const WAIT: Partial<Record<FileWait, Msg>> = {
  battery: trLater('배터리를 쓰는 동안 천천히 읽습니다.'), busy: trLater('도구 창을 닫으면 이어 읽습니다.'),
  away: trLater('그림은 자리를 비운 동안 읽습니다.'), memory: trLater('메모리가 넉넉해지면 그림을 읽습니다.'),
  disk: trLater('디스크에 남은 자리가 적어 멈췄습니다.')
}

export default function FileSearchSettings({ onOpen }: { onOpen: (entryId: string) => void }): ReactElement {
  const client = useQueryClient()
  const { data: state } = useQuery({ queryKey: ['search', 'fileState'], queryFn: () => api.search.fileState(), gcTime: 0 })
  useEffect(() => api.on('filesearch:changed', (next) => client.setQueryData(['search', 'fileState'], next)), [client])
  if (!state) return <div className={s.box} />
  const set = async (value: FileSearchMode): Promise<void> => {
    // 끄면 뽑은 글을 지운다. ← 한 번으로도 ‘끄기’가 되므로 뽑은 것이 있으면 묻는다. 폴더가 없어 셀 수 없을 때도 묻는다
    if (value === 'off' && state.mode !== 'off' && (state.read > 0 || state.wait === 'folder')) {
      const message = tr('뽑은 글을 모두 지웁니다. 다시 켜면 파일을 처음부터 다시 읽어야 해서 오래 걸릴 수 있습니다.')
      if (!(await confirm({ title: tr('첨부 파일 속 글자 찾기를 끌까요?'), message, confirmLabel: tr('끄고 지우기'), danger: true }))) return
    }
    await api.settings.set('v5_file_search', value)
    await client.invalidateQueries({ queryKey: ['search', 'fileState'] })
  }
  return (
    <div className={s.box}>
      <Segmented label={tr('첨부 파일 속 글자 찾기')} value={state.mode} onChange={(v) => void set(v).catch(toastError)} options={[
        { value: 'all', label: tr('문서와 그림') }, { value: 'docs', label: tr('문서만') }, { value: 'off', label: tr('끄기@@선택지') }
      ]} />
      {state.mode === 'off' ? <Off kept={state.kept} /> : <Progress state={state} />}
      {state.mode !== 'off' && state.skipped.length > 0 && <Skipped state={state} onOpen={onOpen} />}
    </div>
  )
}

const read = (again?: boolean): void => void api.search.readFiles(again).catch(toastError)

function Off({ kept }: { kept: boolean }): ReactElement {
  if (!kept) return <p className={s.muted}>{tr('꺼져 있습니다. 뽑은 글은 지웠습니다.')}</p>
  return (
    <div className={s.line}>
      <p className={s.warn} role="alert">{tr('껐지만 뽑은 글을 지우지 못했습니다. 다시 지워 주세요.')}</p>
      <Button size="sm" onClick={() => read()}>{tr('다시 지우기')}</Button>
    </div>
  )
}

/** 남은 것을 말한다. 한쪽만 남았으면 그쪽만 */
function left(docs: number, images: number): string {
  if (docs && images) return tr('문서 {docs}개와 그림 {images}개가 남았습니다.', { docs: num(docs), images: num(images) })
  return docs ? tr('문서 {n}개가 남았습니다.', { n: num(docs) }) : tr('그림 {n}개가 남았습니다.', { n: num(images) })
}

function Progress({ state }: { state: FileSearchState }): ReactElement {
  const { docs, images, wait } = state
  const total = docs.total + images.total
  const rest = docs.left + images.left
  // 데이터 폴더가 없으면 수가 모두 0으로 온다. 다 읽었다고 하지 않는다
  if (wait === 'folder') return <p className={s.muted}>{tr('데이터 폴더가 연결되면 읽습니다.')}</p>
  if (wait === 'error')
    return (
      <div className={s.line}>
        <p className={s.warn} role="alert">{tr('찾기에 쓰는 파일을 만들지 못해 멈췄습니다. ‘처음부터 다시’를 누르면 새로 만듭니다.')}</p>
        <Button size="sm" variant="primary" onClick={() => read(true)}>{tr('처음부터 다시')}</Button>
      </div>
    )
  if (!total)
    return (
      <p className={s.muted}>
        {state.mode === 'docs' ? tr('읽을 문서가 없습니다. 기록에 첨부하면 저절로 읽습니다.') : tr('읽을 문서나 그림이 없습니다. 기록에 첨부하면 저절로 읽습니다.')}
      </p>
    )
  if (!rest)
    return (
      <div className={s.line}>
        <p className={s.done}><Check size={15} aria-hidden />{tr('첨부 {n}개를 다 살펴봤습니다. 뽑은 글 {size}', { n: num(total), size: fileSize(state.bytes) })}</p>
        <Button size="sm" variant="ghost" onClick={() => read(true)}>{tr('처음부터 다시')}</Button>
      </div>
    )
  // 배터리에서는 문서만 천천히 읽고 그림은 멈춘다
  const reason = wait === 'battery' && !docs.left ? trLater('전원을 연결하면 그림을 읽습니다.') : wait && WAIT[wait]
  return (
    <>
      <div className={s.line}>
        <p className={s.count}>{left(docs.left, images.left)}</p>
        <Button size="sm" disabled={wait === 'disk'} onClick={() => read()}>{tr('지금 읽기')}</Button>
        <Button size="sm" variant="ghost" onClick={() => read(true)}>{tr('처음부터 다시')}</Button>
      </div>
      <div className={s.track} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={total - rest}>
        <i style={{ scale: `${total ? (total - rest) / total : 0} 1` }} />
      </div>
      {reason && <p className={wait === 'disk' ? s.warn : s.muted} role={wait === 'disk' ? 'alert' : undefined}>{tr(reason)}</p>}
    </>
  )
}

function Skipped({ state, onOpen }: { state: FileSearchState; onOpen: (entryId: string) => void }): ReactElement {
  const [open, setOpen] = useState(false)
  // 같은 까닭은 한 번만 적는다. 받은 것이 이미 까닭 차례다
  let last = ''
  return (
    <div className={s.skipped}>
      <button type="button" className={s.toggle} aria-expanded={open} onClick={() => setOpen(!open)}>
        <ChevronRight size={14} aria-hidden />{tr('다 읽지 못한 파일 {n}개', { n: num(state.skipped.length) })}
      </button>
      {open && (
        <div className={s.list}>
          <p className={s.muted}>{tr('누르면 그 기록으로 갑니다.')}</p>
          {state.skipped.map((f) => {
            const kind = fileKind(f.fileName) ?? undefined
            const why = whyLabel(f.why, kind)
            const Icon = kind === 'image' ? Image : FileText
            const head = why !== last
            last = why
            return (
              <Fragment key={f.attachmentId}>
                {head && <h5>{why}</h5>}
                <button type="button" className={s.file} onClick={() => onOpen(f.entryId)}>
                  <Icon size={15} aria-hidden />
                  <MiddleName name={f.fileName} terms={[]} />
                  <span className="truncate">{f.entryTitle}</span>
                </button>
              </Fragment>
            )
          })}
        </div>
      )}
    </div>
  )
}
