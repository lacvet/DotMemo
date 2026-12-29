/** '표 가져오기' 창: 읽기 → 열 맞추기 → 만들기 → 되돌리기 */
import { FileX, FolderPlus, Lock, type LucideIcon, Plus, Sheet, TriangleAlert } from 'lucide-react'
import { type DragEvent, type ReactElement, useEffect, useMemo, useRef, useState } from 'react'
import { type Msg, tr, trLater } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import { HEAD_ROWS, TABLE_EXTS, TABLE_ROWS, type TableFile, type TableMade, type TableProblem, type TableUndone } from '../../../../shared/tables'
import { localDate } from '../../../../shared/text'
import { api } from '../../lib/api'
import { useEntries, usePropertyDefs, useProjects } from '../../lib/queries'
import { toastError } from '../../lib/toast'
import { Button, EmptyState, Segmented, Select } from '../../ui'
import { flushEditors } from '../editor'
import { Frame, ProgressBar, useProgress } from '../settings/parts'
import type { TableImportProps } from '.'
import { Done, Undone } from './Done'
import { guess, retarget, type Target } from './guess'
import { baseName, type Bad, buildPlan, columnsOf, dataRows, headRow, lineCount, type Plan, skippedAbove, wholePlan } from './plan'
import { Preview } from './Preview'
import s from './table-import.module.css'

const PROBLEM: Record<TableProblem, { icon: LucideIcon; title: Msg; how: Msg }> = {
  missing: { icon: FileX, title: trLater('파일이 있던 자리에 없습니다'), how: trLater('다른 파일을 고르세요.') },
  encrypted: { icon: Lock, title: trLater('암호를 걸었거나 예전 형식(.xls)인 파일입니다'), how: trLater('Excel에서 암호 없이 .xlsx로 저장한 다음 고르세요.') },
  unreadable: { icon: Lock, title: trLater('이 파일은 읽지 못했습니다'), how: trLater('문서 보안 프로그램이 잠갔거나 깨진 파일입니다.') },
  big: { icon: FileX, title: trLater('표가 너무 큽니다'), how: trLater('파일은 50MB, 열은 100개까지 읽을 수 있습니다.') }
}

/** 맞지 않는 칸의 자리. 다섯 개까지 적는다 */
function places(list: readonly Bad[]): { n: string; places: string } {
  const n = list.reduce((sum, b) => sum + b.refs.length, 0)
  let left = 5
  const shown = list.flatMap((b) => {
    const refs = b.refs.slice(0, left)
    left -= refs.length
    return refs.length ? [`${b.name} ${refs.join(', ')}`] : []
  })
  return { n: num(n), places: [shown.join(' · '), n > 5 ? tr('외 {n}곳@@칸', { n: num(n - 5) }) : ''].filter(Boolean).join(' ') }
}

/** 새 속성의 이름. 여섯까지 적는다. 나머지는 열 머리에서 본다 */
const some = (names: readonly string[]): string =>
  [names.slice(0, 6).join(', '), names.length > 6 ? tr('외 {n}개', { n: names.length - 6 }) : ''].filter(Boolean).join(' ')

type Read = { key: string; file?: TableFile; problem?: TableProblem }
type Phase = { at: 'edit' | 'making' } | { at: 'done'; made: TableMade; project: string } | { at: 'undone'; result: TableUndone }

