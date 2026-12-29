/** 프로젝트·스마트 폴더 편집, 초안 복구 */
import { CalendarDays, Check, FileText, Smile } from 'lucide-react'
import { lazy, Suspense, useEffect, useId, useState, type ReactElement } from 'react'
import { ENTRY_PRIORITIES, ENTRY_STATUSES, PRIORITY_LABEL, PROJECT_STATUSES, PROJECT_STATUS_LABEL, STATUS_LABEL, type Draft, type Project, type SmartFolder } from '../../../../shared/types'
import { api } from '../../lib/api'
import { friendlyTime } from '../../lib/format'
import { projectLook, projectTree } from '../../lib/project-marks'
import { queryClient, useProjects, useSettings, useSmartFolders, useTemplates } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { Button, confirm, Dialog, Field, Input, Select, type Option } from '../../ui'
import { CarryDialog, type MeetingCarry } from './CarryOver'
import { openEntry, openRoute, saveProject, titleOf } from './actions'
import { DateField } from './DateField'
import { IconPicker } from './IconPicker'
import { COLORS } from './menus'
import { MarkIcon } from './route'
import { Palette } from './Palette'
import { useShell } from './state'
import { cleanTag } from './input'
import { canNest } from './tree'
import { NameNote } from './NameNote'
import s from './shell.module.css'
import { tr, trLater } from '../../../../shared/i18n'

const MergeDialog = lazy(() => import('./MergeEntries').then((m) => ({ default: m.MergeDialog })))
const ReplaceAllDialog = lazy(() => import('./ReplaceAll').then((m) => ({ default: m.ReplaceAllDialog })))

export function ShellDialogs(): ReactElement | null {
  const dialog = useUi((x) => x.dialog)
  const close = useUi((x) => x.closeDialog)
  if (dialog?.name === 'palette' || dialog?.name === 'switcher' || dialog?.name === 'search') return <Palette key={dialog.name} name={dialog.name} arg={dialog.arg} />
  if (dialog?.name === 'carry') return <CarryDialog arg={dialog.arg as MeetingCarry | undefined} onClose={close} />
  if (dialog?.name === 'replaceAll') return <Suspense><ReplaceAllDialog arg={dialog.arg} onClose={close} /></Suspense>
  if (dialog?.name === 'merge') return <Suspense><MergeDialog arg={dialog.arg} onClose={close} /></Suspense>
  if (dialog?.name === 'project') return <ProjectDialog arg={dialog.arg} onClose={close} />
  if (dialog?.name === 'smartFolder') return <SmartFolderDialog arg={dialog.arg} onClose={close} />
  return null
}
/** showDialog의 인자는 id 문자열이거나 객체다 */
const objectArg = (arg: unknown): Record<string, unknown> => (typeof arg === 'string' ? { id: arg } : arg && typeof arg === 'object' ? (arg as Record<string, unknown>) : {})

