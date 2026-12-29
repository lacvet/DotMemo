/** 빠른 메모 창. 쓰다가 닫아도 내용이 남는다 */
import { listed, type Msg, named, tr, trLater } from '../../../../shared/i18n'
import { X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { findMarks, projectLabel } from '../../../../shared/project-line'
import { parseQuickTask } from '../../../../shared/quick-task'
import { appendCapture, BULLET, captureBody, captureTitle } from '../../../../shared/quick-note'
import { api, isMac } from '../../lib/api'
import { friendlyDate, localDate } from '../../lib/format'
import { useLang } from '../../lib/lang'
import { useUiFont } from '../../lib/look'
import { useProjects } from '../../lib/queries'
import { toastError } from '../../lib/toast'
import { workDaysNow } from '../../lib/workdays'
import { Button, Dot, IconButton, Select } from '../../ui'
import { localTime } from './parts'
import s from './settings.module.css'

const DRAFT = 'snotion:capture-draft'
const TARGET = 'snotion:capture-target'
type Target = 'today' | 'task' | 'new'
const TARGETS: readonly { value: Target; label: Msg }[] = [{ value: 'today', label: trLater('오늘 일지') }, { value: 'task', label: trLater('할 일@@하나') }, { value: 'new', label: trLater('새 기록') }]
/** 한 줄이 할 일 하나. 날짜를 적지 않으면 오늘로 한다 */
const toTasks = (text: string): { text: string; due: string }[] => text.split(/\r?\n/).map((l) => parseQuickTask(l.replace(BULLET, ''), localDate(), workDaysNow())).filter((t) => t.text).map((t) => ({ text: t.text, due: t.due ?? localDate() }))

/** 오늘 일지에 덧붙인다. 편집을 막아 둔 기록이면 새 기록으로 남긴다 */
async function save(text: string, target: Target, projectId: string | null): Promise<void> {
  const now = new Date()
  const time = localTime(now)
  if (target === 'task') return void (await api.tasks.add(toTasks(text)))
  if (target === 'today') {
    const today = (await api.entries.journal(localDate(), true))!
    if (!today.isLocked) return void (await api.entries.update(today.id, { content: appendCapture(today.content, text, time) }))
    return void (await api.entries.create({ title: tr('{date} 메모', { date: localDate(now) }), content: captureBody(text, time) }))
  }
  await api.entries.create({ title: captureTitle(text), content: captureBody(text, time), projectId })
}

export function QuickCapture(): ReactElement {
  useUiFont()
  const { data: projects } = useProjects()
  const [text, setText] = useState(() => localStorage.getItem(DRAFT) ?? '')
  const [target, setTarget] = useState<Target>(() => TARGETS.find((t) => t.value === localStorage.getItem(TARGET))?.value ?? 'today')
  const [project, setProject] = useState('')
  const [busy, setBusy] = useState(false)
  const area = useRef<HTMLTextAreaElement>(null)
  useLang()
  // 언어를 바꾸면 다시 그리므로 그때 제목도 바뀐다
  useEffect(() => { document.title = tr('빠른 메모') })
  useEffect(() => {
    const focus = (): void => area.current?.focus()
    const key = (e: KeyboardEvent): void => {
      // 메뉴가 열려 있으면 메뉴만 닫는다
      if (e.key === 'Escape' && !e.isComposing && !e.defaultPrevented && !document.querySelector('[role="menu"]')) void api.window.closeQuickCapture()
    }
    window.addEventListener('focus', focus)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('focus', focus)
      window.removeEventListener('keydown', key)
    }
  }, [])
  const change = (v: string): void => { setText(v); localStorage.setItem(DRAFT, v) }
  const submit = async (to: Target): Promise<void> => {
    const body = text.trim()
    if (!body || busy) return
    setBusy(true)
    try {
      await save(body, to, project || null)
      change('')
      await api.window.closeQuickCapture()
    } catch (e) {
      toastError(e) // 쓴 내용은 그대로 남아 있다
    } finally {
      setBusy(false)
    }
  }
  const pickTarget = (v: Target): void => { setTarget(v); localStorage.setItem(TARGET, v); area.current?.focus() }
  const tasks = target === 'task' ? toTasks(text) : []
  const dues = listed([...new Set(tasks.map((t) => friendlyDate(t.due)))])
  /** 줄에 적은 프로젝트. 저장할 때 그 줄이 갈 곳이다 */
  const to = (projects ?? []).filter((p) => tasks.some((t) => findMarks(t.text)[0]?.id === p.id))
  return (
    <div className={s.capture}>
      <header className={`${s.captureHead} drag`}><span>{tr('빠른 메모')}</span><div className="no-drag"><IconButton icon={X} size="sm" label={tr('닫기')} onClick={() => void api.window.closeQuickCapture()} /></div></header>
      <textarea
        ref={area}
        autoFocus
        className={s.captureText}
        value={text}
        spellCheck={false}
        aria-label={tr('메모 내용')}
        placeholder={target === 'task' ? tr('한 줄에 하나씩 적으세요 (예: 금요일까지 견적서)') : tr('생각난 것을 적으세요')}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing || !(isMac ? e.metaKey : e.ctrlKey)) return
          e.preventDefault()
          void submit(e.shiftKey ? 'new' : target)
        }}
      />
      <footer className={s.captureFoot}>
        <Select label={tr('저장할 곳')} value={target} options={named(TARGETS)} onChange={pickTarget} />
        {target === 'new' && <Select label={tr('프로젝트')} value={project} options={[{ value: '', label: tr('미분류') }, ...(projects ?? []).map((p) => ({ value: p.id, label: p.name, color: p.color }))]} onChange={setProject} />}
        <span className={`${s.grow} ${s.muted} truncate`} aria-live="polite">{dues}{to.map((p) => <span key={p.id} className={s.captureTo}><Dot color={p.color} />{projectLabel(p, projects ?? [])}</span>)}</span>
        <span className={s.muted}>{isMac ? '⌘' : 'Ctrl+'}Enter</span>
        <Button variant="primary" disabled={busy || !text.trim()} onClick={() => void submit(target)}>{tr('저장')}</Button>
      </footer>
    </div>
  )
}