export default function TableImport({ path: first, onBack, onClose, working }: TableImportProps): ReactElement {
  const [path, setPath] = useState(first)
  const [sheet, setSheet] = useState(0)
  /** 파일을 고른 횟수. 같은 파일을 고쳐 다시 골라도 다시 읽고, 고친 열은 처음으로 돌아간다 */
  const [picks, setPicks] = useState(0)
  const [read, setRead] = useState<Read | null>(null)
  const [slow, setSlow] = useState(false)
  const [mode, setMode] = useState<'rows' | 'whole'>('rows')
  const [project, setProject] = useState('')
  /** undefined면 짐작한 줄, null이면 열 이름 없음 */
  const [picked, setPicked] = useState<{ key: string; head: number | null }>()
  /** 손으로 고른 열. 차례대로 다시 적용한다 */
  const [changed, setChanged] = useState<{ key: string; picks: [number, Target][] }>()
  const [includeHidden, setIncludeHidden] = useState(false)
  const [skipSame, setSkipSame] = useState(true)
  const [phase, setPhase] = useState<Phase>({ at: 'edit' })
  const [busy, setBusy] = useState(false)
  /** 화면을 다시 그리기 전에 누른 Esc와 Ctrl+Enter도 만드는 중인지 안다 */
  const making = useRef(false)
  /** 요청을 보내기 전에 누른 취소 */
  const stopped = useRef(false)
  const progress = useProgress(phase.at === 'making' || busy)

  const source = `${picks}\n${path}\n`
  const key = `${source}${sheet}`
  useEffect(() => {
    let stale = false
    setSlow(false)
    const timer = setTimeout(() => setSlow(true), 300)
    api.tables.read(path, sheet).then(
      (got) => { if (!stale) setRead('problem' in got ? { key, problem: got.problem } : { key, file: got }) },
      (e) => { if (!stale) { setRead({ key, problem: 'unreadable' }); toastError(e) } }
    )
    return () => { stale = true; clearTimeout(timer) }
  }, [path, sheet, key])
  useEffect(() => { if (working) working.current = phase.at === 'making' || busy }, [working, phase.at, busy])

  // 같은 파일의 다른 시트를 읽는 동안에는 앞의 시트를 그대로 둔다. 화면을 비우면 고르던 단추의 초점을 잃는다
  const current = read?.key.startsWith(source) ? read : null
  const file = current?.file
  const problem = current?.problem
  const inProject = project !== '' && project !== 'none'
  const { data: projects } = useProjects()
  const { data: defs } = usePropertyDefs(inProject ? project : null)
  const { data: entries } = useEntries({ projectId: inProject ? project : null, archived: 'include' }, inProject)
  const head = !file ? null : picked?.key === key ? picked.head : headRow(file.rows, file.merges)
  const columnsKey = `${key}\n${head}`
  const makeNew = project !== 'none'
  const columns = useMemo(() => (file ? columnsOf(file, head, dataRows(file, head, false)) : []), [file, head])
  const guessed = useMemo(() => guess(columns, defs ?? [], makeNew), [columns, defs, makeNew])
  const picksNow = changed?.key === columnsKey ? changed.picks : []
  // 넣을 곳을 바꾸면 짐작은 새로 하고, 그곳에도 있는 것을 고른 열은 그대로 둔다
  const targets = picksNow.reduce((all, [i, to]) => {
    if (to.startsWith('new:') ? !makeNew : to.startsWith('prop:') && !defs?.some((d) => `prop:${d.id}` === to)) return all
    return retarget(all, columns, i, to, makeNew)
  }, guessed)
  const plan = useMemo((): Plan | null => (file && mode === 'rows' ? buildPlan({
    file, head, targets, includeHidden, skipSame, project, props: defs ?? [], existing: inProject ? (entries ?? []) : [],
    today: localDate(), newId: () => crypto.randomUUID()
  }) : null), [file, head, mode, targets, includeHidden, skipSame, project, defs, entries, inProject])

  const total = file ? dataRows(file, head, false).length : 0
  const hidden = file ? dataRows(file, head, true).length - total : 0
  const count = mode === 'rows' ? (plan?.count ?? 0) : total + (includeHidden ? hidden : 0) ? 1 : 0
  const newName = file ? baseName(file.name) : ''
  // 고른 프로젝트의 기록을 읽기 전에는 같은 기록을 가릴 수 없다
  const ready = !!file && current?.key === key && count > 0 && (!inProject || (!!entries && !!defs))

  const create = async (): Promise<void> => {
    if (!ready || making.current || phase.at !== 'edit' || !file) return
    const request = mode === 'rows' ? plan!.request : wholePlan({ file, head, includeHidden, project, today: localDate() })
    const projectName = 'name' in request.project ? request.project.name : (projects?.find((p) => p.id === project)?.name ?? '')
    making.current = true
    stopped.current = false
    setPhase({ at: 'making' })
    try {
      await flushEditors()
      const made = stopped.current ? null : await api.tables.create(request)
      setPhase(made ? { at: 'done', made, project: projectName } : { at: 'edit' })
    } catch (e) {
      toastError(e)
      setPhase({ at: 'edit' })
    } finally {
      making.current = false
    }
  }
  const undo = async (made: TableMade): Promise<void> => {
    setBusy(true)
    try {
      // 고치던 글이 저장돼야 고친 기록으로 알아본다
      await flushEditors()
      setPhase({ at: 'undone', result: await api.tables.undo(made.undo) })
    } catch (e) {
      toastError(e)
    } finally {
      setBusy(false)
    }
  }
  const pick = async (): Promise<void> => {
    try {
      const [next] = await api.app.pickFile({ title: tr('가져올 파일을 고르세요'), extensions: [...TABLE_EXTS, 'xls'] })
      if (next) take(next)
    } catch (e) {
      toastError(e)
    }
  }
  const take = (next: string): void => {
    setSheet(0)
    setPicks((n) => n + 1)
    setPath(next)
  }
  /** 고치거나 만드는 중이 아니면 놓은 표 파일로 바꾼다. 다른 파일은 받지 않는다 */
  const drop = (e: DragEvent): void => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    if (phase.at !== 'edit') return
    const next = [...e.dataTransfer.files].map((f) => api.pathForFile(f)).find((p) => [...TABLE_EXTS, 'xls'].includes(p.split('.').at(-1)!.toLowerCase()))
    if (next) take(next)
  }
  const close = (): void => {
    if (making.current) {
      stopped.current = true
      void api.tables.cancel().catch(toastError)
    } else if (!busy) onClose()
  }
  const pickButton = <Button onClick={() => void pick()}>{tr('다른 파일 고르기…')}</Button>

  if (phase.at === 'done')
    return (
      <Frame title={tr('표 가져오기')} onClose={close} width={560} flush>
        <Done made={phase.made} project={phase.project} busy={busy} onUndo={() => void undo(phase.made)} onClose={onClose} />
        {busy && <div className={s.making} style={{ paddingBottom: 20 }}><ProgressBar progress={progress} label={tr('되돌리는 중입니다.')} /></div>}
      </Frame>
    )
  if (phase.at === 'undone')
    return <Frame title={tr('표 가져오기')} onClose={close} width={560} flush><Undone result={phase.result} onClose={onClose} /></Frame>

  const drawing = phase.at === 'making'
  return (
    <Frame title={tr('표 가져오기')} onClose={close} width={860} height={720} flush>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: Ctrl+Enter만 받는다. 초점이 있는 단추보다 먼저 받아야 그 목록이 같이 열리지 않는다. 열린 목록에서 누른 것은 목록의 것이다 */}
      <div className={s.body} onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault() }} onDrop={drop} onKeyDownCapture={(e) => {
        if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || (e.target as Element).closest('[role=menu]')) return
        e.preventDefault()
        e.stopPropagation()
        void create()
      }}>
        {problem ? (
          <EmptyState bad icon={PROBLEM[problem].icon} title={tr(PROBLEM[problem].title)}>
            <p><strong className="selectable">{path.split(/[\\/]/).at(-1)}</strong><br />{tr(PROBLEM[problem].how)}</p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>{pickButton}</div>
          </EmptyState>
        ) : !file ? (
          <div className={s.wait} role="status">{slow ? tr('표를 읽는 중…') : ''}</div>
        ) : (
          <>
            <div className={s.file}>
              <Sheet size={16} />
              <div><strong>{file.name}</strong><small>{tr('{n}줄 · {c}열', { n: num(lineCount(file, head, total)), c: num(file.cols.length) })}</small></div>
              <Button disabled={drawing} onClick={() => void pick()}>{tr('다른 파일…')}</Button>
            </div>
            <div className={s.main} inert={drawing}>
              <div className={s.row}>
                <Segmented label={tr('넣는 방법')} value={mode} onChange={setMode}
                  options={[{ value: 'rows', label: tr('줄마다 기록') }, { value: 'whole', label: tr('표 하나로') }]} />
                <div className={`${s.named} ${s.end}`}>
                  <span>{tr('넣을 곳')}</span>
                  <Select label={tr('넣을 곳')} value={project} onChange={setProject} options={[
                    { value: '', label: tr('새 프로젝트 ‘{name}’', { name: newName }), icon: FolderPlus },
                    { value: 'none', label: tr('미분류') },
                    ...(projects ?? []).map((p) => ({ value: p.id, label: p.name, color: p.color }))
                  ]} />
                </div>
              </div>
              <div className={s.row}>
                {file.sheets.length > 1 && (
                  <div className={s.named}>
                    <span>{tr('시트')}</span>
                    <Select label={tr('시트')} value={String(file.at)} onChange={(v) => setSheet(Number(v))}
                      options={file.sheets.map((x, i) => ({ value: String(i), label: x.hidden ? tr('{name} (숨긴 시트)', { name: x.name }) : x.name }))} />
                  </div>
                )}
                <div className={s.named}>
                  <span>{tr('열 이름')}</span>
                  <Select label={tr('열 이름')} value={head === null ? '' : String(head)} onChange={(v) => setPicked({ key, head: v ? Number(v) : null })}
                    options={[
                      ...file.rows.filter((r) => r.r <= HEAD_ROWS).map((r) => ({ value: String(r.r), label: tr('{n}행', { n: num(r.r) }) })),
                      { value: '', label: tr('없음') }
                    ]} />
                </div>
              </div>
              {file.rows.length ? (
                <Preview file={file} head={head} bad={plan?.bad} onHead={(r) => setPicked({ key, head: r })}
                  columns={mode === 'rows' ? {
                    targets, props: defs ?? [], makeNew, inProject,
                    onTarget: (i, to) => setChanged({ key: columnsKey, picks: [...picksNow, [i, to]] })
                  } : undefined} />
              ) : (
                <div className={s.blank}>
                  <EmptyState icon={Sheet} title={tr('이 시트에는 글이 없습니다')}>{file.sheets.length > 1 && <p>{tr('다른 시트를 고르세요.')}</p>}</EmptyState>
                </div>
              )}
              {!drawing && <Notes plan={plan} file={file} above={skippedAbove(file, head)} whole={mode === 'whole'} name={newName} hidden={hidden}
                includeHidden={includeHidden} setIncludeHidden={setIncludeHidden} dated={targets.includes('entryDate')}
                skipSame={skipSame} setSkipSame={setSkipSame} />}
            </div>
            {drawing && (
              <div className={s.making}>
                <ProgressBar progress={progress} label={tr('가져오는 중')} />
                <p>{tr('취소하면 지금까지 만든 것을 되돌립니다. 만든 기록은 휴지통에 남습니다.')}</p>
              </div>
            )}
          </>
        )}
      </div>
      <div className={s.foot}>
        <Button disabled={drawing} onClick={onBack}>{tr('뒤로')}</Button>
        <Button onClick={close}>{tr('취소')}</Button>
        {!drawing && !problem && <Button variant="primary" disabled={!ready} onClick={() => void create()}>{tr('기록 {n}개 만들기', { n: num(count) })}</Button>}
      </div>
    </Frame>
  )
}

