/** 다른 앱의 자료 가져오기: 고르고 → 어느 앱의 것인지 보고 → 넣을 곳을 정한다 */
import { FileArchive, FolderOpen } from 'lucide-react'
import { useEffect, useRef, useState, type ReactElement, type ReactNode, type RefObject } from 'react'
import { type Msg, same, tr, trLater } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import type { NoteApp, NotesFound, NotesReport } from '../../../../shared/notes-in'
import { api } from '../../lib/api'
import { useProjects } from '../../lib/queries'
import { toast, toastError } from '../../lib/toast'
import { Button, Select } from '../../ui'
import { flushEditors } from '../editor'
import { ProgressBar, ReportView, useBusy, useProgress } from './parts'
import s from './settings.module.css'

const NAME: Record<NoteApp, Msg> = { obsidian: same('Obsidian'), notion: same('Notion'), logseq: same('Logseq'), joplin: same('Joplin'), evernote: same('Evernote'), markdown: trLater('Markdown 폴더') }
/** 앱마다 자료를 꺼내는 방법 */
const HOW: [NoteApp, Msg][] = [
  ['obsidian', trLater('보관함 폴더를 그대로 고릅니다.')],
  ['notion', trLater('설정의 ‘모든 워크스페이스 콘텐츠 내보내기’나 페이지의 ‘내보내기’에서 ‘Markdown 및 CSV’로 받은 ZIP을 고릅니다.')],
  ['logseq', trLater('그래프 폴더를 그대로 고릅니다.')],
  ['joplin', trLater('‘파일 → 내보내기’에서 JEX나 ‘Markdown + Front Matter’로 저장해 고릅니다.')],
  ['evernote', trLater('노트북을 ENEX로 내보내 고릅니다. 여러 개를 함께 골라도 됩니다.')],
  ['markdown', trLater('Bear, Typora처럼 Markdown 파일로 저장하는 앱의 폴더를 고릅니다.')]
]
interface Part {
  onDone: (r: NotesReport) => void
  footer: (primary: ReactNode) => ReactNode
  dropped?: string[]
  working?: RefObject<boolean>
}

