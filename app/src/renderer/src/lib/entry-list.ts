/** 기록 목록을 나누어 받고, 다시 받은 목록에서 바뀌지 않은 기록은 전의 것을 그대로 쓴다 */
import { api, type EntryFilter, type EntrySummary, type Part, type Tag } from './api'

type Source = { listPart(f?: EntryFilter): Promise<Part<EntrySummary>>; listMore(id: number): Promise<Part<EntrySummary>>; list(f?: EntryFilter): Promise<EntrySummary[]> }

/** 1만 건을 한 덩어리로 받으면 그동안 화면이 멈춘다. 조각 사이에는 화면이 그려지고 입력을 받는다 */
export async function readEntries(filter: EntryFilter, from: Source = api.entries): Promise<EntrySummary[]> {
  let part = await from.listPart(filter)
  if (part.more === null) return part.items
  const parts = [part.items]
  while (part.more !== null) {
    try {
      part = await from.listMore(part.more)
    } catch {
      // 주 프로세스가 목록을 이미 버렸다. 한 번에 받는다
      return from.list(filter)
    }
    parts.push(part.items)
  }
  return parts.flat()
}

const sameTag = (a: Tag, b: Tag): boolean => a.id === b.id && a.name === b.name && a.color === b.color && a.createdAt === b.createdAt && a.entryCount === b.entryCount
/** 모든 칸을 견준다. 칸을 더하면 여기에도 더한다. 빠뜨리면 tests/unit/entry-list.test.ts가 알린다 */
export const sameEntry = (a: EntrySummary, b: EntrySummary): boolean =>
  a.id === b.id && a.updatedAt === b.updatedAt && a.status === b.status && a.title === b.title && a.preview === b.preview && a.entryDate === b.entryDate &&
  a.startTime === b.startTime && a.endTime === b.endTime && a.projectId === b.projectId && a.parentId === b.parentId && a.icon === b.icon && a.cover === b.cover &&
  a.priority === b.priority && a.isPinned === b.isPinned && a.isFavorite === b.isFavorite && a.isArchived === b.isArchived && a.isLocked === b.isLocked &&
  a.wordCount === b.wordCount && a.wordGoal === b.wordGoal && a.sortOrder === b.sortOrder && a.taskTotal === b.taskTotal && a.taskDone === b.taskDone &&
  a.firstImage === b.firstImage && a.hasAttachment === b.hasAttachment && a.createdAt === b.createdAt && a.deletedAt === b.deletedAt &&
  a.tags.length === b.tags.length && a.tags.every((t, i) => sameTag(t, b.tags[i]!))

/**
 * react-query가 새 목록을 넣기 전에 부른다. 기본 방식은 자리마다 견주어 한 줄이 옮겨 가면 그 아래를 모두 새 것으로 보고, 1만 건에 18ms가 든다.
 * 여기서는 id로 찾아 견준다. 하나도 바뀌지 않았으면 전의 목록을 그대로 돌려준다.
 */
export function shareEntries(before: unknown, next: unknown): unknown {
  if (!Array.isArray(before) || !Array.isArray(next) || !before.length) return next
  const old = before as EntrySummary[]
  const list = next as EntrySummary[]
  let byId: Map<string, EntrySummary> | null = null
  let same = old.length === list.length
  // 조각을 이은 것이라 이 목록은 여기서만 쓴다. 바뀌지 않은 기록만 전의 것으로 바꿔 넣는다
  const out = list.map((e, i) => {
    let was: EntrySummary | undefined = old[i]
    if (was?.id !== e.id) {
      same = false
      byId ??= new Map(old.map((x) => [x.id, x]))
      was = byId.get(e.id)
    }
    if (was && sameEntry(was, e)) return was
    same = false
    return e
  })
  return same ? before : out
}
