/** 고른 것의 전체 모습. 서식이 있던 글도 글만 보인다. 여러 개를 골랐으면 합친 글을 보인다 */
import { useQueries, useQuery } from '@tanstack/react-query'
import { Info, Shield } from 'lucide-react'
import { Fragment, type ReactElement, type Ref } from 'react'
import { tr } from '../../../../../../shared/i18n'
import { type ClipDetail, type ClipRow, type ClipSep, CLIP_SEPS } from '../../../../../../shared/tools/clips'
import { friendlyDate, localDate } from '../../../../lib/format'
import { api } from '../../../../lib/api'
import { Button, Segmented } from '../../../../ui'
import s from './list.module.css'
import { Marked } from './Marked'
import { clipTime, useThumb } from './Rows'
import { minutesLeft } from './useMinutes'

const detailQuery = (id: string): { queryKey: string[]; queryFn: () => Promise<ClipDetail | null> } =>
  ({ queryKey: ['clips', 'detail', id], queryFn: () => api.clips.detail(id) })

const SEP_NAMES: readonly { value: ClipSep; name: () => string }[] = [
  { value: 'line', name: () => tr('줄바꿈') }, { value: 'blank', name: () => tr('빈 줄') },
  { value: 'comma', name: () => tr('쉼표') }, { value: 'tab', name: () => tr('탭@@글쇠') }
]

interface Merged { rows: ClipRow[]; sep: ClipSep; onSep: (v: ClipSep) => void }
export function Merged({ rows, sep, onSep }: Merged): ReactElement {
  const words = rows.filter((r) => !r.picture)
  const texts = useQueries({ queries: words.map((r) => detailQuery(r.id)) }).map((q) => q.data?.text ?? '')
  return (
    <div className={s.preview} data-preview>
      <div className={s.previewHead}>
        <b>{tr('{n}개를 고른 차례로 합칩니다', { n: rows.length })}</b>
        <Segmented value={sep} options={SEP_NAMES.map((o) => ({ value: o.value, label: o.name() }))} onChange={onSep} label={tr('사이에 넣을 것')} />
      </div>
      <div className={s.previewBody}>
        <pre>{texts.map((t, i) => <Fragment key={words[i]!.id}>{i > 0 && <i>{CLIP_SEPS[sep]}</i>}{t}</Fragment>)}</pre>
      </div>
      {words.length < rows.length && <p className={s.note}><Info size={13} aria-hidden />{tr('그림은 합친 글에 들어가지 않습니다. 기록으로 보낼 때는 함께 갑니다.')}</p>}
    </div>
  )
}

interface Props { row: ClipRow; q: string; now: number; onKeep: () => void; onDelete: () => void; onMarkdown: () => void; keepRef: Ref<HTMLButtonElement> }
export function Preview({ row, q, now, onKeep, onDelete, onMarkdown, keepRef }: Props): ReactElement {
  const hidden = row.kind === 'hidden'
  const detail = useQuery({ ...detailQuery(row.id), enabled: !hidden && !row.picture }).data
  const thumb = useThumb(row)
  if (hidden) {
    return (
      <div className={s.preview} data-preview>
        <div className={s.previewHead}>
          <b>{tr('비밀번호로 보임')}</b>
          <span>
            <Button size="sm" onClick={onDelete}>{tr('지금 지우기')}</Button>
            <Button size="sm" ref={keepRef} onClick={onKeep}>{tr('남기기@@클립보드')}</Button>
          </span>
        </div>
        <div className={s.previewBody}>
          <p>{tr('파일에 적지 않고 가려 두었습니다. {n}분 뒤에 지웁니다. 비밀번호가 아니면 남길 수 있습니다.', { n: minutesLeft(row.until!, now) })}</p>
        </div>
      </div>
    )
  }
  const day = localDate(new Date(row.at))
  const head = row.table
    ? `${tr('표')} · ${tr('{rows}행 {cols}열', { rows: row.table.rows, cols: row.table.cols })}`
    : row.picture ? `${tr('그림')} · ${row.picture.width}×${row.picture.height}`
      : row.kind === 'link' ? tr('링크') : `${row.kind === 'snippet' ? tr('스니펫') : tr('글')} · ${tr('{n}글자', { n: row.length })}`
  return (
    <div className={s.preview} data-preview>
      <div className={s.previewHead}>
        <small>{row.kind === 'snippet' ? `${head} · ${row.name}` : `${head} · ${friendlyDate(day)} ${clipTime(row.at)}`}</small>
        {row.table && <Button size="sm" onClick={onMarkdown}>{tr('Markdown 표로 복사')}</Button>}
      </div>
      <div className={s.previewBody}>
        {row.picture ? thumb && <img src={thumb} alt={tr('그림')} />
          : detail?.table ? (
            <table>
              <tbody>
                {detail.table.map((cells, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: 바뀌지 않는 표다
                  <tr key={i}>{cells.map((c, j) => (i ? <td key={j}>{c}</td> : <th key={j}>{c}</th>))}</tr>
                ))}
              </tbody>
            </table>
          ) : <pre><Marked text={detail?.text ?? ''} q={q} /></pre>}
      </div>
      {row.masked && <p className={s.note}><Shield size={13} aria-hidden />{tr('원래 번호는 남기지 않았습니다. 복사하면 가린 글이 들어갑니다.')}</p>}
    </div>
  )
}