export function AppsImport({ onDone, footer, dropped, working }: Part): ReactElement {
  const { data: projects } = useProjects()
  const [paths, setPaths] = useState<string[]>([])
  const [found, setFound] = useState<NotesFound | null>(null)
  const [project, setProject] = useState('folders')
  const [error, setError] = useState<string | null>(null)
  const [stopping, setStopping] = useState(false)
  const [busy, run] = useBusy()
  const progress = useProgress(busy)
  useEffect(() => { if (working) working.current = busy }, [working, busy])
  const look = (picked: string[]): Promise<void> => run(async () => {
    if (!picked.length) return
    setError(null)
    const r = await api.notesIn.inspect(picked)
    if (!r) return setError(tr('가져올 글을 찾지 못했습니다. 다른 앱이 저장한 폴더나, 내보낸 ZIP·ENEX·JEX 파일을 고르세요.'))
    setPaths(picked)
    setProject(r.folders.length ? 'folders' : '')
    setFound(r)
  })
  const first = useRef(dropped)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 놓은 것은 처음 한 번만 살펴본다
  useEffect(() => { void look(first.current ?? []).then(() => { first.current = undefined }) }, [])

  if (!found)
    return (
      <>
        <div className={s.stackSm}>
          <button type="button" className={s.choice} disabled={busy} onClick={() => void api.app.pickDirectory(tr('다른 앱의 자료가 든 폴더를 고르세요')).then((p) => look(p ? [p] : [])).catch(toastError)}>
            <FolderOpen size={18} /><span>{tr('폴더 고르기')}<small>{tr('Obsidian, Logseq, Markdown 폴더')}</small></span>
          </button>
          <button type="button" className={s.choice} disabled={busy} onClick={() => void api.app.pickFile({ title: tr('내보낸 파일을 고르세요'), extensions: ['zip', 'enex', 'jex'], multiple: true }).then(look).catch(toastError)}>
            <FileArchive size={18} /><span>{tr('파일 고르기')}<small>Notion ZIP, Evernote ENEX, Joplin JEX</small></span>
          </button>
          {busy && <p className={s.muted} role="status">{tr('자료를 살펴보는 중…')}</p>}
          {error && <p className={s.error} role="alert">{error}</p>}
          <details>
            <summary className={s.muted}>{tr('앱에서 자료를 꺼내는 방법')}</summary>
            <ul className={s.muted} style={{ margin: '8px 0 0', paddingLeft: 20, display: 'grid', gap: 6 }}>{HOW.map(([app, text]) => <li key={app}><strong>{tr(NAME[app])}</strong> {tr(text)}</li>)}</ul>
          </details>
        </div>
        {footer(null)}
      </>
    )
  return (
    <>
      <div className={s.stack}>
        <div className={s.stackSm}><strong>{tr(NAME[found.app])}</strong><span className={s.path}>{paths.join('\n')}</span></div>
        <div className={s.facts}><div><strong>{num(found.notes)}</strong><span>{tr('기록')}</span></div><div><strong>{num(found.folders.length)}</strong><span>{tr('폴더@@여럿')}</span></div></div>
        <div className={s.inline}>
          <span>{tr('넣을 프로젝트')}</span>
          <Select
            label={tr('넣을 프로젝트')} value={project} onChange={(v) => !busy && setProject(v)}
            options={[...(found.folders.length ? [{ value: 'folders', label: tr('폴더 이름대로') }] : []), { value: '', label: tr('미분류') }, ...(projects ?? []).map((p) => ({ value: p.id, label: p.name, color: p.color }))]}
          />
        </div>
        {project === 'folders' && <p className={s.muted}>{tr('맨 위 폴더나 노트북의 이름으로 프로젝트를 찾고, 없으면 만듭니다: {names}', { names: found.folders.slice(0, 6).join(', ') + (found.folders.length > 6 ? '…' : '') })}</p>}
        <p className={s.muted}>{tr('링크, 그림과 첨부, 태그, 할 일의 기한을 함께 옮깁니다. 제목과 날짜가 같은 기록이 있으면 건너뜁니다. 원본은 바꾸지 않습니다.')}</p>
        {busy && <ProgressBar progress={progress} label={tr('가져오는 중')} />}
      </div>
      {footer(busy
        ? <Button disabled={stopping} onClick={() => { setStopping(true); void api.notesIn.cancel().catch(toastError) }}>{tr('멈추기@@그만')}</Button>
        : <><Button onClick={() => setFound(null)}>{tr('뒤로')}</Button><Button variant="primary" onClick={() => void run(async () => { await flushEditors(); onDone(await api.notesIn.run(paths, project || null)) })}>{tr('가져오기')}</Button></>)}
    </>
  )
}

/** 결과. 잘못 가져왔으면 이번에 만든 기록만 한꺼번에 휴지통으로 보낸다 */
export function AppsReport({ report, onClose }: { report: NotesReport; onClose: () => void }): ReactElement {
  const [busy, run] = useBusy()
  return (
    <div className={s.stack}>
      {report.stopped && <p className={s.warn} role="status">{tr('도중에 멈췄습니다. 여기까지 가져온 기록은 남아 있고, 다시 가져오면 나머지만 들어옵니다.')}</p>}
      <ReportView report={report} />
      {report.ids.length > 0 && (
        <div>
          <Button disabled={busy} onClick={() => void run(async () => {
            await api.entries.remove(report.ids)
            toast(tr('가져온 기록 {n}개를 휴지통으로 옮겼습니다.', { n: report.ids.length }))
            onClose()
          })}>{tr('가져온 기록 모두 휴지통으로')}</Button>
        </div>
      )}
    </div>
  )
}