/** 표 아래의 글. 급한 것부터 적는다 */
function Notes({ plan, file, above, whole, name, hidden, includeHidden, setIncludeHidden, dated, skipSame, setSkipSame }: {
  plan: Plan | null
  file: TableFile
  /** 열 이름 위에 있어 넣지 않는 줄 */
  above: number
  whole: boolean
  name: string
  hidden: number
  includeHidden: boolean
  setIncludeHidden(v: boolean): void
  dated: boolean
  skipSame: boolean
  setSkipSame(v: boolean): void
}): ReactElement {
  const warn = (text: string): ReactElement => <p className={s.warn}><TriangleAlert size={14} />{text}</p>
  const check = (label: string, value: boolean, set: (v: boolean) => void): ReactElement =>
    <label className={s.option}><input type="checkbox" className={s.check} checked={value} onChange={(e) => set(e.target.checked)} /><span>{label}</span></label>
  return (
    <div className={s.notes}>
      {plan?.over != null && warn(tr('표가 {n}줄입니다. 한 번에 {max}줄까지 넣을 수 있어 앞의 {max}줄만 넣습니다.', { n: num(plan.over), max: num(TABLE_ROWS) }))}
      {!!plan?.emptied.length && warn(tr('맞지 않는 칸 {n}개는 비웁니다: {places}', places(plan.emptied)))}
      {!!plan?.dated.length && warn(tr('맞지 않는 칸 {n}개는 오늘 날짜로 넣습니다: {places}', places(plan.dated)))}
      {!!plan?.blankDates && warn(tr('날짜가 빈 줄 {n}개는 오늘 날짜로 넣습니다.', { n: num(plan.blankDates) }))}
      {above > 0 && warn(tr('열 이름 위의 줄 {n}개는 넣지 않습니다.', { n: num(above) }))}
      {file.noValue > 0 && warn(tr('수식 칸 {n}개에 값이 없습니다. Excel에서 열어 한 번 저장하면 값이 들어갑니다.', { n: num(file.noValue) }))}
      {!!plan?.newNames.length && <p><Plus size={14} />{tr('속성 {n}개를 새로 만듭니다: {names}', { n: plan.newNames.length, names: some(plan.newNames) })}</p>}
      {whole && <p>{tr('‘{name}’ 기록 하나에 표로 넣습니다.', { name })}</p>}
      {hidden > 0 && check(tr('숨긴 줄 {n}개도 넣기', { n: num(hidden) }), includeHidden, setIncludeHidden)}
      {!!plan?.same && check(dated ? tr('제목과 날짜가 같은 기록 {n}개는 건너뛰기', { n: num(plan.same) }) : tr('제목이 같은 기록 {n}개는 건너뛰기', { n: num(plan.same) }), skipSame, setSkipSame)}
      {!!plan?.archived && <p>{tr('같은 기록 {n}개는 보관한 기록입니다.', { n: num(plan.archived) })}</p>}
    </div>
  )
}
