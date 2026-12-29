/** 제목 아래 속성. 기본 속성은 한 줄로, 사용자 속성은 이름과 값을 나란히 보여 준다. */
import { AlignLeft, Calendar, CalendarDays, Check, CircleChevronDown, Clock, ExternalLink, Flag, Folder, Hash, Link, ListChecks, Pencil, Plus, SquareCheck, Trash2, type LucideIcon } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { ENTRY_PRIORITIES, ENTRY_STATUSES, PRIORITY_LABEL, STATUS_LABEL, type Entry, type EntryPatch, type PropertyDef, type PropertyOption, type PropertyType, type PropertyValue } from '../../../../shared/types'
import { api } from '../../lib/api'
import { friendlyDate } from '../../lib/format'
import { useLeave } from '../../lib/leave'
import { useProjectMap, useProjects, usePropertyDefs, usePropertyValues } from '../../lib/queries'
import { removeProperty } from '../../lib/remove-property'
import { toastError } from '../../lib/toast'
import { Button, Chip, Dialog, Dot, Field, IconButton, Input, Menu, Popover, prompt, PRIORITY_COLOR, STATUS_COLOR, StatusMark, Switch } from '../../ui'
import { askEntryTime } from '../views'
import { moveToProject } from './actions'
import { DateField } from './DateField'
import { COLORS, projectMenu } from './menus'
import { TagEditor } from './TagEditor'
import s from './page.module.css'
import { type Msg, named, tr, trLater } from '../../../../shared/i18n'
import { num as shownNumber } from '../../../../shared/i18n/dates'

const save = (p: Promise<unknown>): void => void p.catch(toastError)
export const TYPE_LABEL: Record<PropertyType, Msg> = { text: trLater('텍스트'), number: trLater('숫자'), select: trLater('선택'), multiSelect: trLater('다중 선택'), date: trLater('날짜'), checkbox: trLater('체크박스'), url: trLater('링크') }
const TYPE_ICON: Record<PropertyType, LucideIcon> = { text: AlignLeft, number: Hash, select: CircleChevronDown, multiSelect: ListChecks, date: Calendar, checkbox: SquareCheck, url: Link }