// ── 프로젝트 ──
function ProjectDialog({ arg, onClose }: { arg: unknown; onClose: () => void }): ReactElement | null {
  const { data: projects } = useProjects()
  if (!projects) return null
  const { id, parentId } = objectArg(arg) as { id?: string; parentId?: string }
  const project = projects.find((p) => p.id === id) ?? null
  return <ProjectForm key={project?.id ?? 'new'} project={project} projects={projects} parentId={project ? project.parentId : (parentId ?? null)} onClose={onClose} />
}
function ProjectForm({ project, projects, parentId, onClose }: { project: Project | null; projects: Project[]; parentId: string | null; onClose: () => void }): ReactElement {
  const { data: templates = [] } = useTemplates()
  const all = useSettings()['v5_default_template']
  const shared = templates.find((t) => t.id === all)?.name
  const [name, setName] = useState(project?.name ?? '')
  const [icon, setIcon] = useState(project?.icon ?? null)
  const [color, setColor] = useState(project?.color ?? COLORS[projects.length % COLORS.length]!.value)
  const [parent, setParent] = useState(parentId ?? '')
  const [status, setStatus] = useState(project?.status ?? 'active')
  const [template, setTemplate] = useState(project?.defaultTemplateId ?? '')
  const [busy, setBusy] = useState(false)
  const noteId = useId()
  const rows = projectTree(projects, (p) => p.status !== 'archive' && canNest(projects, project?.id ?? null, p.id))
  const parents: Option[] = [{ value: '', label: tr('최상위') }, ...rows.map((x) => ({ value: x.project.id, ...projectLook(x) }))]
  const known = COLORS.some((c) => c.value.toLowerCase() === color.toLowerCase())
  const submit = async (): Promise<void> => {
    if (!name.trim() || busy) return
    setBusy(true)
    try {
      const saved = await saveProject(project, { name: name.trim(), icon, color, parentId: parent || null, status, defaultTemplateId: template || null })
      if (parent) useShell.getState().toggle(`project:${parent}`, true)
      onClose()
      if (!project) openRoute({ type: 'collection', scope: `project:${saved.id}` })
    } catch (e) {
      setBusy(false)
      toastError(e)
    }
  }
  return (
    <Dialog
      title={project ? tr('프로젝트 편집') : tr('새 프로젝트')}
      width={440}
      onClose={onClose}
      footer={<><Button onClick={onClose}>{tr('취소')}</Button><Button type="submit" form="project-form" variant="primary" disabled={!name.trim() || busy}>{project ? tr('저장') : tr('만들기')}</Button></>}
    >
      <form id="project-form" className={s.form} onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <div className={s.nameRow}>
          <IconPicker value={icon} onPick={setIcon} trigger={<button type="button" className={s.iconButton} aria-label={tr('프로젝트 아이콘')}>{icon ?? <Smile size={16} />}</button>} />
          <Input autoFocus value={name} placeholder={tr('프로젝트 이름')} aria-label={tr('프로젝트 이름')} aria-describedby={noteId} onChange={(e) => setName(e.target.value)} />
        </div>
        <NameNote id={noteId} projectId={project?.id ?? null} name={name} parentId={parent || null} />
        <div className={s.swatches} role="radiogroup" aria-label={tr('색')}>
          {[...COLORS, ...(known ? [] : [{ value: color, label: trLater('기존 색') }])].map((c) => {
            const on = c.value.toLowerCase() === color.toLowerCase()
            // biome-ignore lint/a11y/useSemanticElements: 색 견본 모양의 선택 단추
            return <button key={c.value} type="button" role="radio" aria-checked={on} aria-label={tr(c.label)} title={tr(c.label)} className={s.swatch} style={{ '--c': c.value } as React.CSSProperties} onClick={() => setColor(c.value)}>{on && <Check size={13} />}</button>
          })}
        </div>
        <div className={s.pair}>
          <Field label={tr('상위 프로젝트')}><Select className={s.wide} label={tr('상위 프로젝트')} value={parent} options={parents} onChange={setParent} /></Field>
          <Field label={tr('상태')}><Select className={s.wide} label={tr('상태')} value={status} options={PROJECT_STATUSES.map((v) => ({ value: v, label: tr(PROJECT_STATUS_LABEL[v]) }))} onChange={setStatus} /></Field>
        </div>
        <Field label={tr('기본 템플릿')} hint={tr('이 프로젝트에서 새 기록을 만들면 본문에 채웁니다.')}>
          <Select className={s.wide} label={tr('기본 템플릿')} value={template} options={[{ value: '', label: shared ? tr('새 기록과 같게 ({shared})', { shared }) : tr('없음') }, ...templates.map((t) => ({ value: t.id, label: t.name }))]} onChange={setTemplate} />
        </Field>
      </form>
    </Dialog>
  )
}

