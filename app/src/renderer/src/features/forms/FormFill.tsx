/** '회사 양식에 채우기' 창: 처음 화면 → 양식 읽기 → 빈칸 확인 → 저장 */
import { Braces, ChevronDown, CircleDashed, ExternalLink, FileText } from 'lucide-react'
import { type ReactElement, useEffect, useMemo, useRef, useState } from 'react'
import type { FormInfo, FormPick, FormProblem, SampleKind } from '../../../../shared/form/types'
import { type FormSource, formSources, formValues } from '../../../../shared/form/values'
import { tr } from '../../../../shared/i18n'
import { api } from '../../lib/api'
import { toast, toastError } from '../../lib/toast'
import { Button, confirm, IconButton, Menu, type MenuItem, Popover } from '../../ui'
import { checkText } from '../privacy'
import { Frame } from '../settings/parts'
import { BlankRow } from './BlankRow'
import { FirstScreen } from './FirstScreen'
import s from './forms.module.css'
import type { FormAsk } from '.'
import { NameList } from './NameList'
import { Problem } from './Problem'
import { loadSource } from './source'
import { fileName, isEmpty, keepRecent, linesOf, type Line, outgoing, payload, readRecent, type Recent, saveRecent } from './state'

/** path: 고른 양식. info도 problem도 없으면 읽는 중이다 */
interface View { path: string; info?: FormInfo; problem?: FormProblem }

