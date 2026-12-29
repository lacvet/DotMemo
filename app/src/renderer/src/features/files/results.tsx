/** 찾기 결과의 파일 줄. 고르기와 글쇠는 찾기 창의 것이고, 여기서는 줄 안만 그린다 */
import { EyeOff, FileText, Image } from 'lucide-react'
import type { CSSProperties, ReactElement } from 'react'
import { placeLabel } from '../../../../shared/file-search'
import { tr } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import type { FileHit, FilePlace } from '../../lib/api'
import { friendlyDate } from '../../lib/format'
import { highlight } from '../../lib/highlight'
import { type Piece, splitName, toneOf } from './model'
import s from './files.module.css'

const pieces = (list: readonly Piece[]): ReactElement[] => list.map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))
export const Marked = ({ text, terms }: { text: string; terms: readonly string[] }): ReactElement => <>{pieces(highlight(text, terms))}</>

export function MiddleName({ name, terms }: { name: string; terms: readonly string[] }): ReactElement {
  const { head, tail } = splitName(name, terms)
  return (
    <span className={s.name} title={name}>
      <span className={s.head}>{pieces(head)}</span>
      {tail.length > 0 && <span className={s.tail}>{pieces(tail)}</span>}
    </span>
  )
}

/** 맞은 자리의 딱지. Word 본문처럼 자리가 없으면 아무것도 없다 */
export function Spot({ at, kind, name }: { at: FilePlace; kind: FileHit['kind']; name: string }): ReactElement | null {
  const label = placeLabel(at, true)
  if (!label) return null
  return (
    <span className={s.spot} style={{ '--c': toneOf(kind, name) } as CSSProperties} title={placeLabel(at)}>
      {at.hidden && <EyeOff size={12} aria-hidden />}
      <span className="truncate">{label}</span>
    </span>
  )
}

export function FileRow({ hit }: { hit: FileHit }): ReactElement {
  const Icon = hit.kind === 'image' ? Image : FileText
  const style = { '--c': toneOf(hit.kind, hit.fileName) } as CSSProperties
  return (
    <span className={s.row} style={style} data-file={hit.attachmentId}>
      <span className={s.icon}><Icon size={16} aria-hidden /></span>
      <span className={s.top}>
        <MiddleName name={hit.say ?? hit.fileName} terms={hit.at.terms} />
        {hit.cut && <span className={s.cut}>{tr('일부만 읽었습니다')}</span>}
        <span className={s.from}>
          <span className="truncate">{hit.entryTitle}</span>
          <time>{friendlyDate(hit.entryDate)}</time>
        </span>
      </span>
      <span className={s.second}>
        <Spot at={hit.at} kind={hit.kind} name={hit.fileName} />
        <span className={s.snippet}><Marked text={hit.at.snippet} terms={hit.at.terms} /></span>
        {hit.places > 1 && <span className={s.more}>{tr('외 {n}곳', { n: num(hit.places - 1) })}</span>}
      </span>
    </span>
  )
}
