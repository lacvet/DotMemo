/** 예전 이름 S-Notion의 데이터와 문서 파일 가져오기, 첫 실행 안내 */
import { useQuery } from '@tanstack/react-query'
import { Archive, ChartNoAxesColumn, Database, FileText, Folder, FolderOpen, ListTodo, PenLine, Search } from 'lucide-react'
import { useEffect, useRef, useState, type ReactElement, type ReactNode, type RefObject } from 'react'
import type { NotesReport } from '../../../../shared/notes-in'
import { api, type ImportReport, type LegacySource } from '../../lib/api'
import { firstNames, friendlyTime } from '../../lib/format'
import { useProjects, useSettings } from '../../lib/queries'
import { shortcutOf } from '../../../../shared/commands'
import { toastError } from '../../lib/toast'
import { Button, confirm, Kbd, Select, Switch } from '../../ui'
import { flushEditors } from '../editor'
import { LastImport, TableImport } from '../table-import'
import { withPassword } from './BackupPassword'
import { AppsImport, AppsReport } from './ImportApps'
import { DOC_TYPES, sortDropped, splitDocs, type Dropped } from './import-drop'
import { MovingGuide } from './MovingGuide'
import { Frame, ProgressBar, ReportView, Segmented, useBusy, useProgress, type Close } from './parts'
import s from './settings.module.css'
import { type Msg, tr, trLater } from '../../../../shared/i18n'
import { trRich } from '../../lib/rich'
import { num } from '../../../../shared/i18n/dates'

const KIND: Record<LegacySource['kind'], { label: Msg; icon: typeof Folder }> = {
  'data-folder': { label: trLater('DotMemo 데이터 폴더'), icon: Folder }, 'backup-zip': { label: trLater('백업 파일'), icon: Archive }, 'database-file': { label: trLater('데이터베이스 파일'), icon: Database }
}
const summary = (x: LegacySource): string => [
  tr('기록 {n}개', { n: num(x.entries) }), tr('프로젝트 {n}개', { n: num(x.projects) }), tr('첨부 {n}개', { n: num(x.attachments) }),
  x.lastUpdatedAt && tr('마지막 수정 {friendlyTime}', { friendlyTime: friendlyTime(x.lastUpdatedAt) })
].filter(Boolean).join(' · ')

