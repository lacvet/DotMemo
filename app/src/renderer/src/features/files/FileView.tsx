/** 보기 창의 내용: 원본(PDF, 그림)이나 읽은 글(표, 문단). 맞은 자리를 가운데로 데려온다 */
import { Scissors } from 'lucide-react'
import { type CSSProperties, type ReactElement, useLayoutEffect, useRef, useState } from 'react'
import { tr } from '../../../../shared/i18n'
import { voiceClock } from '../../../../shared/tools/voice'
import type { FileHit, FilePiece, FilePlace } from '../../lib/api'
import { Marked } from './results'
import s from './peek.module.css'

interface Props {
  hit: FileHit
  view: 'original' | 'text'
  place: FilePlace | undefined
  piece: FilePiece | null
  /** 받아쓴 글의 줄을 눌렀다. 초 */
  onLine?: (row: number) => void
}

export function FileView({ hit, view, place, piece, onLine }: Props): ReactElement {
  if (view === 'original' && hit.url) {
    if (hit.kind === 'image') return <Picture key={hit.url} url={hit.url} name={hit.fileName} place={place} piece={piece} />
    // 조각의 주소만 바꾸면 쪽이 옮겨 가지 않아 쪽마다 새로 연다
    return <iframe key={place?.no ?? 1} className={s.frame} src={`${hit.url}#page=${place?.no ?? 1}`} title={hit.fileName} />
  }
  return <Read piece={piece} place={place} cut={hit.cut} onLine={onLine} />
}

/** 말이 든 줄인지 */
function holds(terms: readonly string[]): (text: string) => boolean {
  const lower = terms.map((t) => t.toLowerCase())
  return (text) => lower.some((t) => text.toLowerCase().includes(t))
}

/** 그림과 맞은 줄의 테두리. 자리는 그림 크기의 천분율이라 그림이 그려진 상자 위에 놓는다 */
function Picture({ url, name, place, piece }: { url: string; name: string; place: FilePlace | undefined; piece: FilePiece | null }): ReactElement {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const has = holds(place?.terms ?? [])
  const lines = piece?.boxes ? piece.text.split('\n') : []
  return (
    <div className={s.picture}>
      <div className={s.fit} style={size ? ({ '--w': size.w, '--h': size.h } as CSSProperties) : undefined} data-sized={size ? true : undefined}>
        <img src={url} alt={name} onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
        {size && lines.map((line, i) => {
          const box = has(line) ? piece!.boxes![i] : undefined
          if (!box) return null
          const [x, y, w, h] = box.map((v) => `${v / 10}%`)
          return <i key={`${place!.part}:${i}`} className={s.mark} style={{ left: x, top: y, width: w, height: h }} />
        })}
      </div>
    </div>
  )
}

function Read({ piece, place, cut, onLine }: { piece: FilePiece | null; place: FilePlace | undefined; cut: boolean; onLine: Props['onLine'] }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 자리나 글이 바뀔 때마다 다시 가운데로 데려온다
  useLayoutEffect(() => {
    box.current?.querySelector('[data-here]')?.scrollIntoView({ block: 'center', inline: 'nearest' })
  }, [piece, place?.part, place?.row])
  // 불러오는 동안은 비워 두고, 오래 걸리면 회색 줄을 보인다
  if (!piece || !place) return <div className={s.wait} data-wait><i /><i /><i /></div>
  const has = holds(place.terms)
  const lines = piece.text.split('\n')
  const hereLine = piece.rows ? -1 : lines.findIndex(has)
  return (
    <div ref={box} className={s.read}>
      {piece.rows && place.place === 'time' ? (
        <ol className={s.times}>
          {lines.map((line, i) => (
            <li key={i} data-here={piece.rows![i] === place.row || undefined}>
              <button type="button" disabled={!onLine} onClick={() => onLine?.(piece.rows![i]!)}><time>{voiceClock(piece.rows![i]! * 1000)}</time><span><Marked text={line} terms={place.terms} /></span></button>
            </li>
          ))}
        </ol>
      ) : piece.rows ? (
        <table>
          <tbody>
            {lines.map((line, i) => (
              <tr key={i} data-here={piece.rows![i] === place.row || undefined}>
                <th scope="row">{piece.rows![i]}</th>
                {line.split('\t').map((cell, j) => <td key={j} data-long={cell.length > 24 || undefined}><Marked text={cell} terms={place.terms} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        lines.map((line, i) => <p key={i} data-here={i === hereLine || undefined}><Marked text={line} terms={place.terms} /></p>)
      )}
      {cut && piece.last && <Cut />}
    </div>
  )
}

function Cut(): ReactElement {
  return <p className={s.cut}><Scissors size={14} aria-hidden />{tr('여기까지만 읽었습니다. 이 뒤의 글은 찾기에 나오지 않습니다.')}</p>
}
