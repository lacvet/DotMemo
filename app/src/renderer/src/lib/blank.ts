/** 새 기록의 첫 내용과, 만들고 아무것도 쓰지 않은 기록. 새 기록을 또 만들지 않고 이것을 다시 연다 */
import { api, type EntryCreate, type EntrySummary } from './api'
import { localDate } from './format'

/** 본문을 정하지 않은 새 기록에 채울 템플릿. 프로젝트에 정한 것이 먼저고, 없으면 설정의 기본 템플릿이다 */
export async function startContent(d: EntryCreate): Promise<string | undefined> {
  if (d.content !== undefined) return d.content
  const own = d.projectId ? (await api.projects.list()).find((p) => p.id === d.projectId)?.defaultTemplateId : null
  const id = own || (await api.settings.all())['v5_default_template']
  // 지운 템플릿이면 빈 기록으로 시작한다
  if (!id || !(await api.templates.list()).some((t) => t.id === id)) return undefined
  return api.templates.render(id, d.projectId)
}

const sameTags = (e: EntrySummary, tags: readonly string[] = []): boolean => e.tags.length === tags.length && tags.every((t) => e.tags.some((x) => x.name === t))
/** filled: 템플릿으로 시작한 기록을 찾는 중이라 본문이 있어도 된다 */
export const isBlank = (e: EntrySummary, d: EntryCreate, filled = false): boolean =>
  !e.title.trim() && (filled || (!e.preview && !e.wordCount)) && !e.hasAttachment && !e.icon && !e.cover && e.createdAt === e.updatedAt &&
  !e.isLocked && !e.isArchived && !e.isPinned && e.isFavorite === !!d.isFavorite && e.projectId === (d.projectId ?? null) && e.parentId === (d.parentId ?? null) && sameTags(e, d.tags)

/** 제목·본문·상태를 정하지 않고 만들 때만 찾는다. content는 startContent가 채운 내용이다 */
export async function findBlank(d: EntryCreate, content?: string): Promise<EntrySummary | undefined> {
  if (Object.entries(d).some(([k, v]) => !['projectId', 'parentId', 'tags', 'entryDate', 'isFavorite'].includes(k) && v !== undefined && v !== '')) return undefined
  const date = d.entryDate ?? localDate()
  const found = (await api.entries.list({ dateFrom: date, dateTo: date, sort: 'createdAt' })).filter((e) => isBlank(e, d, !!content))
  if (!content) return found[0]
  for (const e of found) if ((await api.entries.get(e.id))?.content === content) return e
  return undefined
}
