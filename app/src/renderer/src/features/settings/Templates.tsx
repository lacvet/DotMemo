/** 템플릿과 스니펫 관리. 입력을 멈추거나 다른 항목으로 옮기면 저장한다 */
import { Braces, FileText, MoreHorizontal, Plus, Search, Upload } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement } from 'react'
import { localDate, resolveTemplate } from '../../../../shared/text'
import { weekRule, workWeekNo } from '../../../../shared/week'
import { api, type Template } from '../../lib/api'
import { useAppInfo, useProjects, useRecurring, useSettings, useSnippets, useTemplates } from '../../lib/queries'
import { runCommand } from '../../lib/shortcuts'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { Button, confirm, EmptyState, IconButton, Input, Menu, Popover, prompt, Textarea } from '../../ui'
import { MarkdownView } from '../editor'
import { Frame, Segmented, type Close } from './parts'
import s from './settings.module.css'
import { lang, locale, type Msg, same, tr, trLater } from '../../../../shared/i18n'
import { trRich } from '../../lib/rich'

/** 마지막 입력 뒤 0.6초에 저장하고, 화면을 떠날 때도 저장한다 */
function useAutosave<T>(save: (v: T) => Promise<unknown>): { queue: (v: T) => void; flush: () => Promise<void> } {
  const fn = useRef(save)
  fn.current = save
  const pending = useRef<{ v: T; save: (v: T) => Promise<unknown> } | null>(null)
  const timer = useRef(0)
  const flush = useCallback(async () => {
    clearTimeout(timer.current)
    const p = pending.current
    pending.current = null
    if (p) await p.save(p.v).catch(toastError)
  }, [])
  const queue = useCallback((v: T) => {
    pending.current = { v, save: fn.current }
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), 600)
  }, [flush])
  useEffect(() => () => void flush(), [flush])
  return { queue, flush }
}

/** 커서 자리에 넣고 실행 취소도 되게 한다 */
function insertAt(el: HTMLTextAreaElement | null, text: string): void {
  if (!el) return
  el.focus()
  document.execCommand('insertText', false, text)
}

const KOREAN: readonly [string, Msg][] = [
  ['{{날짜}}', trLater('오늘 날짜 (2026-01-31)')], ['{{날짜_한글}}', trLater('2026년 01월 31일')], ['{{요일}}', trLater('토요일')], ['{{시간}}', trLater('지금 시각 (14:30)')], ['{{주차}}', trLater('5주차 (설정의 1주차 기준)')], ['{{월주차}}', trLater('1월 5주차')], ['{{이번주}}', same('2026-01-26 ~ 2026-02-01')],
  ['{{연도}}', same('2026')], ['{{월}}', same('1')], ['{{일}}', same('31')], ['{{프로젝트}}', trLater('새 기록의 프로젝트 이름')], ['{{사용자}}', trLater('이 컴퓨터의 사용자 이름')]
]
/** 다른 언어의 화면에서는 그 언어로 채우는 변수를 보인다. 한국어 이름의 변수도 그대로 쓸 수 있다(shared/text.ts) */
const ENGLISH = ['{{date}}', '{{long_date}}', '{{weekday}}', '{{time}}', '{{week}}', '{{month_week}}', '{{this_week}}', '{{year}}', '{{month}}', '{{day}}', '{{project}}', '{{user}}']
export const templateVars = (): (readonly [string, Msg])[] => (lang() === 'ko' ? [...KOREAN] : ENGLISH.map((name, i) => [name, KOREAN[i]![1]] as const))
const FILE_EXT = '.sntemplate'

export function parseTemplates(text: string): { name: string; content: string }[] {
  const data = JSON.parse(text.replace(/^\uFEFF/, '')) as unknown
  const list = (Array.isArray(data) ? data : [data]) as { name?: unknown; content?: unknown; Name?: unknown; Content?: unknown }[]
  const ok = list.map((x) => ({ name: String(x?.name ?? x?.Name ?? '').trim(), content: String(x?.content ?? x?.Content ?? '') })).filter((x) => x.name)
  if (!ok.length) throw new Error(tr('템플릿 파일이 아니거나 내용이 비어 있습니다.'))
  return ok
}
function download(name: string, text: string): void {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}
const exportTemplates = (list: Template[], name: string): void =>
  download(`${name.replace(/[\\/:*?"<>|]/g, '_')}${FILE_EXT}`, JSON.stringify(list.map((t) => ({ name: t.name, content: t.content, exportedAt: new Date().toISOString() })), null, 2))