// ── 스마트 폴더 ──
function SmartFolderDialog({ arg, onClose }: { arg: unknown; onClose: () => void }): ReactElement | null {
  const { data: folders } = useSmartFolders()
  const { data: projects } = useProjects()
  if (!folders || !projects) return null
  const given = objectArg(arg) as Partial<SmartFolder>
  const folder = folders.find((f) => f.id === given.id) ?? null
  return <SmartFolderForm key={folder?.id ?? 'new'} folder={folder} initial={folder ?? given} projects={projects} order={folders.length} onClose={onClose} />
}
const pickKey = <K extends string>(keys: readonly K[], v: string | null | undefined): K | '' => keys.find((k) => k.toLowerCase() === v?.toLowerCase()) ?? ''
function SmartFolderForm({ folder, initial, projects, order, onClose }: { folder: SmartFolder | null; initial: Partial<SmartFolder>; projects: Project[]; order: number; onClose: () => void }): ReactElement {
  const [name, setName] = useState(initial.name ?? '')
  // 구버전은 이름으로, 다른 값은 id로 저장돼 있을 수 있다
  const [project, setProject] = useState(projects.find((p) => p.name === initial.filterProject || p.id === initial.filterProject)?.name ?? '')
  const [status, setStatus] = useState(pickKey(ENTRY_STATUSES, initial.filterStatus))
  const [priority, setPriority] = useState(pickKey(ENTRY_PRIORITIES, initial.filterPriority))
  const [tags, setTags] = useState(initial.filterTags ?? '')
  const [from, setFrom] = useState(initial.filterDateFrom?.slice(0, 10) ?? null)
  const [to, setTo] = useState(initial.filterDateTo?.slice(0, 10) ?? null)
  const [keyword, setKeyword] = useState(initial.filterKeyword ?? '')
  const wrong = !!from && !!to && from > to
  const submit = async (): Promise<void> => {
    if (!name.trim() || wrong) return
    try {
      const saved = await api.smartFolders.save({
        id: folder?.id, name: name.trim(), sortOrder: folder?.sortOrder ?? order, filterProject: project || null, filterStatus: status || null, filterPriority: priority || null,
        filterTags: tags.split(',').map(cleanTag).filter(Boolean).join(',') || null, filterDateFrom: from, filterDateTo: to, filterKeyword: keyword.trim() || null
      })
      // 조건이 바뀌면 목록도 다시 읽어야 한다
      await queryClient.invalidateQueries({ queryKey: ['smartEntries', saved.id] })
      onClose()
      openRoute({ type: 'collection', scope: `smart:${saved.id}` })
    } catch (e) {
      toastError(e)
    }
  }
  return (
    <Dialog
      title={folder ? tr('스마트 폴더 편집') : tr('새 스마트 폴더')}
      width={460}
      onClose={onClose}
      footer={<><Button onClick={onClose}>{tr('취소')}</Button><Button type="submit" form="smart-form" variant="primary" disabled={!name.trim() || wrong}>{folder ? tr('저장') : tr('만들기')}</Button></>}
    >
      <form id="smart-form" className={s.form} onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <Field label={tr('이름')}><Input autoFocus value={name} placeholder={tr('예: 대기 중인 업무')} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={tr('프로젝트')}><Select className={s.wide} label={tr('프로젝트')} value={project} options={[{ value: '', label: tr('모든 프로젝트') }, ...projects.map((p) => ({ value: p.name, label: p.name }))]} onChange={setProject} /></Field>
        <div className={s.pair}>
          <Field label={tr('상태')}><Select className={s.wide} label={tr('상태')} value={status} options={[{ value: '' as const, label: tr('모든 상태') }, ...ENTRY_STATUSES.map((v) => ({ value: v, label: tr(STATUS_LABEL[v]) }))]} onChange={setStatus} /></Field>
          <Field label={tr('우선순위')}><Select className={s.wide} label={tr('우선순위')} value={priority} options={[{ value: '' as const, label: tr('모든 우선순위') }, ...ENTRY_PRIORITIES.map((v) => ({ value: v, label: tr(PRIORITY_LABEL[v]) }))]} onChange={setPriority} /></Field>
        </div>
        <Field label={tr('태그')} hint={tr('쉼표로 여러 개를 쓰면 하나라도 붙은 기록을 모읍니다.')}><Input value={tags} placeholder={tr('업무, 회의')} onChange={(e) => setTags(e.target.value)} /></Field>
        <div className={s.pair}>
          <Field label={tr('시작 날짜')}><DateField clearable value={from} onChange={setFrom} trigger={<button type="button" className={s.dateField}>{from ?? tr('제한 없음')}<CalendarDays size={14} /></button>} /></Field>
          <Field label={tr('끝 날짜')}><DateField clearable value={to} onChange={setTo} trigger={<button type="button" className={s.dateField}>{to ?? tr('제한 없음')}<CalendarDays size={14} /></button>} /></Field>
        </div>
        {wrong && <p className={s.preview} role="alert">{tr('시작 날짜가 끝 날짜보다 늦습니다.')}</p>}
        <Field label={tr('검색어')} hint={tr('제목이나 본문에 들어 있는 낱말')}><Input value={keyword} onChange={(e) => setKeyword(e.target.value)} /></Field>
      </form>
    </Dialog>
  )
}

