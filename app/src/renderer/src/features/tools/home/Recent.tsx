/** 최근 작업: 파일로 저장한 것, 기록에 붙인 것, 하던 것 */
import { FileText, FolderOpen, Images, ListX, MoreHorizontal, Pencil, Play, SquareArrowOutUpRight, Unlink } from 'lucide-react'
import { useRef, useState, type ReactElement } from 'react'
import { TOOLS } from '../../../../../shared/tools/registry'
import type { WorkItem } from '../../../../../shared/tools/works'
import { api } from '../../../lib/api'
import { useUi } from '../../../lib/store'
import { toastError, useToasts } from '../../../lib/toast'
import { Button, ContextMenu, EmptyState, Flip, IconButton, Menu, type MenuItem } from '../../../ui'
import { whenOf } from './model'
import { ToolIcon, toneOf } from './ToolIcon'
import { usePicture, useWorks } from './works'
import s from './home.module.css'
import { tr, trLater } from '../../../../../shared/i18n'
import { trRich } from '../../../lib/rich'

const PAGE = 12
const nameOf = (id: string): string => tr(TOOLS.find((t) => t.id === id)?.name ?? trLater('도구'))

function Work({ w, forget }: { w: WorkItem; forget: () => void }): ReactElement {
  const picture = usePicture(w)
  const act = (what: 'open' | 'reveal') => (): void => void api.works[what](w.id).catch(toastError)
  const { entry } = w
  const goOn = !w.path && !entry
  const items: MenuItem[] = [
    ...(w.lost ? [] : [{ label: goOn ? tr('이어서 하기') : entry ? tr('고치기') : tr('열기'), icon: goOn ? Play : entry ? Pencil : SquareArrowOutUpRight, onSelect: act('open') }]),
    ...(w.lost || !w.path ? [] : [{ label: tr('폴더에서 보기'), icon: FolderOpen, onSelect: act('reveal') }]),
    ...(w.lost || !entry ? [] : [{ label: tr('기록 열기'), icon: FileText, onSelect: () => useUi.getState().open({ type: 'entry', id: entry.id }) }]),
    { label: tr('목록에서 빼기'), icon: ListX, onSelect: forget }
  ]
  return (
    <ContextMenu items={items}>
      <li className={s.work} style={toneOf(w.tool)} data-flip={w.id} data-lost={w.lost || undefined}>
        <div className={s.picture}>
          {w.lost ? <span className={s.gone}><Unlink size={18} aria-hidden />{entry ? tr('기록에서 지웠거나 휴지통에 있습니다') : tr('파일을 옮겼거나 지웠습니다')}</span>
            : picture ? <img src={picture} alt="" draggable={false} /> : <ToolIcon id={w.tool} size={40} />}
          {goOn && <span className={s.goOn}>{tr('이어서 하기')}</span>}
        </div>
        <div className={s.about}>
          <span title={nameOf(w.tool)}><ToolIcon id={w.tool} size={20} /></span>
          <div>
            {w.lost ? <strong className={s.name} title={w.path ?? w.title}>{w.title}</strong>
              : <button type="button" className={s.name} title={w.path ?? w.title} onClick={act('open')}>{w.title}</button>}
            <small className="truncate">{[whenOf(w.at), w.note, entry && !w.lost && tr('‘{title}’에 붙임', { title: entry.title || tr('제목 없음') })].filter(Boolean).join(' · ')}</small>
          </div>
          <Menu align="end" trigger={<IconButton icon={MoreHorizontal} size="sm" label={tr('{title} 더 보기', { title: w.title })} className={s.more} />} items={items} />
        </div>
      </li>
    </ContextMenu>
  )
}

export function Recent(): ReactElement {
  const { data, error, refetch } = useWorks()
  const [limit, setLimit] = useState(PAGE)
  const list = useRef<HTMLUListElement>(null)
  const forget = (w: WorkItem) => (): void => void api.works.forget(w.id)
    .then(() => { if (!w.lost && (w.path || w.entry)) useToasts.getState().push({ kind: 'info', message: w.entry ? tr('목록에서 뺐습니다. 기록의 그림은 그대로 있습니다.') : tr('목록에서 뺐습니다. 파일은 그대로 있습니다.') }) }).catch(toastError)
  const shown = data?.slice(0, limit)
  return (
    <section className={s.works} aria-labelledby="tool-works">
      <h2 id="tool-works">{tr('최근 작업')}</h2>
      {error && <p className={s.failed}>{trRich('최근 작업을 불러오지 못했습니다. <button>다시 시도</button>', { button: (x) => <Button size="sm" onClick={() => void refetch()}>{x}</Button> })}</p>}
      {data?.length === 0 && (
        <EmptyState icon={Images} title={tr('최근 작업이 없습니다')}><p className={s.hint}>{tr('도구로 만든 것을 파일로 저장하거나 기록에 붙이면 여기에 모입니다.')}</p></EmptyState>
      )}
      {!!shown?.length && (
        <>
          <Flip of={list} sig={data} />
          <ul ref={list}>{shown.map((w) => <Work key={w.id} w={w} forget={forget(w)} />)}</ul>
          {data!.length > limit && <Button variant="ghost" onClick={() => setLimit(data!.length)}>{tr('{n}개 더 보기', { n: data!.length - limit })}</Button>}
        </>
      )}
    </section>
  )
}