/** 이름 앞의 그림 글자를 떼어 같은 자리에 맞춘다 */
function TemplateName({ name }: { name: string }): ReactElement {
  const [, mark, rest] = /^(\p{Extended_Pictographic}[\u200d\ufe0f\p{Extended_Pictographic}\p{Emoji_Modifier}]*)\s*(\S.*)$/u.exec(name) ?? []
  return <span className={s.tplName}>{mark && <span aria-hidden>{mark}</span>}<span className="truncate">{rest ?? name}</span></span>
}
/** 고르면 바로 새 기록을 만든다. 고치는 일은 관리 창에서 한다 */
export function TemplatePicker({ onClose }: Close): ReactElement {
  const { data: list } = useTemplates()
  const manage = (): void => useUi.getState().showDialog('templates')
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const all = [...e.currentTarget.querySelectorAll('button')]
    all[(all.indexOf(document.activeElement as HTMLButtonElement) + step + all.length) % all.length]?.focus()
  }
  return (
    <Frame title={tr('템플릿으로 새 기록')} onClose={onClose} width={360} footer={<Button variant="ghost" size="sm" onClick={manage}>{tr('템플릿 관리')}</Button>}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: 화살표로 단추 사이를 옮긴다 */}
      <div className={s.pick} onKeyDown={onKeyDown}>
        {list?.map((t, i) => <button key={t.id} type="button" className={s.item} autoFocus={i === 0} onClick={() => { onClose(); runCommand('new_from_template', t.id) }}><TemplateName name={t.name} /></button>)}
        {list && !list.length && <p className={s.muted}>{tr('템플릿이 없습니다. ‘템플릿 관리’에서 만들 수 있습니다.')}</p>}
      </div>
    </Frame>
  )
}

export function TemplatesDialog({ onClose }: Close): ReactElement {
  const { data: list } = useTemplates()
  const { data: recurring } = useRecurring()
  const { data: projects } = useProjects()
  const standard = useSettings()['v5_default_template']
  const [id, setId] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const shown = (list ?? []).filter((t) => t.name.toLowerCase().includes(q.trim().toLowerCase()))
  const cur = list?.find((t) => t.id === id) ?? shown[0] ?? null

  const add = async (content = ''): Promise<void> => {
    const name = await prompt({ title: tr('새 템플릿'), placeholder: tr('템플릿 이름'), confirmLabel: tr('만들기') })
    if (name) { setQ(''); setId((await api.templates.save({ name, content })).id) }
  }
  const load = async (f: File | undefined): Promise<void> => {
    if (!f) return
    const fresh = await api.templates.bring(parseTemplates(await f.text()))
    if (fresh.length) setId(fresh.at(-1)!)
    toast(fresh.length ? tr('템플릿 {n}개를 가져왔습니다.', { n: fresh.length }) : tr('이미 모두 있는 템플릿입니다.'))
  }
  const remove = async (t: Template): Promise<void> => {
    const uses = [recurring?.some((r) => r.templateId === t.id) && tr('반복 기록'), projects?.some((p) => p.defaultTemplateId === t.id) && tr('프로젝트 기본 템플릿')].filter(Boolean).join(', ')
    // 함께 지워지는 연결은 되살릴 수 없으므로 이때만 먼저 묻는다
    if (uses && !(await confirm({ title: tr('‘{name}’ 템플릿을 지울까요?', { name: t.name }), message: tr('{uses}에서 쓰고 있습니다. 지우면 그 설정도 함께 사라집니다.', { uses }), confirmLabel: tr('지우기'), danger: true }))) return
    await api.templates.remove(t.id)
    setId(null)
    toast(tr('‘{name}’ 템플릿을 지웠습니다.', { name: t.name }), { label: tr('실행 취소'), run: () => void api.templates.save({ id: t.id, name: t.name, content: t.content }).then(() => setId(t.id)).catch(toastError) })
  }
  return (
    <Frame
      title={tr('템플릿@@여럿')}
      onClose={onClose}
      width={880}
      height={620}
      flush
      actions={
        <>
          <Menu align="end" trigger={<IconButton icon={MoreHorizontal} label={tr('가져오기와 내보내기')} />} items={[{ label: tr('템플릿 파일 가져오기…'), icon: Upload, onSelect: () => file.current?.click() }, { label: tr('모두 내보내기…'), disabled: !list?.length, onSelect: () => exportTemplates(list!, tr('DotMemo 템플릿')) }]} />
          <Button size="sm" icon={Plus} onClick={() => void add().catch(toastError)}>{tr('새 템플릿')}</Button>
          <input ref={file} type="file" accept={`${FILE_EXT},.json`} hidden onChange={(e) => { void load(e.target.files?.[0]).catch(toastError); e.target.value = '' }} />
        </>
      }
    >
      <div className={s.split}>
        <div className={s.list}>
          <div className={s.search} style={{ margin: '0 0 8px' }}><Search size={14} /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('템플릿 찾기')} aria-label={tr('템플릿 찾기')} /></div>
          {shown.map((t) => <button key={t.id} type="button" className={s.item} aria-current={t.id === cur?.id} onClick={() => setId(t.id)} onDoubleClick={() => { onClose(); runCommand('new_from_template', t.id) }}><TemplateName name={t.name} />{t.id === standard && <small>{tr('새 기록에 늘 채움')}</small>}</button>)}
          {!!list?.length && !shown.length && <p className={s.muted} style={{ padding: 8 }}>{tr('찾는 템플릿이 없습니다.')}</p>}
        </div>
        {cur ? <TemplateEditor key={cur.id} t={cur} onUse={() => { onClose(); runCommand('new_from_template', cur.id) }} onRemove={() => void remove(cur).catch(toastError)} /> : list && !list.length && <EmptyState icon={FileText} title={tr('템플릿이 없습니다')}><Button onClick={() => void add().catch(toastError)}>{tr('새 템플릿')}</Button></EmptyState>}
      </div>
    </Frame>
  )
}

