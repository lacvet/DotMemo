/** 속성 값 표시와 편집. 표·카드·목록이 같은 표시를 쓰고, 표는 같은 자리에서 편집한다. */
import { ArrowDown, ArrowUp, Check, Paperclip, Pin, Plus, Star, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { api, type EntrySummary, type PropertyDef, type PropertyOption, type PropertyType, type PropertyValues } from '../../../lib/api'
import { num } from '../../../../../shared/i18n/dates'
import { cellDate, cx, friendlyDate } from '../../../lib/format'
import { useLeave } from '../../../lib/leave'
import { removeProperty } from '../../../lib/remove-property'
import { toastError } from '../../../lib/toast'
import { Button, Chip, Dot, StatusChip, Field as FormField, IconButton, Input, Menu, Popover, Select, Switch } from '../../../ui'
import { finishBeforeQuit, updateLinks } from '../../shell/actions'
import { change } from '../actions'
import { changeFor, OPTION_COLORS, PROP_TYPES, readValue, type Field, type Value, type ValueMap } from '../model/fields'
import { isGrid } from '../model/sheet'
import { DatePicker, enter, OptionPicker } from '../parts'
import s from './cells.module.css'
import { type Msg, named, tr, trLater } from '../../../../../shared/i18n'
import { trRich } from '../../../lib/rich'

const COLOR_LABEL = [trLater('회색'), trLater('파랑'), trLater('초록'), trLater('주황'), trLater('빨강'), trLater('보라'), trLater('분홍'), trLater('청록')] as const

// ── 표시 ──
const NONE: ValueMap = {}
export function ValueView({ field: f, entry: e, props, wrap }: { field: Field; entry: EntrySummary; props?: PropertyValues; wrap?: boolean }): ReactNode {
  const v = readValue(e, f, f.prop && props ? { [e.id]: props } : NONE)
  if (f.key === 'tasks') {
    if (!e.taskTotal) return null
    return <span className={s.bar} data-full={e.taskDone === e.taskTotal} title={tr('할 일 {taskTotal}개 중 {taskDone}개 완료', { taskTotal: e.taskTotal, taskDone: e.taskDone })}><i style={{ '--p': `${v}%` } as React.CSSProperties} />{e.taskDone}/{e.taskTotal}</span>
  }
  if (v === null) return null
  switch (f.kind) {
    case 'bool': {
      if (!v) return null
      const Icon = f.key === 'favorite' ? Star : f.key === 'pinned' ? Pin : f.key === 'attachment' ? Paperclip : Check
      return <Icon size={14} aria-label={f.label} />
    }
    case 'number': return <span className={s.num}>{num(v as number)}</span>
    case 'date': return <span className={cx(s.num, 'truncate')} title={friendlyDate(v as string)}>{cellDate(v as string)}</span>
    case 'select': {
      const o = f.options.find((x) => x.id === v)
      if (!o) return null
      // 기본값은 손대지 않은 기록마다 붙으므로 흐리게 적는다
      if (f.key === 'status') return <span className={cx(s.state, o.id === 'Active' && s.plain)}><StatusChip status={o.id as EntrySummary['status']} /></span>
      if (f.key === 'priority' && o.id === 'Normal') return <span className={s.plain}>{o.label}</span>
      return f.key === 'project' ? <span className={s.project} title={o.label}><Dot color={o.color} /><span className="truncate">{o.label}</span></span> : <Chip color={o.color}>{o.label}</Chip>
    }
    case 'multi':
      return (
        <span className={cx(s.chips, wrap && s.wrap)}>
          {f.key === 'tags' ? e.tags.map((t) => <Chip key={t.id} color={t.color}>{t.name}</Chip>) : (v as string[]).map((id) => { const o = f.options.find((x) => x.id === id); return o && <Chip key={id} color={o.color}>{o.label}</Chip> })}
        </span>
      )
    case 'url':
      return <button type="button" tabIndex={-1} className={cx(s.link, 'truncate')} title={tr('{v} 열기', { v: String(v) })} onClick={(x) => { x.stopPropagation(); openUrl(String(v)) }}>{String(v).replace(/^https?:\/\/(www\.)?/, '')}</button>
    default: return <span className="truncate" title={String(v)}>{String(v)}</span>
  }
}
function openUrl(v: string): void {
  const url = /^[a-z][a-z\d+.-]*:/i.test(v) ? v : `https://${v}`
  if (!/^(https?|mailto):/i.test(url)) toastError(new Error(tr('http, https, mailto 주소만 열 수 있습니다.')))
  else void api.app.openExternal(url).catch(toastError)
}

// ── 쓰기 ──
export function saveValue(e: EntrySummary, f: Field, v: Value, values: ValueMap): void {
  if (f.key === 'title') void finishBeforeQuit(rename(e, String(v ?? '')))
  else void change([e], () => changeFor(f, v), { values })
}
/** 제목을 바꾸면 다른 기록의 [[옛 제목]] 링크도 함께 고친다. 같은 제목의 기록이 남아 있으면 건드리지 않는다 */
async function rename(e: EntrySummary, title: string): Promise<void> {
  const next = title.trim()
  if (next === e.title) return
  await change([e], () => ({ patch: { title: next } }))
  await updateLinks(e.id, e.title, next).catch(toastError)
}
export async function addOption(def: PropertyDef, label: string): Promise<string> {
  const o: PropertyOption = { id: crypto.randomUUID(), label: label.trim(), color: OPTION_COLORS[(def.options.length + 1) % OPTION_COLORS.length]! }
  await api.properties.saveDef({ ...def, options: [...def.options, o] })
  return o.id
}

/** 표 칸 편집기. 끝나면 onDone(다음 칸으로 갈 방향) */
export function CellEditor({ field: f, entry: e, values, onDone }: { field: Field; entry: EntrySummary; values: ValueMap; onDone: () => void }): ReactElement | null {
  const v = readValue(e, f, values)
  // 한 줄 입력란은 줄바꿈을 그냥 지우므로 낱말이 붙지 않게 빈칸으로 보여 준다
  const first = f.kind === 'select' || f.kind === 'multi' || f.kind === 'date' ? '' : String(v ?? '').replace(/\s*\n\s*/g, ' ')
  const [text, setText] = useState(first)
  const closed = useRef(false)
  const commit = (): void => {
    if (closed.current) return
    closed.current = true
    const t = text.trim()
    if (f.kind === 'number') {
      const n = Number(t.replace(/,/g, ''))
      if (t && !Number.isFinite(n)) toastError(new Error(tr('숫자만 입력할 수 있습니다.')))
      else saveValue(e, f, t ? n : null, values)
    } else if (t !== first) saveValue(e, f, t || null, values)
    onDone()
  }
  useLeave(() => { if (text !== first) commit() })
  if (f.kind === 'date')
    return (
      <Popover open onOpenChange={(o) => !o && onDone()} className={s.popDate} width={244} trigger={<span className={s.anchor} />}>
        <DatePicker value={v as string | null} clearable={f.nullable} onPick={(d) => { saveValue(e, f, d, values); onDone() }} />
      </Popover>
    )
  if (f.kind === 'select' || f.kind === 'multi') {
    const cur = v === null ? [] : Array.isArray(v) ? v : [String(v)]
    const def = f.prop
    return (
      <Popover open onOpenChange={(o) => !o && onDone()} className={s.pop} width={248} trigger={<span className={s.anchor} />}>
        <OptionPicker
          label={tr('{label} 고르기', { label: f.label })} options={f.options} value={cur} multi={f.kind === 'multi'} plain={f.key === 'project'}
          clearLabel={f.nullable && f.kind === 'select' ? (f.key === 'project' ? tr('프로젝트 없음') : tr('비우기@@값')) : undefined}
          onCreate={f.key === 'tags' ? (l) => l.replace(/^#/, '').toLowerCase() : def ? (l) => addOption(def, l) : undefined}
          onChange={(x) => { saveValue(e, f, f.kind === 'multi' ? (x.length ? x : null) : (x[0] ?? null), values); if (f.kind === 'select') onDone() }}
        />
      </Popover>
    )
  }
  return (
    <Input
      autoFocus className={s.input} value={text} aria-label={tr('{label} 편집', { label: f.label })} inputMode={f.kind === 'number' ? 'decimal' : undefined}
      onChange={(x) => setText(x.target.value)} onFocus={(x) => x.target.select()} onBlur={commit} onPointerDown={(x) => x.stopPropagation()}
      // 여러 칸을 붙여넣으면 표가 처리한다. 쓰던 글은 저장하지 않는다
      onPaste={(x) => { if (isGrid(x.clipboardData.getData('text/plain'))) closed.current = true }}
      onKeyDown={(x) => {
        x.stopPropagation()
        if (enter(x)) { x.preventDefault(); commit() }
        else if (x.key === 'Escape' && !x.nativeEvent.isComposing) { closed.current = true; onDone() }
      }}
    />
  )
}

// ── 사용자 속성 만들기·고치기 ──
export function PropertyForm({ def, projectId, onDone }: { def?: PropertyDef; projectId: string | null; onDone: (saved?: PropertyDef) => void }): ReactElement {
  const [name, setName] = useState(def?.name ?? '')
  const [type, setType] = useState<PropertyType>(def?.type ?? 'text')
  const [options, setOptions] = useState<PropertyOption[]>(def?.options ?? [])
  const [only, setOnly] = useState(def ? def.projectId !== null : projectId !== null)
  const [focusId, setFocusId] = useState<string | null>(null)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => { if (focusId) list.current?.querySelector<HTMLInputElement>(`[data-opt="${focusId}"]`)?.focus() }, [focusId])
  const choice = type === 'select' || type === 'multiSelect'
  const add = (): void => {
    const o = { id: crypto.randomUUID(), label: '', color: OPTION_COLORS[(options.length + 1) % OPTION_COLORS.length]! }
    setOptions([...options, o])
    setFocusId(o.id)
  }
  const patch = (id: string, p: Partial<PropertyOption>): void => setOptions(options.map((o) => (o.id === id ? { ...o, ...p } : o)))
  const shift = (i: number, d: number): void => {
    const next = [...options]
    const [o] = next.splice(i, 1)
    next.splice(i + d, 0, o!)
    setOptions(next)
  }
  const save = async (): Promise<void> => {
    if (!name.trim()) return
    try {
      onDone(await api.properties.saveDef({ ...def, name: name.trim(), type, options: options.filter((o) => o.label.trim()).map((o) => ({ ...o, label: o.label.trim() })), projectId: def && !projectId ? def.projectId : only ? projectId : null }))
    } catch (e) {
      toastError(e)
    }
  }
  const remove = async (): Promise<void> => {
    if (def && (await removeProperty(def))) onDone()
  }
  return (
    <form className={s.form} onSubmit={(e) => { e.preventDefault(); void save() }}>
      <FormField label={tr('이름')}><Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={tr('예: 담당자')} /></FormField>
      <div className={s.row}>{tr('종류')}<Select label={tr('속성 종류')} value={type} options={named(PROP_TYPES)} onChange={setType} /></div>
      {choice && (
        <div>
          <div className={s.row}>{trRich('선택지<button>추가</button>', { button: (x) => <Button size="sm" variant="ghost" icon={Plus} onClick={add}>{x}</Button> })}</div>
          <div className={s.optList} ref={list}>
            {options.map((o, i) => (
              <div key={o.id} className={s.optRow}>
                <Menu trigger={<button type="button" className={s.swatch} aria-label={tr('{label} 색', { label: o.label || tr('선택지') })} style={{ '--c': o.color } as React.CSSProperties}><i /></button>} items={named(OPTION_COLORS.map((c, n) => ({ label: COLOR_LABEL[n]!, color: c, checked: c === o.color, onSelect: () => patch(o.id, { color: c }) })))} />
                <Input data-opt={o.id} value={o.label} placeholder={tr('선택지 이름')} aria-label={tr('선택지 {n}', { n: i + 1 })} onChange={(e) => patch(o.id, { label: e.target.value })} onKeyDown={(e) => { if (enter(e)) { e.preventDefault(); add() } }} />
                <IconButton size="sm" icon={ArrowUp} label={tr('위로')} disabled={i === 0} onClick={() => shift(i, -1)} />
                <IconButton size="sm" icon={ArrowDown} label={tr('아래로')} disabled={i === options.length - 1} onClick={() => shift(i, 1)} />
                <IconButton size="sm" icon={Trash2} label={tr('선택지 삭제')} onClick={() => setOptions(options.filter((x) => x.id !== o.id))} />
              </div>
            ))}
          </div>
        </div>
      )}
      {projectId && <div className={s.row}>{tr('이 프로젝트에서만 사용')}<Switch label={tr('이 프로젝트에서만 사용')} checked={only} onChange={setOnly} /></div>}
      {def && def.type !== type && <p className={cx(s.muted)} style={{ fontSize: 12 }}>{tr('새 종류로 읽을 수 없는 값은 빈 칸으로 보입니다. 종류를 되돌리면 다시 나타납니다.')}</p>}
      <div className={s.row}>
        {def ? <Button size="sm" variant="ghost" icon={Trash2} onClick={() => void remove().catch(toastError)}>{tr('삭제')}</Button> : <span />}
        <Button size="sm" variant="primary" type="submit" disabled={!name.trim()}>{def ? tr('저장') : tr('만들기')}</Button>
      </div>
    </form>
  )
}