interface Part {
  onDone: (r: ImportReport) => void
  footer: (primary: ReactNode) => ReactNode
  dropped?: Dropped
  /** DotMemo의 자료가 아니다. 다른 앱의 것인지 살펴본다 */
  onOther?: (path: string) => void
  /** 가져오는 동안 true. 그때 놓은 파일은 받지 않는다 */
  working?: RefObject<boolean>
}
/** 가져올 곳을 고르고 → 미리 보고 → 결과를 보여 준다 */
function LegacyImport({ onDone, footer, dropped, working, onOther }: Part): ReactElement {
  const { data: found, isLoading } = useQuery({ queryKey: ['legacySources'], queryFn: () => api.legacy.detect(), staleTime: 0 })
  const [source, setSource] = useState<LegacySource | null>(null)
  const [password, setPassword] = useState<string | undefined>()
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [error, setError] = useState<string | null>(null)
  const [busy, run] = useBusy()
  const progress = useProgress(busy)

  const inspect = (path: string | null | undefined): Promise<void> =>
    run(async () => {
      if (!path) return
      setError(null)
      const r = await withPassword(path.split(/[\\/]/).at(-1)!, (p) => api.legacy.inspect(path, p))
      if (!r) return
      setPassword(r.password)
      if (r.value) setSource(r.value)
      else if (onOther && /\.zip$|^[^.]*$/i.test(path.split(/[\\/]/).at(-1)!)) onOther(path)
      else setError(tr('DotMemo 데이터를 찾지 못했습니다. snotion.db가 있는 폴더나 백업 ZIP 파일을 고르세요.'))
    })
  const first = useRef(dropped?.data)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 놓은 것은 처음 한 번만 살펴본다
  useEffect(() => { void inspect(first.current).then(() => { first.current = null }) }, [])
  useWorking(working, busy)
  const start = (): Promise<void> =>
    run(async () => {
      if (mode === 'replace' && !(await confirm({ title: tr('지금 기록을 모두 바꿀까요?'), message: tr('이 앱의 기록이 가져온 데이터로 모두 바뀝니다. 바꾸기 전에 지금 상태를 안전 백업으로 남깁니다.'), confirmLabel: tr('모두 바꾸기'), danger: true }))) return
      await flushEditors()
      onDone(await api.legacy.import(source!.path, mode, password))
    })

  if (!source)
    return (
      <>
        <div className={s.stackSm}>
          {isLoading && <p className={s.muted}>{tr('이 컴퓨터에서 기존 데이터를 찾는 중…')}</p>}
          {found?.map((x) => {
            const Icon = KIND[x.kind].icon
            return <button key={x.path} type="button" className={s.choice} onClick={() => setSource(x)}><Icon size={18} /><span>{tr(KIND[x.kind].label)}<small>{summary(x)}</small><small>{x.path}</small></span></button>
          })}
          <button type="button" className={s.choice} disabled={busy} onClick={() => void api.app.pickDirectory(tr('snotion.db가 있는 폴더를 고르세요')).then(inspect).catch(toastError)}><FolderOpen size={18} /><span>{trRich('폴더에서 고르기<small>Windows에서는 보통 %AppData%\\SNotion입니다. 다른 컴퓨터에서 복사한 폴더도 됩니다.</small>', { small: (x) => <small>{x}</small> })}</span></button>
          <button type="button" className={s.choice} disabled={busy} onClick={() => void api.app.pickFile({ title: tr('백업 파일이나 snotion.db를 고르세요'), extensions: ['zip', 'db', '001', 'part001', 'manifest', 'snbackup'] }).then((p) => inspect(p[0])).catch(toastError)}><Archive size={18} /><span>{trRich('파일에서 고르기<small>백업 파일 또는 snotion.db</small>', { small: (x) => <small>{x}</small> })}</span></button>
          {error && <p className={s.error} role="alert">{error}</p>}
        </div>
        {footer(null)}
      </>
    )
  return (
    <>
      <div className={s.stack}>
        <div className={s.stackSm}><strong>{tr(KIND[source.kind].label)}</strong><span className={s.path}>{source.path}</span></div>
        <div className={s.facts}>
          {([[tr('기록'), source.entries], [tr('프로젝트@@여럿'), source.projects], [tr('태그'), source.tags], [tr('첨부'), source.attachments]] as const).map(([k, v]) => <div key={k}><strong>{num(v)}</strong><span>{k}</span></div>)}
        </div>
        {source.lastUpdatedAt && <p className={s.muted}>{tr('마지막 수정 {friendlyTime}', { friendlyTime: friendlyTime(source.lastUpdatedAt) })}</p>}
        <div className={s.stackSm} role="radiogroup" aria-label={tr('가져오는 방법')}>
          {([['merge', tr('합치기'), tr('지금 기록은 그대로 두고 없는 기록만 추가합니다.')], ['replace', tr('모두 바꾸기'), tr('지금 기록을 가져온 데이터로 바꿉니다. 바꾸기 전에 안전 백업을 만듭니다.')]] as const).map(([v, label, desc]) => (
            // biome-ignore lint/a11y/useSemanticElements: 설명이 붙은 선택지
            <button key={v} type="button" role="radio" aria-checked={mode === v} className={s.choice} onClick={() => setMode(v)}><span>{label}<small>{desc}</small></span></button>
          ))}
        </div>
        {source.hasLock && <p className={s.muted}>{tr('이 데이터에는 앱 잠금이 설정되어 있습니다. 모두 바꾸면 기존 비밀번호로 잠금을 풀어야 합니다.')}</p>}
        <p className={s.muted}>{tr('원본 파일은 바꾸지 않습니다.')}</p>
        {busy && <ProgressBar progress={progress} label={tr('가져오는 중')} />}
      </div>
      {footer(<><Button disabled={busy} onClick={() => setSource(null)}>{tr('뒤로')}</Button><Button variant="primary" disabled={busy} onClick={() => void start()}>{tr('가져오기')}</Button></>)}
    </>
  )
}