function TemplateEditor({ t, onUse, onRemove }: { t: Template; onUse: () => void; onRemove: () => void }): ReactElement {
  const [name, setName] = useState(t.name)
  const [content, setContent] = useState(t.content)
  const [mode, setMode] = useState<'edit' | 'preview'>('preview')
  const area = useRef<HTMLTextAreaElement>(null)
  const user = useAppInfo().data?.userName
  const settings = useSettings()
  const isDefault = settings['v5_default_template'] === t.id
  const { queue, flush } = useAutosave<{ name: string; content: string }>((v) => api.templates.save({ id: t.id, name: v.name.trim() || t.name, content: v.content }))
  const preview = useMemo(() => (mode === 'preview' ? resolveTemplate(content, { projectName: tr('프로젝트 이름'), userName: user, week: workWeekNo(localDate(), weekRule(settings)) }) : ''), [mode, content, user, settings])
  return (
    <div className={s.detail}>
      <div className={s.inline} style={{ padding: '12px 20px 0', flexWrap: 'nowrap' }}>
        <Input value={name} aria-label={tr('템플릿 이름')} onChange={(e) => { setName(e.target.value); queue({ name: e.target.value, content }) }} onBlur={() => { if (!name.trim()) setName(t.name); void flush() }} />
        <Segmented label={tr('보기')} value={mode} options={[{ value: 'preview', label: tr('미리보기') }, { value: 'edit', label: tr('편집') }]} onChange={setMode} />
      </div>
      <div className={s.scroll} style={{ display: 'flex', flexDirection: 'column' }}>
        {mode === 'edit' ? <Textarea ref={area} autoFocus className={s.editor} value={content} aria-label={tr('템플릿 내용')} onChange={(e) => { setContent(e.target.value); queue({ name, content: e.target.value }) }} onBlur={() => void flush()} /> : content.trim() ? <MarkdownView markdown={preview} /> : <p className={s.muted}>{tr('내용이 없습니다. ‘편집’을 눌러 작성하세요.')}</p>}
      </div>
      <div className={s.bar}>
        {mode === 'edit' && (
          <Popover side="top" width={360} trigger={<Button size="sm" variant="ghost" icon={Braces}>{tr('변수 넣기')}</Button>}>
            <div style={{ padding: 8 }}>
              <p className={s.muted} style={{ paddingBottom: 8 }}>{tr('새 기록을 만들 때 실제 값으로 바뀝니다.')}</p>
              {templateVars().map(([k, d]) => <button key={k} type="button" className={s.item} style={{ gridTemplateColumns: '120px 1fr', alignItems: 'baseline' }} onClick={() => insertAt(area.current, k)}><span className={s.mono}>{k}</span><small>{tr(d)}</small></button>)}
            </div>
          </Popover>
        )}
        <span className={s.grow} />
        <Menu align="end" side="top" trigger={<IconButton icon={MoreHorizontal} label={tr('더 보기')} />} items={[{ label: tr('파일로 내보내기…'), onSelect: () => exportTemplates([{ ...t, name, content }], name || t.name) }, { label: tr('새 기록에 늘 채우기'), checked: isDefault, onSelect: () => void api.settings.set('v5_default_template', isDefault ? '' : t.id).then(() => toast(isDefault ? tr('새 기록을 빈 본문으로 시작합니다.') : tr('새 기록을 만들면 ‘{name}’ 템플릿으로 시작합니다.', { name: name || t.name }))).catch(toastError) }, { label: tr('반복 기록 만들기…'), onSelect: () => useUi.getState().showDialog('recurring', t.id) }, { separator: true }, { label: tr('지우기'), danger: true, onSelect: onRemove }]} />
        <Button variant="primary" onClick={() => void flush().then(onUse)}>{tr('이 템플릿으로 새 기록')}</Button>
      </div>
    </div>
  )
}

