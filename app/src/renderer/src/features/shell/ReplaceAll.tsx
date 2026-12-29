/** 여러 기록에서 찾아 바꾸기. 미리 보고 고른 기록만 바꾼다 */
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { api, type Project, type ReplaceEntry, type ReplacePart, type ReplaceQuery } from '../../lib/api'
import { friendlyDate } from '../../lib/format'
import { projectLook, projectTree } from '../../lib/project-marks'
import { useProjects, useSettings } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { Button, Chip, Dialog, Field, Input, Select, type Option } from '../../ui'
import { ProgressBar, useProgress } from '../settings/parts'
import { flushWindows, titleOf } from './actions'
import { clearInterrupted, interruptedReplace, names, type ReplaceArg } from './many'
import c from './carry.module.css'
import s from './replace.module.css'
import { tr } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'

const PAGE = 50

function projectOptions(projects: readonly Project[]): Option[] {
  const rows = projectTree(projects, (p) => p.status !== 'archive')
  return [{ value: '', label: tr('모든 기록') }, ...rows.map((x) => ({ value: x.project.id, ...projectLook(x) }))]
}

export function ReplaceAllDialog({ arg, onClose }: { arg: unknown; onClose: () => void }): ReactElement {
  const given = (arg ?? {}) as ReplaceArg
  const { data: projects = [] } = useProjects()
  const settings = useSettings()
  const relink = settings['v5_update_links_on_rename'] !== 'false'
  const [note] = useState(() => interruptedReplace(settings))
  useEffect(() => { if (note) clearInterrupted().catch(toastError) }, [note])
  const [q, setQ] = useState<ReplaceQuery>({ find: given.find ?? '', replace: '', matchCase: false, wholeWord: false, titles: false, projectId: given.projectId ?? null })
  const [limit, setLimit] = useState(PAGE)
  const [off, setOff] = useState<ReadonlySet<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const progress = useProgress(busy)
  const replaceInput = useRef<HTMLInputElement>(null)

  const key = JSON.stringify(q)
  const [asked, setAsked] = useState(key)
  useEffect(() => {
    const t = setTimeout(() => setAsked(key), 200)
    return () => clearTimeout(t)
  }, [key])
  // 'search'로 시작하는 키는 기록이 바뀌면 다시 읽는다
  const { data, error, isFetching, isPlaceholderData } = useQuery({
    queryKey: ['search', 'replace', asked, limit], queryFn: () => api.replace.preview(JSON.parse(asked) as ReplaceQuery, limit), enabled: asked === key && !!q.find, placeholderData: (p) => p, staleTime: 0, gcTime: 0
  })
  const found = q.find && !error ? data : undefined
  const ready = !!found && asked === key && !isFetching && !isPlaceholderData
  const change = (patch: Partial<ReplaceQuery>): void => {
    setQ({ ...q, ...patch })
    // 찾는 것이 달라지면 고른 것도 처음으로 돌린다
    if (!('replace' in patch)) { setOff(new Set()); setLimit(PAGE) }
  }

  const counts = found?.counts ?? []
  const picked = counts.filter(([id]) => !off.has(id))
  const places = picked.reduce((n, [, x]) => n + x, 0)
  const rest = counts.slice(found?.entries.length ?? 0)
  const set = (ids: string[], on: boolean): void => setOff((x) => { const next = new Set(x); for (const id of ids) if (on) next.delete(id); else next.add(id); return next })
  const box = (ids: string[], label: ReactNode, className?: string): ReactElement => {
    const on = ids.filter((id) => !off.has(id)).length
    return (
      <label className={className ?? s.head}>
        <input ref={(el) => { if (el) el.indeterminate = on > 0 && on < ids.length }} type="checkbox" className={c.check} checked={on === ids.length} onChange={() => set(ids, on < ids.length)} />
        {label}
      </label>
    )
  }
  const option = (name: 'matchCase' | 'wholeWord' | 'titles', label: string): ReactElement => (
    <label className={s.option}><input type="checkbox" className={c.check} checked={q[name]} onChange={(e) => change({ [name]: e.target.checked })} /><span>{label}</span></label>
  )
  const submit = async (): Promise<void> => {
    if (!ready || !picked.length || busy) return
    setBusy(true)
    try {
      await replaceAll(q, picked.map(([id]) => id))
      onClose()
    } catch (e) {
      setBusy(false)
      toastError(e)
    }
  }
  const same = !!q.find && q.find === q.replace
  const [locked, trashed] = [num(found?.locked ?? 0), num(found?.trashed ?? 0)]
  return (
    <Dialog
      title={tr('여러 기록에서 바꾸기')}
      width={680}
      // 끝나기 전에 닫으면 결과와 실행 취소를 놓친다
      onClose={busy ? () => {} : onClose}
      footer={
        <>
          {busy && places > 500 ? <div className={s.busy}><ProgressBar progress={progress?.task === 'replace' ? progress : null} label={tr('바꾸는 중입니다. 끝나기 전에 앱을 끄면 바꾸기 전으로 되돌립니다.')} /></div> : <span className={c.hint}>
            {!!found?.locked && (found.trashed ? tr('잠근 기록 {locked}개와 휴지통의 기록 {trashed}개는 뺍니다. ', { locked, trashed }) : tr('잠근 기록 {locked}개는 뺍니다. ', { locked }))}
            {!found?.locked && !!found?.trashed && tr('휴지통의 기록 {trashed}개는 뺍니다. ', { trashed })}
            {!!found?.kept && (q.titles && relink ? tr('주소와 기록 링크 {kept}곳은 빼고, 링크는 새 제목에 맞춰 고칩니다. ', { kept: num(found.kept) }) : tr('주소와 기록 링크 {kept}곳은 그대로 둡니다. ', { kept: num(found.kept) }))}
            {places > 2000 && tr('바꿀 곳이 많아 시간이 조금 걸립니다. ')}
            {!!found?.blank && tr('제목이 비게 되는 기록 {blank}개는 제목을 그대로 둡니다.', { blank: num(found.blank) })}
          </span>}
          <Button disabled={busy} onClick={onClose}>{tr('취소')}</Button>
          <Button type="submit" form="replace-form" variant="primary" disabled={!ready || !picked.length || busy}>{busy ? tr('바꾸는 중…') : !places ? (q.replace ? tr('바꾸기') : tr('지우기')) : q.replace ? tr('{places}곳 바꾸기', { places: num(places) }) : tr('{places}곳 지우기', { places: num(places) })}</Button>
        </>
      }
    >
      <form id="replace-form" className={s.form} onSubmit={(e) => { e.preventDefault(); void submit() }}>
        {note && <p className={s.warn} role="status">{note}</p>}
        <div className={s.pair}>
          <Field label={tr('찾을 말')}>
            {/* 결과를 보기 전에 실행하지 않도록 Enter는 다음 칸으로 간다 */}
            <Input autoFocus value={q.find} maxLength={1000} onChange={(e) => change({ find: e.target.value })} onFocus={(e) => e.target.select()} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); replaceInput.current?.focus() } }} />
          </Field>
          <Field label={tr('바꿀 말')}><Input ref={replaceInput} value={q.replace} onChange={(e) => change({ replace: e.target.value })} /></Field>
        </div>
        <div className={s.options}>
          {option('matchCase', tr('대소문자 구분'))}
          {option('wholeWord', tr('온전한 낱말'))}
          {option('titles', tr('제목도 바꾸기'))}
          <Select className={s.scope} label={tr('범위')} value={q.projectId ?? ''} options={projectOptions(projects)} onChange={(v) => change({ projectId: v || null })} />
        </div>
        {q.find && !q.replace && <p className={s.warn} role="status">{tr('바꿀 말이 비어 있습니다. 찾은 글자를 지웁니다.')}</p>}
        <section className={s.results} aria-label={tr('바뀔 곳')} aria-busy={!!q.find && !ready} data-stale={!!found && !ready}>
          {!q.find ? <p className={s.empty}>{tr('찾을 말을 입력하면 바뀔 곳을 먼저 보여 줍니다.')}</p>
            : error ? <p className={s.empty} role="alert">{tr('찾지 못했습니다. {message}', { message: error.message })}</p>
            : same ? <p className={s.empty}>{tr('찾을 말과 바꿀 말이 같습니다.')}</p>
            : !found ? null
            : !counts.length ? <p className={s.empty}>{found.kept || found.blank ? tr('바꿀 수 있는 곳이 없습니다. 아래에 적은 곳에만 있습니다.') : found.locked && found.trashed ? tr('잠근 기록 {locked}개와 휴지통의 기록 {trashed}개에만 있어 바꾸지 않습니다.', { locked, trashed }) : found.locked ? tr('잠근 기록 {locked}개에만 있어 바꾸지 않습니다.', { locked }) : found.trashed ? tr('휴지통의 기록 {trashed}개에만 있어 바꾸지 않습니다.', { trashed }) : tr('‘{find}’이(가) 든 기록이 없습니다.', { find: q.find })}</p>
            : (
              <>
                {box(counts.map(([id]) => id), <span role="status">{tr('기록 {n}개에서 {places}곳을 찾았습니다.', { n: num(counts.length), places: num(found.places) })}{picked.length < counts.length && tr(' {n}개를 골랐습니다.', { n: num(picked.length) })}</span>, s.all)}
                {found.entries.map((e, i) => {
                  const n = counts[i]?.[1] ?? 0
                  const more = n - [e.titleParts ?? [], ...e.lines].flat().filter((p) => p.hit).length
                  return (
                    <fieldset key={e.id} className={s.entry} aria-label={titleOf(e.title)}>
                      {box([e.id], <EntryHead entry={e} count={n} />)}
                      {e.titleParts && <Line parts={e.titleParts} to={q.replace} label={tr('제목')} />}
                      {e.lines.map((l, k) => <Line key={k} parts={l} to={q.replace} />)}
                      {more > 0 && <p className={s.more}>{tr('이 기록에 {more}곳 더', { more: num(more) })}</p>}
                    </fieldset>
                  )
                })}
                {rest.length > 0 && (
                  <div className={s.rest}>
                    {box(rest.map(([id]) => id), <span>{tr('아직 보이지 않는 기록 {n}개, {reduce}곳', { n: num(rest.length), reduce: num(rest.reduce((n, [, x]) => n + x, 0)) })}</span>)}
                    <Button size="sm" variant="ghost" onClick={() => setLimit(limit + PAGE * 2)}>{tr('더 보기')}</Button>
                  </div>
                )}
              </>
            )}
        </section>
      </form>
    </Dialog>
  )
}
function EntryHead({ entry: e, count }: { entry: ReplaceEntry; count: number }): ReactElement {
  return (
    <>
      <strong className="truncate">{titleOf(e.title)}</strong>
      {e.isArchived && <Chip>{tr('보관됨')}</Chip>}
      <small>{e.projectName && <span className="truncate">{e.projectName}</span>}<time>{friendlyDate(e.entryDate)}</time><span>{tr('{count}곳', { count: num(count) })}</span></small>
    </>
  )
}
function Line({ parts, to, label }: { parts: ReplacePart[]; to: string; label?: string }): ReactElement {
  return (
    <p className={s.line}>
      {label && <span className={s.label}>{label}</span>}
      {parts.map((p, i) => (p.hit ? <span key={i}><del>{p.text}</del>{to && <><span className={s.arrow}> → </span><ins>{to}</ins></>}</span> : p.text))}
    </p>
  )
}

async function replaceAll(q: ReplaceQuery, ids: string[]): Promise<void> {
  await flushWindows()
  const r = await api.replace.apply(q, ids)
  const back = async (): Promise<void> => {
    await flushWindows()
    if (r.undo.items.length > 500) toast(tr('되돌리는 중입니다.'))
    const kept = await api.replace.undo(r.undo)
    toast(kept.length ? tr('되돌렸습니다. 그 뒤에 고친 기록은 그대로 두었습니다: {names}', { names: names(kept) }) : tr('바꾸기 전으로 되돌렸습니다.'))
  }
  toast(
    `${tr('기록 {entries}개에서 {places}곳을 바꿨습니다.', { entries: num(r.entries), places: num(r.places) })}${r.links ? tr(' 기록 {links}개의 링크도 고쳤습니다.', { links: num(r.links) }) : ''}${r.broken ? tr(' 가리키던 문단이 없어진 링크 {broken}개는 그대로 두었습니다.', { broken: num(r.broken) }) : ''}${r.skipped ? tr(' {skipped}개는 그사이 바뀌어 건너뛰었습니다.', { skipped: num(r.skipped) }) : ''}`,
    { label: tr('실행 취소'), run: () => void back().catch(toastError) }
  )
}