function FileImport({ onDone, footer, dropped, working, onTable }: Part & { onTable: (path: string) => void }): ReactElement {
  const { data: projects } = useProjects()
  const [{ docs: paths, books }, setDocs] = useState(() => splitDocs(dropped?.docs ?? []))
  const [project, setProject] = useState('')
  const [busy, run] = useBusy()
  const progress = useProgress(busy)
  useWorking(working, busy)
  const pick = (): Promise<void> => run(async () => {
    const picked = await api.app.pickFile({ title: tr('가져올 파일을 고르세요'), extensions: DOC_TYPES, multiple: true })
    if (!picked.length) return
    const next = splitDocs(picked)
    if (next.table) onTable(next.table)
    else setDocs(next)
  })
  return (
    <>
      <div className={s.stack}>
        <button type="button" className={s.choice} disabled={busy} onClick={() => void pick()}><FileText size={18} /><span>{paths.length ? tr('파일 {n}개를 골랐습니다', { n: paths.length }) : tr('파일 고르기')}<small>{paths.length ? firstNames(paths.map((p) => p.split(/[\\/]/).at(-1)!)) : tr('Excel, CSV, Markdown, 텍스트, HTML 파일을 고를 수 있습니다. Excel은 한 번에 하나입니다.')}</small></span></button>
        {books > 0 && <p className={s.muted} role="status">{tr('Excel 파일은 하나씩 가져옵니다. {n}개는 뺐습니다.', { n: books })}</p>}
        {!!dropped?.skipped && <p className={s.muted}>{tr('가져올 수 없는 파일 {skipped}개는 뺐습니다.', { skipped: dropped.skipped })}</p>}
        <div className={s.inline}><span>{tr('넣을 프로젝트')}</span><Select label={tr('넣을 프로젝트')} value={project} options={[{ value: '', label: tr('미분류') }, ...(projects ?? []).map((p) => ({ value: p.id, label: p.name, color: p.color }))]} onChange={setProject} /></div>
        {busy && paths.length > 0 && <ProgressBar progress={progress} label={tr('가져오는 중')} />}
        <LastImport />
      </div>
      {footer(<Button variant="primary" disabled={busy || !paths.length} onClick={() => void run(async () => onDone(await api.exporter.importFiles(paths, project || null)))}>{tr('가져오기')}</Button>)}
    </>
  )
}

function useWorking(ref: RefObject<boolean> | undefined, busy: boolean): void {
  useEffect(() => { if (ref) ref.current = busy }, [ref, busy])
}

export function ImportDialog({ onClose, initial }: Close & { initial?: string }): ReactElement {
  const [tab, setTab] = useState<'legacy' | 'files' | 'apps'>(initial === 'files' || initial === 'apps' ? initial : 'legacy')
  const [apps, setApps] = useState<NotesReport | null>(null)
  const [report, setReport] = useState<ImportReport | null>(null)
  const [over, setOver] = useState(false)
  const [drop, setDrop] = useState<{ n: number; it: Dropped } | null>(null)
  const [table, setTable] = useState<string | null>(null)
  const working = useRef(false)
  const footer = (primary: ReactNode): ReactNode => primary && <div className={s.inline} style={{ justifyContent: 'flex-end', paddingTop: 20 }}>{primary}</div>
  if (report) return <Frame title={tr('가져왔습니다')} onClose={onClose} width={560} footer={<Button variant="primary" onClick={onClose}>{tr('확인')}</Button>}><ReportView report={report} /></Frame>
  if (apps) return <Frame title={tr('가져왔습니다')} onClose={onClose} width={560} footer={<Button variant="primary" onClick={onClose}>{tr('확인')}</Button>}><AppsReport report={apps} onClose={onClose} /></Frame>
  if (table) return <TableImport path={table} working={working} onClose={onClose} onBack={() => { setTable(null); setDrop(null); setTab('files') }} />
  return (
    <Frame title={tr('가져오기')} onClose={onClose} width={560}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: 끌어 놓기 영역. 키보드로는 고르는 단추를 쓴다 */}
      <div
        className={s.drop}
        data-over={over}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files') && !working.current) { e.preventDefault(); setOver(true) } }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) }}
        onDrop={(e) => {
          setOver(false)
          const list = [...e.dataTransfer.files].map((f) => api.pathForFile(f)).filter(Boolean)
          if (!list.length || working.current) return
          e.preventDefault()
          const next = sortDropped(list)
          setTab(next.apps ? 'apps' : next.docs.length ? 'files' : 'legacy')
          const only = splitDocs(next.docs).table
          if (only) return setTable(only)
          setDrop({ n: (drop?.n ?? 0) + 1, it: next })
        }}
      >
        <Segmented label={tr('가져올 종류')} value={tab} options={[{ value: 'legacy', label: tr('DotMemo 데이터') }, { value: 'apps', label: tr('다른 앱') }, { value: 'files', label: tr('문서 파일') }]} onChange={(v) => { setTab(v); setDrop(null) }} />
        <p className={s.dropHint}>{tr('파일이나 폴더를 이 창에 끌어 놓아도 됩니다.')}</p>
        {tab === 'apps' ? <AppsImport key={drop?.n} dropped={drop?.it.apps} working={working} onDone={setApps} footer={footer} />
          : tab === 'legacy' ? <LegacyImport key={drop?.n} dropped={drop?.it} working={working} onDone={setReport} footer={footer} onOther={(path) => { setTab('apps'); setDrop({ n: (drop?.n ?? 0) + 1, it: { docs: [], data: null, skipped: 0, apps: [path] } }) }} /> : <FileImport key={drop?.n} dropped={drop?.it} working={working} onDone={setReport} footer={footer} onTable={setTable} />}
      </div>
    </Frame>
  )
}