export default function FormFill({ ask, onClose }: { ask: FormAsk; onClose: () => void }): ReactElement {
  const [source, setSource] = useState<FormSource | null>(null)
  const [recent, setRecent] = useState<Recent[] | null>(null)
  const [view, setView] = useState<View | null>(null)
  const [picks, setPicks] = useState<Record<string, FormPick>>({})
  /** 이 창을 열 때 기억하고 있던 직접 적은 글 */
  const [stored, setStored] = useState<Record<string, FormPick>>({})
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [sample, setSample] = useState(false)
  const [banner, setBanner] = useState<'busy' | 'same' | null>(null)
  const [saving, setSaving] = useState(false)
  const rows = useRef<HTMLDivElement>(null)
  const saveButton = useRef<HTMLSpanElement>(null)
  const latest = useRef<Recent[]>([])
  const report = 'report' in ask
  const entryId = 'entryId' in ask ? ask.entryId : undefined

  const remember = (path: string, next: Record<string, FormPick>): void => {
    latest.current = keepRecent(latest.current, path, next)
    setRecent(latest.current)
    void saveRecent(latest.current).catch(toastError)
  }
  /** carry: 옮겨져 없던 양식에 정해 둔 것 */
  const open = async (path: string, carry?: Record<string, FormPick>): Promise<void> => {
    setView({ path })
    setEdits({})
    setBanner(null)
    // 이 앱이 고른 적이 없는 경로(옮겼거나 목록을 잃었다)는 없는 것으로 본다
    const got = await api.forms.inspect(path).catch(() => ({ problem: 'missing' as const }))
    const kept = latest.current.find((r) => r.path === path)?.picks ?? carry ?? {}
    setPicks(kept)
    setStored(kept)
    if ('problem' in got) return setView({ path, problem: got.problem })
    setView({ path, info: got })
    remember(path, kept)
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: 창을 열 때 한 번
  useEffect(() => {
    loadSource(ask).then(setSource, (e) => { toastError(e); onClose() })
    api.settings.all().then((all) => {
      latest.current = readRecent(all['v5_forms'])
      setRecent(latest.current)
      if (latest.current[0]) void open(latest.current[0].path)
    }, toastError)
  }, [])

  // Word에서 고쳐 저장하고 돌아오면 다시 읽는다. 직접 적은 글은 지킨다
  useEffect(() => {
    const info = view?.info
    if (!info) return
    const again = (): void => void api.forms.inspect(info.path).then((got) => {
      if ('problem' in got) setView({ path: info.path, problem: got.problem })
      else if (got.modified !== info.modified) setView({ path: info.path, info: got })
    }, toastError)
    window.addEventListener('focus', again)
    return () => window.removeEventListener('focus', again)
  }, [view?.info])

  const sources = useMemo(() => (source ? formSources(source) : []), [source])
  const lines: Line[] = useMemo(() => (source && view?.info ? linesOf(view.info.blanks, formValues(source, view.info.blanks, picks)) : []), [source, view?.info, picks])
  const empty = lines.flatMap((l, i) => (isEmpty(l, edits) ? [i] : []))

  const choose = async (): Promise<void> => {
    const path = await api.forms.pick()
    if (!path) return
    setSample(false)
    await open(path, view?.problem === 'missing' ? picks : undefined)
  }
  const trySample = async (kind: SampleKind): Promise<void> => {
    const path = await api.forms.saveSample(kind)
    if (!path) return
    setSample(true)
    await open(path)
  }
  const pick = (line: Line, next: FormPick): void => {
    const keys = line.kind === 'list' ? line.blanks.map((b) => b.name) : [line.key]
    const all = { ...picks, ...Object.fromEntries(keys.map((k) => [k, next])) }
    setPicks(all)
    setStored((x) => Object.fromEntries(Object.entries(x).filter(([k]) => !keys.includes(k))))
    setEdits((x) => Object.fromEntries(Object.entries(x).filter(([k]) => !keys.includes(k))))
    if (view?.info) remember(view.path, all)
  }
  /** 맞는 글이 없던 칸과 '직접 적기'에 적은 글만 다음에도 쓴다 */
  const typed = (): Record<string, FormPick> => {
    const all = { ...picks }
    for (const l of lines) if (l.kind === 'one' && (l.filled.from === 'none' || l.filled.from === 'typed') && edits[l.key] !== undefined) all[l.key] = { text: edits[l.key]! }
    return all
  }

  const save = async (): Promise<void> => {
    if (!source || !view?.info || saving) return
    setSaving(true)
    setBanner(null)
    try {
      const mask = await checkText(source.title, outgoing(lines, edits), '내보내기')
      if (!mask) return
      remember(view.path, typed())
      const got = await api.forms.fill({ path: view.path, ...payload(lines, edits, mask), entryId, fileName: mask(source.title || view.info.name) })
      if (!got) return
      if ('path' in got) {
        toast(tr('양식을 채워 저장했습니다.'), { label: tr('폴더 열기'), run: () => void api.app.showInFolder(got.path).catch(toastError) })
        onClose()
      } else if (got.problem === 'busy' || got.problem === 'same') setBanner(got.problem)
      else setView({ path: view.path, problem: got.problem })
    } catch (e) {
      toastError(e)
    } finally {
      setSaving(false)
    }
  }

  const values = (): HTMLElement[] => [...(rows.current?.querySelectorAll<HTMLElement>('[data-blank]') ?? [])]
  const focusRow = (i: number): void => {
    const row = values()[i]
    const target = row?.querySelector<HTMLElement>('[data-value]') ?? row?.querySelector('button')
    target?.focus()
    row?.scrollIntoView({ block: 'nearest' })
  }
  const at = useRef(0)
  const nextEmpty = (): void => {
    const i = empty.find((x) => x >= at.current) ?? empty[0]!
    at.current = i + 1
    focusRow(i)
  }
  const close = async (): Promise<void> => {
    // Esc는 여러 줄 고치기를 먼저 끝낸다
    const editing = document.activeElement
    if (editing instanceof HTMLTextAreaElement && editing.dataset.editing !== undefined) {
      const row = editing.closest<HTMLElement>('[data-blank]')
      editing.blur()
      setTimeout(() => row?.querySelector<HTMLElement>('[data-value]')?.focus())
      return
    }
    if (Object.keys(edits).length && !(await confirm({ title: tr('고친 글을 버리고 닫을까요?'), confirmLabel: tr('버리고 닫기'), danger: true }))) return
    onClose()
  }

  const samples: MenuItem[] = [
    { label: tr('회의록 본보기'), onSelect: () => void trySample('meeting').catch(toastError) },
    { label: tr('주간 보고 본보기'), onSelect: () => void trySample('weekly').catch(toastError) }
  ]
  const others: MenuItem[] = [
    ...(recent?.length ? [{ heading: tr('최근 양식') }, ...recent.map((r): MenuItem => ({ label: fileName(r.path), checked: r.path === view?.path, onSelect: () => { setSample(false); void open(r.path) } })), { separator: true } as const] : []),
    { label: tr('양식 고르기…'), onSelect: () => void choose().catch(toastError) },
    { label: tr('본보기 양식 저장'), children: samples }
  ]
  const info = view?.info
  const openIt = (): void => void api.forms.open(view!.path).catch(toastError)
  const cancel = <Button onClick={() => void close()}>{tr('취소')}</Button>
  const footer = !view ? (
    <>
      <Menu trigger={<Button variant="ghost">{tr('본보기로 먼저 해 보기')}<ChevronDown size={14} /></Button>} items={samples} />
      <span className={s.spacer} />{cancel}<Button variant="primary" onClick={() => void choose().catch(toastError)}>{tr('양식 고르기…')}</Button>
    </>
  ) : info && !info.blanks.length ? (
    <>
      <span className={s.spacer} /><Button onClick={() => void open(view.path)}>{tr('다시 읽기')}</Button>{cancel}<Button variant="primary" icon={ExternalLink} onClick={openIt}>{tr('Word에서 열기')}</Button>
    </>
  ) : info ? (
    <>
      {empty.length
        ? <Button variant="ghost" icon={CircleDashed} onClick={nextEmpty}>{tr('빈 채로 저장할 칸 {n}개', { n: empty.length })}</Button>
        : <span className={s.done}>{tr('빈칸을 모두 채웠습니다')}</span>}
      <span className={s.spacer} />{cancel}
      <span ref={saveButton}><Button variant="primary" disabled={saving || !source} onClick={() => void save()}>{saving ? tr('저장 중…') : banner ? tr('다른 이름으로 저장…') : tr('Word로 저장…')}</Button></span>
    </>
  ) : undefined

  // 저장하지 못한 까닭은 스크롤 밖, 누른 단추 바로 위에 둔다
  const under = footer && (
    <div className={s.under}>
      {banner && <div className={s.warn} role="alert">{banner === 'busy'
        ? tr('다른 프로그램이 그 파일을 열고 있어 저장하지 못했습니다. 그 파일을 닫거나 다른 이름으로 저장하세요. 채운 글은 그대로 있습니다.')
        : tr('양식 파일과 같은 이름으로는 저장하지 않습니다. 다른 이름을 고르세요.')}</div>}
      <div className={s.foot}>{footer}</div>
    </div>
  )

  return (
    <Frame title={tr('회사 양식에 채우기')} onClose={() => void close()} width={720} footer={under}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: 어느 칸에서나 Ctrl+Enter로 저장한다 */}
      <div onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void save() } }}>
        {!recent ? null : !view ? <FirstScreen report={report} /> : view.problem ? (
          <Problem problem={view.problem} name={fileName(view.path)}>
            {view.problem === 'missing' && <Button onClick={() => { latest.current = latest.current.filter((r) => r.path !== view.path); setRecent(latest.current); void saveRecent(latest.current).catch(toastError); setView(null) }}>{tr('목록에서 빼기')}</Button>}
            <Button variant="primary" onClick={() => void choose().catch(toastError)}>{view.problem === 'missing' ? tr('양식 고르기…') : tr('다른 양식 고르기…')}</Button>
          </Problem>
        ) : !info || !source ? <p className={s.reading} role="status">{tr('양식을 읽는 중…')}</p> : (
          <>
            <div className={s.head}>
              <FileText size={32} strokeWidth={1.5} aria-hidden />
              <div>
                <strong className="truncate" title={info.path}>{info.name}</strong>
                <span>{tr('빈칸 {n}개 · 양식 파일은 바뀌지 않습니다', { n: lines.length })}</span>
              </div>
              <Popover trigger={<IconButton icon={Braces} label={tr('쓸 수 있는 이름')} />} align="end" width={360}>
                <div className={s.listed}><NameList source={source} /></div>
              </Popover>
              <IconButton icon={ExternalLink} label={tr('Word에서 열기')} onClick={openIt} />
              <Menu align="end" trigger={<Button size="sm">{tr('다른 양식')}<ChevronDown size={14} /></Button>} items={others} />
            </div>
            {sample && <div className={s.band} role="status"><span>{tr('본보기를 저장하고 바로 채워 보았습니다. Word에서 열어 우리 회사 양식처럼 고쳐 쓰세요.')}</span><Button size="sm" onClick={openIt}>{tr('Word에서 열기')}</Button></div>}
            {!info.blanks.length ? (
              <>
                <h3 className={s.none}>{tr('채울 자리가 아직 없습니다')}</h3>
                <p>{tr('Word에서 채울 자리에 아래 이름을 적고 저장하세요. 이 창으로 돌아오면 저절로 다시 읽습니다.')}</p>
                <NameList source={source} wide />
              </>
            ) : (
              <div ref={rows}>
                {lines.map((line, i) => (
                  <BlankRow
                    key={`${view.path}:${line.key}`}
                    line={line} edits={edits} sources={sources} report={report} entryId={entryId} disabled={saving}
                    stored={line.kind === 'one' && !!stored[line.key]}
                    onEdit={(text) => setEdits((x) => ({ ...x, [line.key]: text }))}
                    onPick={(p) => pick(line, p)}
                    onNext={() => (i + 1 < lines.length ? focusRow(i + 1) : saveButton.current?.querySelector('button')?.focus())}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </Frame>
  )
}
