import { tr } from '../../../../shared/i18n'
import { CalendarClock, Plus, Sparkles } from 'lucide-react'
import { useRef, useState, type ReactElement } from 'react'
import { findMarks, knownMarks, projectLabel, scanMarks, stripMarks } from '../../../../shared/project-line'
import { parseQuickTask } from '../../../../shared/quick-task'
import { repeatLabel } from '../../../../shared/task-repeat'
import { personLabel, taskParts, toClock, withProject } from '../../../../shared/task-time'
import { api } from '../../lib/api'
import { friendlyDate, localDate } from '../../lib/format'
import { useProjects } from '../../lib/queries'
import { toast, toastError } from '../../lib/toast'
import { useWorkDays } from '../../lib/workdays'
import { Dot, IconButton } from '../../ui'
import { type AiMade, openPlan, useAiReady } from '../ai'
import { flushEditors } from '../editor'
import { enter } from './parts'
import { useProjectPick } from './ProjectPick'
import s from './rows.module.css'

/** 오늘 일지 끝에 할 일을 적고, 되돌릴 수 있는 알림을 띄운다 */
export async function addTask(text: string, due: string): Promise<void> {
  await flushEditors()
  await api.window.saveAll()
  const undo = await api.tasks.add([{ text, due }])
  const { start } = taskParts(text)
  toast(tr('{when} 할 일로 오늘 일지에 적었습니다.', { when: `${friendlyDate(due)}${start === null ? '' : ` ${toClock(start)}`}` }), {
    label: tr('실행 취소'),
    run: () => void flushEditors().then(() => api.tasks.undoCarry(undo)).then((kept) => { if (kept.length) toast(tr('그 뒤에 오늘 일지를 고쳐서 되돌리지 않았습니다.')) }).catch(toastError)
  })
}

/** 한 줄로 할 일을 더한다. 날짜를 적지 않으면 보고 있는 날(보통 오늘)의 할 일이 된다. project는 좁혀 보는 프로젝트로, 줄에 다른 것을 적지 않으면 그 프로젝트를 적는다 */
export function AddTask({ date: viewed, project = null }: { date?: string; project?: string | null }): ReactElement {
  const date = viewed ?? localDate()
  const ai = useAiReady()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef<HTMLInputElement>(null)
  const pick = useProjectPick(box, text, setText)
  /** 이 글에서 AI로 이미 만든 것. 다시 열어도 두 번 만들지 않는다 */
  const made = useRef<{ text: string; list: AiMade[] }>({ text: '', list: [] })
  const { data: projects = [] } = useProjects()
  const read = parseQuickTask(text, localDate(), useWorkDays())
  const due = read.due ?? date
  const written = findMarks(read.text)[0]?.id
  const to = projects.find((p) => p.id === (written ?? (project && knownMarks().markFor(project) ? project : null)))
  const unsure = written ? undefined : scanMarks(read.text).find((m) => m.ids.length > 1)?.ids.length
  const named = stripMarks(read.text).trim() !== ''
  const { person, start, end, rule, shift } = taskParts(read.text)
  const plan = (): void => {
    if (made.current.text !== text) made.current = { text, list: [] }
    // 오늘은 고른 날이 아니라서 날짜 없는 것에 채우지 않는다
    openPlan({
      text: text.trim(), date: date === localDate() ? undefined : date, made: made.current.list,
      onLeft: (done) => { if (done) setText((now) => (now === text ? '' : now)) }
    })
  }
  const add = async (): Promise<void> => {
    if (!named || busy) return
    setBusy(true)
    try {
      await addTask(to && !written ? withProject(read.text, to.id) : read.text, due)
      setText('')
    } catch (e) {
      toastError(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className={s.add} style={pick.anchor} data-wide={!!to && named}>
      <Plus size={16} />
      <input ref={box} {...pick.input} value={text} aria-label={tr('할 일 추가')} placeholder={projects.length ? tr('할 일 추가 (예: 내일 14시 업체 전화 #프로젝트)') : tr('할 일 추가 (예: 내일 14시 업체 전화)')} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (pick.onKey(e)) return; if (enter(e)) void add(); else if (e.key === 'Escape') setText('') }} />
      {pick.list}
      {(named || to) && (
        <span aria-live="polite">
          {named && <b><CalendarClock size={13} />{rule && `${repeatLabel({ rule, shift })} · `}{friendlyDate(due)}{start !== null && ` ${toClock(start)}`}{end !== null && `-${toClock(end)}`}</b>}
          {to && <b><Dot color={to.color} /><i className={s.toName} title={projectLabel(to, projects)}>{projectLabel(to, projects)}</i></b>}
          {unsure && !pick.open && <b className={s.unsure} title={tr('이름이 같은 프로젝트가 {n}개입니다. 목록에서 고르세요.', { n: unsure })}>{tr('이름이 같은 프로젝트 {n}개', { n: unsure })}</b>}
          {named && person && <b>@{personLabel(person)}</b>}
        </span>
      )}
      {/* 긴 말과 여러 건은 AI가 읽는다. Enter는 지금처럼 바로 더한다. 모두 처리했을 때만 칸을 비운다 */}
      {ai && <IconButton icon={Sparkles} size="sm" label={tr('AI로 일정 만들기')} onClick={plan} />}
    </div>
  )
}