/** 첫 실행 안내. 건너뛰어도 설정에서 다시 할 수 있는 것만 묻는다 */
export function Onboarding({ onClose }: Close): ReactElement {
  const settings = useSettings()
  const [step, setStep] = useState<'start' | 'import' | 'done'>('start')
  const [report, setReport] = useState<ImportReport | null>(null)
  const [backup, setBackup] = useState(true)
  /** 예전 데이터를 가져온 사람의 설정은 바꾸지 않는다 */
  const finish = (): void => {
    if (!report) void api.settings.setMany(backup ? { auto_backup_enabled: 'true' } : { v5_backup_hint_closed: 'true' }).catch(toastError)
    onClose()
  }
  const footer = (primary: ReactNode): ReactNode => <div className={s.inline} style={{ justifyContent: 'flex-end', paddingTop: 20 }}>{primary ?? <Button onClick={() => setStep('start')}>{tr('뒤로')}</Button>}</div>
  if (step === 'start')
    return (
      <Frame title={tr('DotMemo 시작하기')} onClose={onClose} width={520}>
        <div className={s.stack}>
          <p className={s.muted}>{tr('기록은 이 컴퓨터에만 저장되고 인터넷으로 나가지 않습니다.')}</p>
          <div className={s.stackSm}>
            <button type="button" className={s.choice} onClick={() => setStep('done')}><PenLine size={18} /><span>{trRich('새로 시작<small>빈 수첩에서 시작합니다.</small>', { small: (x) => <small>{x}</small> })}</span></button>
            <button type="button" className={s.choice} onClick={() => setStep('import')}><Archive size={18} /><span>{trRich('기존 데이터 가져오기<small>S-Notion(예전 이름)의 폴더나 백업 파일이 있으면 고르세요.</small>', { small: (x) => <small>{x}</small> })}</span></button>
          </div>
        </div>
      </Frame>
    )
  if (step === 'import')
    return (
      <Frame title={tr('기존 데이터 가져오기')} onClose={onClose} width={560}>
        <LegacyImport onDone={(r) => { setReport(r); setStep('done') }} footer={footer} />
      </Frame>
    )
  const tips = [
    { icon: PenLine, text: tr('새 기록을 만듭니다'), key: 'new_entry' },
    { icon: Search, text: tr('제목이나 본문에 있는 말로 찾습니다'), key: 'quick_switcher' },
    { icon: ListTodo, text: tr('일지에 ‘[] 내일 14시 업체 전화 >’라고 적고 Enter를 누르면 할 일 화면과 달력에 모입니다. 줄에 ‘#프로젝트 이름’을 적으면 그 프로젝트에도 모입니다') },
    { icon: ChartNoAxesColumn, text: tr('한 주가 끝나면 끝낸 일과 정한 것을 모은 보고서 초안이 만들어져 있습니다') }
  ]
  return (
    <Frame title={report ? tr('가져왔습니다') : tr('준비되었습니다')} onClose={onClose} width={520} footer={<><MovingGuide /><Button variant="primary" autoFocus onClick={finish}>{tr('시작하기')}</Button></>}>
      <div className={s.stack}>
        {report && <ReportView report={report} />}
        <div>
          {tips.map((x) => <div key={x.text} className={s.line}><x.icon size={16} className={s.tipIcon} /><span className={s.grow}>{x.text}</span>{x.key && <Kbd>{shortcutOf(x.key, settings)}</Kbd>}</div>)}
        </div>
        {!report && (
          <div className={s.inline}>
            <span className={s.grow}>{trRich('자동 백업<small>하루에 한 번 기록과 첨부를 데이터 폴더에 저장합니다. 최근 7개를 남기며, 설정의 ‘백업’에서 바꿀 수 있습니다.</small>', { small: (x) => <small className={s.muted} style={{ display: 'block' }}>{x}</small> })}</span>
            <Switch label={tr('자동 백업')} checked={backup} onChange={setBackup} />
          </div>
        )}
      </div>
    </Frame>
  )
}
