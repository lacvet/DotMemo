/** 첫 화면의 작은 그림들: 저장하지 않고 꺼진 그림과, 전에 파일로 저장한 그림 */
import { ImageIcon, Play, Trash2 } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import type { DraftInfo, RecentPicture } from '../../../../../../shared/tools/paint'
import { api } from '../../../../lib/api'
import { cx, friendlyTime } from '../../../../lib/format'
import { confirm, Flip, IconButton } from '../../../../ui'
import { guard } from '../actions'
import { leftDrafts, resumeDraft } from '../drafts'
import s from '../../common/welcome.module.css'
import { tr } from '../../../../../../shared/i18n'
import { trRich } from '../../../../lib/rich'

const when = (at: number): string => friendlyTime(new Date(at).toISOString())

export function Shelf(): ReactElement | null {
  const [left, setLeft] = useState<DraftInfo[]>([])
  const [recent, setRecent] = useState<RecentPicture[]>([])
  const drafts = useRef<HTMLUListElement>(null)
  const read = async (): Promise<void> => {
    const [a, b] = await Promise.all([leftDrafts(), api.paint.recents()])
    setLeft(a)
    setRecent(b)
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: 화면이 뜰 때 한 번 읽는다
  useEffect(() => void guard(read()), [])
  const drop = async (d: DraftInfo): Promise<void> => {
    if (!(await confirm({ title: tr('‘{name}’을 버릴까요?', { name: d.name }), message: tr('저장하지 않은 것이 사라집니다. 되돌릴 수 없습니다.'), confirmLabel: tr('버리기'), danger: true }))) return
    await api.paint.draftDrop(d.id)
    await read()
  }
  return (
    <>
      {left.length > 0 && (
        <section className={s.shelf} aria-labelledby="paint-left">
          <h2 id="paint-left">{trRich('저장하지 않은 그림이 있습니다<small>7일이 지나면 지웁니다</small>', { small: (x) => <small>{x}</small> })}</h2>
          <Flip of={drafts} sig={left} />
          <ul ref={drafts}>
            {left.map((d) => (
              <Card key={d.id} id={d.id} name={d.name} note={[when(d.at), d.home && (d.home.title || tr('제목 없음'))].filter(Boolean).join(' · ')} picture={d.picture} goOn onOpen={() => resumeDraft(d.id)}>
                <IconButton icon={Trash2} size="sm" label={tr('버리기')} className={s.away} onClick={() => void guard(drop(d))} />
              </Card>
            ))}
          </ul>
        </section>
      )}
      {recent.length > 0 && (
        <section className={s.shelf} aria-labelledby="paint-recent">
          <h2 id="paint-recent">{tr('최근 그림')}</h2>
          <ul>{recent.map((r) => <Recent key={r.id} r={r} />)}</ul>
        </section>
      )}
    </>
  )
}
function Recent({ r }: { r: RecentPicture }): ReactElement {
  const [picture, setPicture] = useState<string | null>(null)
  useEffect(() => {
    let off = false
    // 작은 그림을 뽑지 못해도 열 수는 있다
    api.paint.recentPicture(r.id).then((x) => { if (!off) setPicture(x) }, () => {})
    return () => { off = true }
  }, [r.id])
  return <Card id={String(r.id)} name={r.name} note={when(r.at)} picture={picture} onOpen={() => api.paint.openRecent(r.id)} />
}
function Card({ id, name, note, picture, goOn, onOpen, children }: {
  id: string; name: string; note: string; picture: string | null; goOn?: boolean; onOpen: () => Promise<unknown>; children?: ReactElement
}): ReactElement {
  return (
    <li className={s.card} data-flip={id}>
      <div className={s.picture}>
        {picture ? <img src={picture} alt="" draggable={false} /> : <ImageIcon size={24} strokeWidth={1.5} aria-hidden />}
        {goOn && <span className={s.goOn}><Play size={11} aria-hidden />{tr('이어서 하기')}</span>}
      </div>
      <div className={s.about}>
        <div>
          <button type="button" className={cx(s.name, 'truncate')} title={name} aria-label={goOn ? tr('{name} 이어서 하기', { name }) : undefined} onClick={() => void guard(onOpen())}>{name}</button>
          <small className="truncate">{note}</small>
        </div>
        {children}
      </div>
    </li>
  )
}