// ── 초안 복구 ──
export function DraftDialog({ drafts, onChange, onClose }: { drafts: Draft[]; onChange: (left: Draft[]) => void; onClose: () => void }): ReactElement {
  useEffect(() => { if (!drafts.length) onClose() }, [drafts.length, onClose])
  const drop = (ids: string[]): void => onChange(drafts.filter((d) => !ids.includes(d.entryId)))
  const recover = async (list: Draft[]): Promise<void> => {
    for (const d of list) {
      // 지금 내용도 버전으로 남겨 두면 잘못 복구해도 되돌릴 수 있다
      await api.snapshots.create(d.entryId)
      // 알림을 보기 전에 이 기록을 이어 썼으면 저장된 초안이 이미 바뀌었다. 그래서 화면에 보인 글을 되살린다
      await api.entries.update(d.entryId, { title: d.title, content: d.content })
      await api.drafts.clear(d.entryId)
    }
    drop(list.map((d) => d.entryId))
    toast(list.length > 1 ? tr('기록 {n}개를 복구했습니다. 이전 내용은 버전 기록에 있습니다.', { n: list.length }) : tr('복구했습니다. 이전 내용은 버전 기록에 있습니다.'))
    if (list.length === 1) openEntry(list[0]!.entryId)
  }
  const discard = async (list: Draft[]): Promise<void> => {
    const many = list.length > 1
    if (!(await confirm({ title: many ? tr('초안 {n}개를 버릴까요?', { n: list.length }) : tr('이 초안을 버릴까요?'), message: tr('저장된 기록은 그대로 두고 저장하지 못한 내용만 지웁니다. 되돌릴 수 없습니다.'), confirmLabel: tr('버리기'), danger: true }))) return
    for (const d of list) await api.drafts.clear(d.entryId)
    drop(list.map((d) => d.entryId))
  }
  const run = (p: Promise<void>): void => void p.catch(toastError)
  return (
    <Dialog title={tr('저장하지 못한 내용')} width={520} onClose={onClose} footer={drafts.length > 1 && <><Button variant="ghost" onClick={() => run(discard(drafts))}>{tr('모두 버리기')}</Button><Button variant="primary" onClick={() => run(recover(drafts))}>{tr('모두 복구')}</Button></>}>
      {drafts.map((d) => (
        <article key={d.entryId} className={s.draft}>
          <div className={s.draftHead}>
            <MarkIcon mark={{ icon: FileText }} />
            <strong className="truncate">{titleOf(d.title || d.entryTitle)}</strong>
            <time>{friendlyTime(d.savedAt)}</time>
          </div>
          <p>{d.content.replace(/\s+/g, ' ').slice(0, 240) || tr('빈 내용')}</p>
          <div className={s.nameRow}><Button size="sm" onClick={() => run(recover([d]))}>{tr('복구')}</Button><Button size="sm" variant="ghost" onClick={() => run(discard([d]))}>{tr('버리기')}</Button></div>
        </article>
      ))}
    </Dialog>
  )
}
