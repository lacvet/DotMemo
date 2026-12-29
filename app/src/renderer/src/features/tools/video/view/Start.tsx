/** 첫 화면. 기록을 보지 않고도 여기서 시작해 파일로 끝낼 수 있다 */
import { Clapperboard, FilmIcon, FolderOpen, Plus, Trash2, Unlink, Video } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import type { ProjectInfo } from '../../../../../../shared/tools/video'
import { api } from '../../../../lib/api'
import { cx, friendlyTime } from '../../../../lib/format'
import { toastError } from '../../../../lib/toast'
import { Button, confirm, Flip, Gem, IconButton, Kbd } from '../../../../ui'
import { nextIn, type Way } from '../../../../ui/tool/rove'
import s from '../../common/welcome.module.css'
import { keyOf } from '../commands'
import { spoken } from '../project/time'
import { newProject, openFiles, openProject } from '../state/desk'
import own from './start.module.css'
import { tr } from '../../../../../../shared/i18n'

/** 처음에 보이는 수 */
const FEW = 12

export function Start(): ReactElement {
  const [list, setList] = useState<ProjectInfo[] | null>(null)
  const [all, setAll] = useState(false)
  const [records, setRecords] = useState(false)
  const shelf = useRef<HTMLUListElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const read = async (): Promise<void> => setList(await api.video.projects())
  useEffect(() => {
    let off = false
    api.video.canRecord().then((x) => { if (!off) setRecords(x) }, () => {})
    api.video.projects().then((got) => {
      if (off) return
      setList(got)
      // 하던 것이 있으면 그것부터 잇는다
      requestAnimationFrame(() => page.current?.querySelector<HTMLElement>(got.length ? '[data-project]' : '[data-pick]')?.focus())
    }, (e: unknown) => {
      setList([])
      toastError(e)
    })
    return () => { off = true }
  }, [])
  const toss = async (x: ProjectInfo): Promise<void> => {
    if (!(await confirm({ title: x.state === 'broken' ? tr('읽지 못한 프로젝트를 휴지통으로 보낼까요?') : tr('‘{name}’ 프로젝트를 휴지통으로 보낼까요?', { name: x.name }), message: tr('자르고 넣은 것만 사라집니다. 원본 영상과 만든 영상은 지우지 않습니다.'), confirmLabel: tr('휴지통으로'), danger: true }))) return
    await api.video.toss(x.id)
    await read()
  }
  const onKey = (e: React.KeyboardEvent): void => {
    if (!e.key.startsWith('Arrow')) return
    const here = [...page.current!.querySelectorAll<HTMLElement>('[data-pick], [data-project], [data-new]')]
    const at = here.indexOf(e.target as HTMLElement)
    if (at < 0) return
    const to = nextIn(here.map((el) => {
      const r = (el.closest('li') ?? el).getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height }
    }), at, e.key as Way)
    if (to < 0) return
    e.preventDefault()
    here[to]!.focus()
  }
  return (
    <div className={s.start} data-float>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: 안의 단추에서 올라온 화살표를 한곳에서 받는다 */}
      <div ref={page} className={s.page} onKeyDown={onKey}>
        <section className={s.hero} aria-labelledby="video-start">
          <Gem icon={Clapperboard} />
          <h1 id="video-start">{tr('고칠 영상을 열어 주세요')}</h1>
          <p>{tr('여기로 끌어다 놓아도 됩니다. 여럿을 놓으면 차례로 이어 붙입니다. 원본 파일은 바뀌지 않습니다.')}</p>
          <div className={s.ways}>
            <Button data-pick variant="primary" icon={FolderOpen} onClick={() => void openFiles()}>{tr('영상 열기')}<Kbd>{keyOf('open')}</Kbd></Button>
            {records && <Button data-new icon={Video} onClick={() => void api.video.record().catch(toastError)}>{tr('바로 녹화하기')}</Button>}
            <Button data-new icon={Plus} onClick={() => void newProject()}>{tr('새 프로젝트')}<Kbd>{keyOf('create')}</Kbd></Button>
          </div>
        </section>
        {!!list?.length && (
          <section className={s.shelf} aria-labelledby="video-recent">
            <h2 id="video-recent">{tr('최근 프로젝트')}</h2>
            <Flip of={shelf} sig={list} />
            <ul ref={shelf}>{(all ? list : list.slice(0, FEW)).map((x) => <Card key={x.id} x={x} onToss={() => void toss(x).catch(toastError)} />)}</ul>
            {!all && list.length > FEW && <Button variant="ghost" className={own.more} onClick={() => setAll(true)}>{tr('{n}개 더 보기', { n: list.length - FEW })}</Button>}
          </section>
        )}
      </div>
    </div>
  )
}
function Card({ x, onToss }: { x: ProjectInfo; onToss: () => void }): ReactElement {
  const [picture, setPicture] = useState<string | null>(null)
  useEffect(() => {
    let off = false
    // 작은 그림이 없어도 열 수는 있다
    api.video.thumb(x.id).then((got) => { if (!off) setPicture(got) }, () => {})
    return () => { off = true }
  }, [x.id])
  return (
    <li className={s.card} data-flip={x.id}>
      <div className={cx(s.picture, own.picture)}>
        {picture ? <img src={picture} alt="" draggable={false} /> : <FilmIcon size={24} strokeWidth={1.5} aria-hidden />}
        {x.long > 0 && <span className={own.long}>{spoken(x.long)}</span>}
      </div>
      <div className={s.about}>
        <div>
          <button type="button" data-project className={cx(s.name, 'truncate')} title={x.name} onClick={() => void openProject(x.id)}>{x.name}</button>
          <small className="truncate">{friendlyTime(new Date(x.at).toISOString())}</small>
          {x.state === 'newer' && <small>{tr('더 새로운 버전에서 만들었습니다')}</small>}
          {x.state === 'broken' && <small>{tr('파일이 상했거나 다른 프로그램이 쥐고 있습니다')}</small>}
          {x.lost > 0 && <small className={own.lost}><Unlink size={12} aria-hidden />{tr('원본이 옮겨졌습니다')}</small>}
        </div>
        <IconButton icon={Trash2} size="sm" label={tr('휴지통으로 보내기')} className={s.away} onClick={onToss} />
      </div>
    </li>
  )
}