export function SnippetsDialog({ onClose }: Close): ReactElement {
  const { data } = useSnippets()
  const [key, setKey] = useState<string | null>(null)
  const keys = Object.keys(data ?? {}).sort((a, b) => a.localeCompare(b, locale()))
  const cur = key !== null && data && key in data ? key : (keys[0] ?? null)
  const add = async (): Promise<void> => {
    const k = (await prompt({ title: tr('새 스니펫'), message: tr('본문에 입력할 줄임말입니다. 띄어쓰기 없이 적으세요.'), placeholder: tr('예: 회의'), confirmLabel: tr('만들기') }))?.trim()
    if (!k) return
    if (/\s/.test(k)) throw new Error(tr('줄임말에는 띄어쓰기를 넣을 수 없습니다.'))
    if (data && k in data) { setKey(k); return void toast(tr('이미 있는 줄임말입니다.')) }
    await api.snippets.save(k, '')
    setKey(k)
  }
  const remove = async (k: string): Promise<void> => {
    const body = data![k]!
    await api.snippets.remove(k)
    setKey(null)
    toast(tr('‘{k}’ 스니펫을 지웠습니다.', { k }), { label: tr('실행 취소'), run: () => void api.snippets.save(k, body).then(() => setKey(k)).catch(toastError) })
  }
  return (
    <Frame title={tr('스니펫')} onClose={onClose} width={760} height={520} flush actions={<Button size="sm" icon={Plus} onClick={() => void add().catch(toastError)}>{tr('새 스니펫')}</Button>}>
      <div className={s.split}>
        <div className={s.list}>
          {keys.map((k) => <button key={k} type="button" className={s.item} aria-current={k === cur} onClick={() => setKey(k)}><span className="truncate">{k}</span><small className="truncate">{data![k]!.trim().split('\n')[0] || tr('내용 없음')}</small></button>)}
        </div>
        {cur !== null ? <SnippetEditor key={cur} name={cur} body={data![cur]!} onRemove={() => void remove(cur).catch(toastError)} /> : data && <EmptyState icon={Braces} title={tr('스니펫이 없습니다')}><Button onClick={() => void add().catch(toastError)}>{tr('새 스니펫')}</Button></EmptyState>}
      </div>
    </Frame>
  )
}
function SnippetEditor({ name, body, onRemove }: { name: string; body: string; onRemove: () => void }): ReactElement {
  const [text, setText] = useState(body)
  const area = useRef<HTMLTextAreaElement>(null)
  const { queue, flush } = useAutosave<string>((v) => api.snippets.save(name, v))
  return (
    <div className={s.detail}>
      <div className={s.scroll} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <p className={s.muted}>{trRich('본문에서 <b>{name}</b> 다음에 Tab을 누르면 아래 내용으로 바뀝니다.', { name, b: (x) => <strong>{x}</strong> })}</p>
        <Textarea ref={area} className={s.editor} value={text} aria-label={tr('{name} 스니펫 내용', { name })} onChange={(e) => { setText(e.target.value); queue(e.target.value) }} onBlur={() => void flush()} />
      </div>
      <div className={s.bar}>
        {[['{date}', tr('날짜 넣기')], ['{time}', tr('시각 넣기')], ['{datetime}', tr('날짜와 시각 넣기')]].map(([k, l]) => <Button key={k} size="sm" variant="ghost" onClick={() => insertAt(area.current, k!)}>{l}</Button>)}
        <span className={s.grow} />
        <Button size="sm" variant="ghost" onClick={onRemove}>{tr('지우기')}</Button>
      </div>
    </div>
  )
}
