/** 본문의 기록 링크에 마우스를 올리면 그 기록을 조금 보여 준다. 옮겨 가지 않고 확인만 할 때 쓴다 */
import { FileText } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement, type RefObject } from 'react'
import { showTitle } from '../../../../shared/day-title'
import { friendlyDate } from '../../lib/format'
import { useEntry, useProjects } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { Dot } from '../../ui'
import { MarkdownView } from './MarkdownView'
import { Float } from './Float'
import { anchorOf, wikiTarget } from './views'
import s from './editor.module.css'
import { tr } from '../../../../shared/i18n'

/** 지나가다 스친 링크에는 뜨지 않고, 링크에서 카드로 옮겨 가는 동안에는 닫히지 않는다 */
const WAIT = 450
const LEAVE = 180
const LENGTH = 3000
/** 앞부분만 그린다. 줄 가운데에서 자르지 않는다 */
export function headOf(text: string, max = LENGTH): string {
  if (text.length <= max) return text.trim()
  const cut = text.lastIndexOf('\n', max)
  return text.slice(0, cut > 0 ? cut : max).trim()
}

interface Shown {
  id: string
  link: HTMLElement
}
export function LinkPreview({ root, entryId }: { root: RefObject<HTMLDivElement | null>; entryId: string }): ReactElement | null {
  const [shown, setShown] = useState<Shown | null>(null)
  const timer = useRef(0)
  const stay = (): void => clearTimeout(timer.current)
  const leave = (): void => {
    stay()
    timer.current = window.setTimeout(() => setShown(null), LEAVE)
  }
  useEffect(() => {
    const el = root.current!
    const linkOf = (e: Event): HTMLElement | null => (e.target as Element).closest<HTMLElement>('.wiki')
    const over = (e: PointerEvent): void => {
      const link = linkOf(e)
      // 글을 끌어서 고르는 중이거나 손가락으로 누른 것이면 띄우지 않는다
      if (!link || e.pointerType !== 'mouse' || e.buttons) return
      clearTimeout(timer.current)
      const show = (hit: { id: string } | null): void => { if (hit && hit.id !== entryId && link.matches(':hover')) setShown({ id: hit.id, link }) }
      timer.current = window.setTimeout(() => void wikiTarget(link.dataset['title']!).then(show, () => {}), WAIT)
    }
    const out = (e: PointerEvent): void => {
      if (!linkOf(e)) return
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setShown(null), LEAVE)
    }
    const close = (): void => {
      clearTimeout(timer.current)
      setShown(null)
    }
    el.addEventListener('pointerover', over)
    el.addEventListener('pointerout', out)
    el.addEventListener('pointerdown', close)
    window.addEventListener('keydown', close, true)
    return () => {
      close()
      el.removeEventListener('pointerover', over)
      el.removeEventListener('pointerout', out)
      el.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', close, true)
    }
  }, [root, entryId])
  return shown && <Card key={shown.id} {...shown} stay={stay} leave={leave} close={() => setShown(null)} />
}
function Card({ id, link, stay, leave, close }: Shown & { stay: () => void; leave: () => void; close: () => void }): ReactElement | null {
  const { data: entry } = useEntry(id)
  const { data: projects } = useProjects()
  const text = useMemo(() => headOf(entry?.content ?? ''), [entry?.content])
  if (!entry) return null
  const project = projects?.find((p) => p.id === entry.projectId)
  const open = (newTab: boolean): void => {
    close()
    useUi.getState().openEntry(id, { newTab })
  }
  return (
    <Float anchor={anchorOf(link)} place="bottom" gap={6} className={s.peek}>
      {/* biome-ignore lint/a11y/useSemanticElements: 떠 있는 카드라 fieldset이 아니다 */}
      <div
        role="group" aria-label={tr('{title} 미리 보기', { title: showTitle(entry.title) })} style={{ '--tint': project?.color } as CSSProperties}
        onPointerEnter={stay} onPointerLeave={leave}
      >
        <button type="button" className={s.peekTitle} title={tr('기록 열기')} onClick={(e) => open(e.metaKey || e.ctrlKey)}>
          {entry.icon ? <span>{entry.icon}</span> : <FileText size={16} />}<span className="truncate">{showTitle(entry.title)}</span>
        </button>
        <p className={s.peekNote}>
          {project && <span><Dot color={project.color} /><span className="truncate">{project.name}</span></span>}
          <span>{friendlyDate(entry.entryDate)}</span>
          {entry.taskTotal > 0 && <span>{tr('할 일 {taskTotal}개 가운데 {taskDone}개 끝냄', { taskTotal: entry.taskTotal, taskDone: entry.taskDone })}</span>}
        </p>
        <div className={s.peekBody}>{text ? <MarkdownView markdown={text} entryId={id} /> : <p>{tr('아직 적은 내용이 없습니다.')}</p>}</div>
      </div>
    </Float>
  )
}
