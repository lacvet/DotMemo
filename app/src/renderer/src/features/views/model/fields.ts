/** 기록의 기본 속성과 사용자 속성을 같은 모양(Field)으로 다룬다. 필터·정렬·묶기·표 편집이 모두 이 정의를 쓴다. */
import { localDate } from '../../../../../shared/text'
import {
  ENTRY_PRIORITIES, ENTRY_STATUSES, PRIORITY_LABEL, STATUS_LABEL,
  type EntryCreate, type EntryPatch, type EntrySummary, type Project, type PropertyDef, type PropertyOption, type PropertyType, type PropertyValue, type PropertyValues, type Tag
} from '../../../../../shared/types'
import { type Msg, tr, trLater } from '../../../../../shared/i18n'

export type FieldKind = 'text' | 'url' | 'number' | 'select' | 'multi' | 'date' | 'bool'
export interface Field {
  key: string
  label: string
  kind: FieldKind
  options: PropertyOption[]
  editable: boolean
  /** 비울 수 있는 값인지 */
  nullable: boolean
  prop?: PropertyDef
}
export type Value = string | number | boolean | string[] | null
export type ValueMap = Record<string, PropertyValues>

/** 속성 종류와 화면에 적는 이름 */
export const PROP_TYPES: readonly { value: PropertyType; label: Msg }[] = [
  { value: 'text', label: trLater('글자') }, { value: 'number', label: trLater('숫자') }, { value: 'select', label: trLater('선택') }, { value: 'multiSelect', label: trLater('여러 개 선택') },
  { value: 'date', label: trLater('날짜') }, { value: 'checkbox', label: trLater('체크박스') }, { value: 'url', label: trLater('링크') }
]
/** 새 선택지에 차례로 주는 색 */
export const OPTION_COLORS = ['#94A3B8', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6'] as const
export const STATUS_HUE = { Active: 'var(--info)', Waiting: 'var(--warning)', Done: 'var(--success)', Hold: 'var(--text-2)' } as const
export const PRIORITY_HUE = { Low: 'var(--text-2)', Normal: 'var(--info)', High: 'var(--warning)', Critical: 'var(--danger)' } as const
const KIND: Record<PropertyType, FieldKind> = { text: 'text', number: 'number', select: 'select', multiSelect: 'multi', date: 'date', checkbox: 'bool', url: 'url' }

/** 하위 프로젝트는 '상위 / 하위'로 표시한다 */
export function projectPath(p: Project, byId: ReadonlyMap<string, Project>): string {
  const names = [p.name]
  let cur = p.parentId ? byId.get(p.parentId) : undefined
  for (let i = 0; cur && i < 10; i++) {
    names.unshift(cur.name)
    cur = cur.parentId ? byId.get(cur.parentId) : undefined
  }
  return names.join(' / ')
}

export function buildFields(projects: readonly Project[], tags: readonly Tag[], defs: readonly PropertyDef[]): Field[] {
  const byId = new Map(projects.map((p) => [p.id, p]))
  const f = (key: string, label: string, kind: FieldKind, o: Partial<Field> = {}): Field => ({ key, label, kind, options: [], editable: true, nullable: false, ...o })
  return [
    f('title', tr('제목'), 'text'),
    f('status', tr('상태'), 'select', { options: ENTRY_STATUSES.map((s) => ({ id: s, label: tr(STATUS_LABEL[s]), color: STATUS_HUE[s] })) }),
    f('priority', tr('우선순위'), 'select', { options: ENTRY_PRIORITIES.map((p) => ({ id: p, label: tr(PRIORITY_LABEL[p]), color: PRIORITY_HUE[p] })) }),
    f('project', tr('프로젝트'), 'select', { nullable: true, options: projects.map((p) => ({ id: p.id, label: projectPath(p, byId), color: p.color })) }),
    f('tags', tr('태그'), 'multi', { nullable: true, options: tags.map((t) => ({ id: t.name, label: t.name, color: t.color })) }),
    f('entryDate', tr('날짜'), 'date'),
    f('updatedAt', tr('수정일'), 'date', { editable: false }),
    f('createdAt', tr('생성일'), 'date', { editable: false }),
    f('wordCount', tr('단어 수'), 'number', { editable: false }),
    f('tasks', tr('할 일 진행률'), 'number', { editable: false, nullable: true }),
    f('favorite', tr('즐겨찾기'), 'bool'),
    f('pinned', tr('고정@@상태'), 'bool'),
    f('attachment', tr('첨부'), 'bool', { editable: false }),
    f('preview', tr('본문 미리보기'), 'text', { editable: false, nullable: true }),
    ...defs.map((d) => f(`prop:${d.id}`, d.name, KIND[d.type], { nullable: true, options: d.options, prop: d }))
  ]
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
/** 속성 종류를 바꾼 뒤에도 남아 있는 옛 값을 새 종류에 맞게 읽는다. 맞지 않으면 빈 값으로 본다. */
export function coerce(v: PropertyValue | undefined, kind: FieldKind, options: readonly PropertyOption[]): Value {
  if (v === undefined || v === null || v === '') return kind === 'bool' ? false : null
  const label = (x: string): string => options.find((o) => o.id === x)?.label ?? x
  switch (kind) {
    case 'bool': return v === true || v === 'true'
    case 'number': {
      const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : Number.NaN
      return Number.isFinite(n) ? n : null
    }
    case 'date': return typeof v === 'string' && DATE_RE.test(v.slice(0, 10)) ? v.slice(0, 10) : null
    case 'select': {
      const x = Array.isArray(v) ? v[0] : String(v)
      return options.some((o) => o.id === x) ? x! : null
    }
    case 'multi': {
      const xs = (Array.isArray(v) ? v : [String(v)]).filter((x) => options.some((o) => o.id === x))
      return xs.length ? xs : null
    }
    default: return Array.isArray(v) ? v.map(label).join(', ') : String(v)
  }
}

export function readValue(e: EntrySummary, f: Field, values: ValueMap): Value {
  if (f.prop) return coerce(values[e.id]?.[f.prop.id], f.kind, f.options)
  switch (f.key) {
    case 'title': return e.title || null
    case 'status': return e.status
    case 'priority': return e.priority
    case 'project': return e.projectId
    case 'tags': return e.tags.length ? e.tags.map((t) => t.name) : null
    case 'entryDate': return e.entryDate
    case 'updatedAt': return localDate(new Date(e.updatedAt))
    case 'createdAt': return localDate(new Date(e.createdAt))
    case 'wordCount': return e.wordCount
    case 'tasks': return e.taskTotal ? Math.round((e.taskDone / e.taskTotal) * 100) : null
    case 'favorite': return e.isFavorite
    case 'pinned': return e.isPinned
    case 'attachment': return e.hasAttachment
    case 'preview': return e.preview || null
    default: return null
  }
}

/** 카드와 막대에 적을 만한 값인지. 새 기록에 저절로 붙는 상태와 우선순위, 빈 값은 적지 않는다 */
export function isTold(e: EntrySummary, f: Field, props?: PropertyValues): boolean {
  if ((f.key === 'status' && e.status === 'Active') || (f.key === 'priority' && e.priority === 'Normal')) return false
  const v = readValue(e, f, f.prop && props ? { [e.id]: props } : {})
  return v !== null && v !== false && !(Array.isArray(v) && !v.length)
}

/** 값 하나를 바꾸는 쓰기. 기본 속성은 patch, 사용자 속성은 prop */
export interface Change {
  patch?: EntryPatch
  prop?: { id: string; value: PropertyValue }
}
export function changeFor(f: Field, v: Value): Change | null {
  if (!f.editable) return null
  if (f.prop) return { prop: { id: f.prop.id, value: v === false ? null : v } }
  switch (f.key) {
    case 'title': return { patch: { title: String(v ?? '') } }
    case 'status': return v ? { patch: { status: v as EntrySummary['status'] } } : null
    case 'priority': return v ? { patch: { priority: v as EntrySummary['priority'] } } : null
    case 'project': return { patch: { projectId: (v as string) || null } }
    case 'tags': return { patch: { tags: (v as string[] | null) ?? [] } }
    case 'entryDate': return typeof v === 'string' && DATE_RE.test(v) ? { patch: { entryDate: v } } : null
    case 'favorite': return { patch: { isFavorite: !!v } }
    case 'pinned': return { patch: { isPinned: !!v } }
    default: return null
  }
}
/** changeFor 결과들을 새 기록의 초기값으로 합친다 */
export function mergeCreate(base: EntryCreate, changes: readonly (Change | null)[]): { data: EntryCreate; props: { id: string; value: PropertyValue }[] } {
  const data: EntryCreate = { ...base }
  const props: { id: string; value: PropertyValue }[] = []
  for (const c of changes) {
    if (c?.prop && c.prop.value !== null) props.push(c.prop)
    if (c?.patch) {
      const tags = c.patch.tags ? [...new Set([...(data.tags ?? []), ...c.patch.tags])] : data.tags
      Object.assign(data, c.patch, { tags })
    }
  }
  return { data, props }
}