export function Properties({ entry, readOnly }: { entry: Entry; readOnly: boolean }): ReactElement {
  const { data: projects = [] } = useProjects()
  const project = useProjectMap().get(entry.projectId ?? '')
  const { data: defs = [] } = usePropertyDefs(entry.projectId)
  const { data: values } = usePropertyValues([entry.id])
  const update = (patch: EntryPatch): void => save(api.entries.update(entry.id, patch))
  const mine = values?.[entry.id] ?? {}
  const date = <button type="button" disabled={readOnly} className={s.prop} aria-label={tr('날짜: {entryDate}', { entryDate: entry.entryDate })} title={entry.entryDate}><CalendarDays size={14} /><span>{friendlyDate(entry.entryDate)}</span></button>
  const time = [entry.startTime, entry.endTime].filter(Boolean).join('-')
  const projectButton = (
    <button type="button" disabled={readOnly} className={s.prop} aria-label={tr('프로젝트: {name}', { name: project?.name ?? tr('없음') })}>
      {project?.icon ? <span aria-hidden>{project.icon}</span> : project ? <span className={s.projectMark} style={{ background: project.color }} aria-hidden /> : <Folder size={14} />}
      <span className="truncate">{project?.name ?? tr('프로젝트')}</span>
    </button>
  )
  return (
    <div className={s.props} data-readonly={readOnly}>
      <fieldset className={s.propLine} aria-label={tr('속성')}>
        <DateField value={entry.entryDate} onChange={(v) => v && update({ entryDate: v })} trigger={date} />
        <button type="button" disabled={readOnly} className={s.prop} aria-label={tr('시간: {time}', { time: time || tr('없음') })} title={tr('시간을 정하면 시간표에 보입니다')} onClick={() => askEntryTime(entry)}><Clock size={14} /><span>{time || tr('시간')}</span></button>
        <Menu trigger={projectButton} items={() => projectMenu(projects, entry.projectId, (p) => save(moveToProject([entry.id], p?.id ?? null, p?.name ?? tr('미분류'))))} />
        <Menu
          trigger={<button type="button" disabled={readOnly} className={s.prop} aria-label={tr('상태: {STATUS_LABEL}', { STATUS_LABEL: tr(STATUS_LABEL[entry.status]) })}><StatusMark status={entry.status} /><span>{tr(STATUS_LABEL[entry.status])}</span></button>}
          items={ENTRY_STATUSES.map((v) => ({ label: tr(STATUS_LABEL[v]), color: STATUS_COLOR[v], checked: v === entry.status, onSelect: () => update({ status: v }) }))}
        />
        <Menu
          trigger={<button type="button" disabled={readOnly} className={s.prop} aria-label={tr('우선순위: {PRIORITY_LABEL}', { PRIORITY_LABEL: tr(PRIORITY_LABEL[entry.priority]) })}><Flag size={13} style={{ color: entry.priority === 'Normal' ? undefined : PRIORITY_COLOR[entry.priority] }} /><span>{tr(PRIORITY_LABEL[entry.priority])}</span></button>}
          items={ENTRY_PRIORITIES.map((v) => ({ label: tr(PRIORITY_LABEL[v]), color: PRIORITY_COLOR[v], checked: v === entry.priority, onSelect: () => update({ priority: v }) }))}
        />
        <TagEditor entryId={entry.id} tags={entry.tags} disabled={readOnly} onChange={(tags) => update({ tags })} />
        {!readOnly && <AddProperty projectId={entry.projectId} />}
      </fieldset>
      {defs.length > 0 && (
        <dl className={s.custom}>
          {defs.map((d) => (
            <div key={d.id}>
              <dt><PropertyName def={d} projectId={entry.projectId} readOnly={readOnly} /></dt>
              <dd><PropertyField def={d} value={mine[d.id] ?? null} readOnly={readOnly} onChange={(v) => save(api.properties.setValue(entry.id, d.id, v))} /></dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

// ── 사용자 속성 ──
function PropertyName({ def, projectId, readOnly }: { def: PropertyDef; projectId: string | null; readOnly: boolean }): ReactElement {
  const [editing, setEditing] = useState(false)
  const Icon = TYPE_ICON[def.type]
  const body = <><Icon size={14} /><span className="truncate">{def.name}</span></>
  if (readOnly) return <span className={s.propName}>{body}</span>
  return (
    <>
      <Menu
        trigger={<button type="button" className={s.propName} aria-label={tr('{name} 속성 메뉴', { name: def.name })}>{body}</button>}
        items={[
          { label: tr('속성 편집'), icon: Pencil, onSelect: () => setEditing(true) },
          { separator: true },
          { label: tr('속성 삭제'), icon: Trash2, danger: true, onSelect: () => save(removeProperty(def)) }
        ]}
      />
      {editing && <PropertyDialog def={def} projectId={projectId} onClose={() => setEditing(false)} />}
    </>
  )
}
function AddProperty({ projectId }: { projectId: string | null }): ReactElement {
  const [type, setType] = useState<PropertyType | null>(null)
  return (
    <>
      <Menu
        trigger={<IconButton size="sm" icon={Plus} label={tr('속성 추가')} className={s.addProp} />}
        items={[{ heading: tr('속성 종류') }, ...(Object.keys(TYPE_LABEL) as PropertyType[]).map((t) => ({ label: tr(TYPE_LABEL[t]), icon: TYPE_ICON[t], onSelect: () => setType(t) }))]}
      />
      {type && <PropertyDialog type={type} projectId={projectId} onClose={() => setType(null)} />}
    </>
  )
}
function PropertyDialog({ def, type = def?.type ?? 'text', projectId, onClose }: { def?: PropertyDef; type?: PropertyType; projectId: string | null; onClose: () => void }): ReactElement {
  const project = useProjectMap().get(projectId ?? '')
  const [name, setName] = useState(def?.name ?? '')
  const [scoped, setScoped] = useState(def ? def.projectId !== null : false)
  const [options, setOptions] = useState<PropertyOption[]>(def?.options ?? [])
  const hasOptions = type === 'select' || type === 'multiSelect'
  const submit = (): void => {
    if (!name.trim()) return
    save(api.properties.saveDef({ id: def?.id, name: name.trim(), type, projectId: scoped ? (def?.projectId ?? projectId) : null, options: options.filter((o) => o.label.trim()) }).then(onClose))
  }
  const patch = (id: string, p: Partial<PropertyOption>): void => setOptions(options.map((o) => (o.id === id ? { ...o, ...p } : o)))
  return (
    <Dialog
      title={def ? tr('속성 편집') : tr('{TYPE_LABEL} 속성 추가', { TYPE_LABEL: tr(TYPE_LABEL[type]) })}
      width={400}
      onClose={onClose}
      footer={<><Button onClick={onClose}>{tr('취소')}</Button><Button type="submit" form="prop-form" variant="primary" disabled={!name.trim()}>{def ? tr('저장') : tr('추가')}</Button></>}
    >
      <form id="prop-form" className={s.propForm} onSubmit={(e) => { e.preventDefault(); submit() }}>
        <Field label={tr('이름')}><Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={tr('예: 담당자')} /></Field>
        {hasOptions && (
          <div className={s.optionList}>
            <span>{tr('선택지')}</span>
            {options.map((o) => (
              <div key={o.id}>
                <Menu trigger={<button type="button" className={s.colorDot} aria-label={tr('{label} 색', { label: o.label || tr('선택지') })}><Dot color={o.color} /></button>} items={named(COLORS.map((c) => ({ label: c.label, color: c.value, checked: c.value === o.color, onSelect: () => patch(o.id, { color: c.value }) })))} />
                <Input value={o.label} aria-label={tr('선택지 이름')} onChange={(e) => patch(o.id, { label: e.target.value })} />
                <Button variant="ghost" size="sm" onClick={() => setOptions(options.filter((x) => x.id !== o.id))}>{tr('삭제')}</Button>
              </div>
            ))}
            <Button size="sm" icon={Plus} onClick={() => setOptions([...options, newOption('', options.length)])}>{tr('선택지 추가')}</Button>
          </div>
        )}
        {project && (!def || def.projectId === null || def.projectId === projectId) && (
          <div className={s.switchRow}><span>{tr('‘{name}’ 프로젝트에서만 사용', { name: project.name })}</span><Switch label={tr('이 프로젝트에서만 사용')} checked={scoped} onChange={setScoped} /></div>
        )}
      </form>
    </Dialog>
  )
}
const newOption = (label: string, n: number): PropertyOption => ({ id: crypto.randomUUID(), label, color: COLORS[n % COLORS.length]!.value })

export function PropertyField({ def, value, readOnly, onChange }: { def: PropertyDef; value: PropertyValue; readOnly: boolean; onChange: (v: PropertyValue) => void }): ReactElement {
  const label = def.name
  switch (def.type) {
    case 'checkbox':
      // biome-ignore lint/a11y/useSemanticElements: 앱의 체크박스 모양을 쓰기 위한 단추
      return <button type="button" role="checkbox" aria-checked={value === true} aria-label={label} disabled={readOnly} className={s.check} onClick={() => onChange(value === true ? null : true)}>{value === true && <Check size={13} />}</button>
    case 'date':
      return <DateField clearable value={typeof value === 'string' ? value : null} onChange={onChange} trigger={<button type="button" disabled={readOnly} className={s.value} aria-label={label}>{typeof value === 'string' && value ? friendlyDate(value) : <Empty />}</button>} />
    case 'select':
    case 'multiSelect':
      return <OptionField def={def} value={value} readOnly={readOnly} onChange={onChange} />
    default:
      return <TextField def={def} value={value} readOnly={readOnly} onChange={onChange} />
  }
}
const Empty = (): ReactElement => <span className={s.empty}>{tr('비어 있음')}</span>

function TextField({ def, value, readOnly, onChange }: { def: PropertyDef; value: PropertyValue; readOnly: boolean; onChange: (v: PropertyValue) => void }): ReactElement {
  const numeric = def.type === 'number'
  const shown = value === null ? '' : typeof value === 'number' ? shownNumber(value, { maximumFractionDigits: 20 }) : String(value)
  const [draft, setDraft] = useState<string | null>(null)
  const text = draft ?? shown
  const num = Number(text.replace(/,/g, ''))
  const bad = numeric && !!text.trim() && !Number.isFinite(num)
  const commit = (): void => {
    if (draft === null || bad) return
    const t = draft.trim()
    if (t !== shown) onChange(t ? (numeric ? num : t) : null)
    setDraft(null)
  }
  useLeave(commit)
  const url = def.type === 'url' && shown ? (/^[a-z][a-z\d+.-]*:/i.test(shown) ? shown : `https://${shown}`) : null
  return (
    <span className={s.textValue}>
      <input
        className={s.value}
        value={text}
        readOnly={readOnly}
        aria-label={def.name}
        aria-invalid={bad}
        title={bad ? tr('숫자만 입력할 수 있습니다') : undefined}
        placeholder={tr('비어 있음')}
        inputMode={numeric ? 'decimal' : undefined}
        spellCheck={false}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Enter') e.currentTarget.blur()
          else if (e.key === 'Escape' && draft !== null) { e.stopPropagation(); setDraft(null) }
        }}
      />
      {url && /^(https?|mailto):/i.test(url) && <button type="button" className={s.openLink} aria-label={tr('{name} 링크 열기', { name: def.name })} onClick={() => save(api.app.openExternal(url))}><ExternalLink size={13} /></button>}
    </span>
  )
}

function OptionField({ def, value, readOnly, onChange }: { def: PropertyDef; value: PropertyValue; readOnly: boolean; onChange: (v: PropertyValue) => void }): ReactElement {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const multi = def.type === 'multiSelect'
  const ids = Array.isArray(value) ? value : typeof value === 'string' && value ? [value] : []
  const chosen = ids.flatMap((id) => def.options.find((o) => o.id === id) ?? [])
  const q = query.trim()
  const list = def.options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()))
  const pick = (id: string): void => {
    if (multi) onChange(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])
    else { onChange(ids.includes(id) ? null : id); setOpen(false) }
    setQuery('')
  }
  const create = async (): Promise<void> => {
    const o = newOption(q, def.options.length)
    await api.properties.saveDef({ ...def, options: [...def.options, o] })
    pick(o.id)
  }
  const exact = def.options.find((o) => o.label.toLowerCase() === q.toLowerCase())
  const rename = async (o: PropertyOption): Promise<void> => {
    const label = await prompt({ title: tr('선택지 이름 바꾸기'), initial: o.label, confirmLabel: tr('저장') })
    if (label?.trim()) await api.properties.saveDef({ ...def, options: def.options.map((x) => (x.id === o.id ? { ...x, label: label.trim() } : x)) })
  }
  const trigger = <button type="button" disabled={readOnly} className={s.value} aria-label={def.name}>{chosen.length ? chosen.map((o) => <Chip key={o.id} color={o.color}>{o.label}</Chip>) : <Empty />}</button>
  return (
    <Popover trigger={trigger} open={open} onOpenChange={setOpen} width={240}>
      <Input autoFocus value={query} placeholder={tr('찾거나 새로 만들기')} aria-label={tr('선택지 찾기')} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => {
        if (e.key !== 'Enter' || e.nativeEvent.isComposing || !q) return
        e.preventDefault()
        if (exact ?? list[0]) pick((exact ?? list[0]!).id)
        else save(create())
      }} />
      <div className={s.options}>
        {list.map((o) => (
          <div key={o.id} className={s.optionRow}>
            <button type="button" onClick={() => pick(o.id)}><Chip color={o.color}>{o.label}</Chip>{ids.includes(o.id) && <Check size={13} />}</button>
            <button type="button" aria-label={tr('{label} 이름 바꾸기', { label: o.label })} onClick={() => save(rename(o))}><Pencil size={12} /></button>
          </div>
        ))}
        {q && !exact && <button type="button" onClick={() => save(create())}><Plus size={13} /><span>{tr('만들기')}</span><Chip>{q}</Chip></button>}
        {!q && !list.length && <p className={s.quiet}>{tr('이름을 입력해 선택지를 만드세요.')}</p>}
      </div>
    </Popover>
  )
}
