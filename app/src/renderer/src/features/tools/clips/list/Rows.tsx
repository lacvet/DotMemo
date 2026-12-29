/** 목록의 줄. 날짜 제목 아래에 새것부터 */
import { useQuery } from '@tanstack/react-query'
import { AlignLeft, EyeOff, Image as ImageIcon, Link, type LucideIcon, Shield, Table2, TextQuote } from 'lucide-react'
import type { MouseEvent, ReactElement } from 'react'
import { tr } from '../../../../../../shared/i18n'
import { atTime } from '../../../../../../shared/i18n/dates'
import type { ClipRow } from '../../../../../../shared/tools/clips'
import { api } from '../../../../lib/api'
import s from './list.module.css'
import { Marked } from './Marked'
import type { Group } from './model'
import { minutesLeft } from './useMinutes'

export const rowId = (id: string): string => `clip-${id}`
export const clipTime = (at: number): string => atTime(at, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const ICONS: Record<ClipRow['kind'], LucideIcon> = { text: AlignLeft, table: Table2, link: Link, image: ImageIcon, hidden: EyeOff, snippet: TextQuote }
/** 글의 첫 줄. 앞의 빈 줄은 넘긴다 */
export const firstLine = (text: string): string => text.trimStart().split('\n', 1)[0]!

export function useThumb(row: ClipRow | undefined): string | null | undefined {
  const id = row?.picture ? row.id : null
  return useQuery({ queryKey: ['clips', 'thumb', id], queryFn: () => api.clips.thumb(id!), enabled: id !== null, staleTime: Infinity }).data
}

function Tile({ row, no }: { row: ClipRow; no: number }): ReactElement {
  const thumb = useThumb(row)
  if (no >= 0) return <i className={s.no}>{no + 1}</i>
  if (row.picture) return <i className={s.thumb}>{thumb && <img src={thumb} alt="" />}</i>
  const Icon = row.masked ? Shield : ICONS[row.kind]
  return <i className={s.tile} data-kind={row.masked ? 'masked' : row.kind}><Icon size={15} aria-hidden /></i>
}

function Words({ row, q }: { row: ClipRow; q: string }): ReactElement {
  if (row.kind === 'hidden') return <span className={s.faded}>{tr('비밀번호로 보여 남기지 않았습니다')}</span>
  const first = row.kind === 'table' ? firstLine(row.head).split('\t').join('  ') : firstLine(row.head)
  if (row.name) return <><span><b><Marked text={row.name} q={q} /></b></span><small><Marked text={first} q={q} /></small></>
  if (row.picture) return <><span>{tr('그림')}</span><small>{`${row.picture.width}×${row.picture.height}`}</small></>
  return <span><Marked text={first} q={q} /></span>
}

/** 줄의 끝: Ctrl을 누른 동안은 번호, 숨긴 줄은 남은 시간, 그 밖에는 복사한 시각 */
function End({ row, hint, now }: { row: ClipRow; hint: number | undefined; now: number }): ReactElement | null {
  if (hint) return <kbd className={s.key}>{hint}</kbd>
  if (row.kind === 'snippet') return null
  if (row.kind === 'hidden') return <small>{tr('{n}분 뒤 지움', { n: minutesLeft(row.until!, now) })}</small>
  return <time>{clipTime(row.at)}</time>
}

interface Props {
  groups: Group[]
  q: string
  now: number
  currentId: string | undefined
  picked: readonly string[]
  /** Ctrl을 누르고 있으면 줄의 번호 */
  keys: Map<string, number> | null
  onPick: (row: ClipRow, e: MouseEvent) => void
  onCopy: (row: ClipRow) => void
}
export function Rows({ groups, q, now, currentId, picked, keys, onPick, onCopy }: Props): ReactElement {
  return (
    <>
      {groups.map((g) => (
        // biome-ignore lint/a11y/useSemanticElements: listbox 안의 묶음이다
        <div key={g.key} role="group" aria-label={g.label}>
          <div className={s.day} aria-hidden>{g.label}</div>
          {g.rows.map((row) => {
            const no = picked.indexOf(row.id)
            const key = keys?.get(row.id)
            return (
              // biome-ignore lint/a11y/useKeyWithClickEvents: 글쇠는 목록이 듣는다
              <div
                key={row.id} id={rowId(row.id)} className={s.row} data-big={row.picture ? '' : undefined} data-current={row.id === currentId || undefined}
                role="option" tabIndex={-1} aria-selected={picked.length ? no >= 0 : row.id === currentId}
                onClick={(e) => onPick(row, e)} onDoubleClick={() => onCopy(row)}
              >
                <Tile row={row} no={no} />
                <div className={s.words}><Words row={row} q={q} /></div>
                {row.table && <small>{tr('{rows}행 {cols}열', { rows: row.table.rows, cols: row.table.cols })}</small>}
                {row.masked && <small className={s.badge}>{tr('가렸음')}</small>}
                {row.kind === 'hidden' && <small>{tr('{n}글자', { n: row.length })}</small>}
                <End row={row} hint={key} now={now} />
              </div>
            )
          })}
        </div>
      ))}
    </>
  )
}
