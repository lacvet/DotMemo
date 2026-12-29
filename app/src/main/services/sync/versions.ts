/** 항목 하나에 버전을 매긴다 */
import { type Along, isPart } from './along'
import { isEdited } from './edited'
import { DELETED, hashOf, type Item, type Items } from './items'
import type { Version } from './merge'
import type { Kind, State, SyncStore } from './store'

/** 구버전이 시간대 없이 적은 시각도 글자 순서로 비교할 수 있게 한다 */
const utc = (t: string | undefined, fallback: string): string => {
  const d = new Date(t ?? '')
  return Number.isNaN(d.getTime()) ? fallback : d.toISOString()
}
/** 휴지통에 넣는 것은 수정한 때를 바꾸지 않으므로 둘 가운데 나중을 쓴다. 그러지 않으면 새로 이을 때 휴지통에서 돌아온다 */
export const changedAt = (i: Item | null, fallback: string): string => {
  const trashed = i?.fields['trashed']
  return [utc(i?.updated, fallback), typeof trashed === 'string' ? utc(trashed, '') : ''].sort().at(-1)!
}

export interface VersionsPort {
  store: SyncStore
  items: Pick<Items, 'current' | 'isSeed'>
  along: Pick<Along, 'hasEntry' | 'leave' | 'fresh' | 'forget'>
  /** 이 컴퓨터 */
  me: string
  now(): string
}
export class Versions {
  constructor(private readonly port: VersionsPort) {}

  commitOne(kind: Kind, id: string): void {
    const { store, items, along, me, now } = this.port
    const st = store.get(kind, id)
    const cur = items.current(kind, id, st?.fields, kind === 'attachment' && !!st && !this.isNew(id, st))
    if (st && !cur && isPart(kind)) {
      // 함께 지운 기록부터 매긴다. 그러면 이것도 함께 매겨진다
      const entry = String(st.fields?.['entry'])
      if (store.isDirty('entry', entry) && !along.hasEntry(entry)) {
        this.commitOne('entry', entry)
        if (!store.isDirty(kind, id)) return
      }
    }
    store.clean(kind, id)
    // 맞춘 적 없는 것을 지웠으면 알릴 필요가 없다. 기본 템플릿은 다른 컴퓨터에도 있으므로 예외다
    if (!st && (cur ? items.isSeed(kind, id, cur) : kind !== 'template')) {
      store.dropBase(id)
      if (kind === 'entry' && !cur) along.forget(id)
      return
    }
    const hash = hashOf(cur)
    if (st?.hash === hash) return
    // 이 컴퓨터가 만들어 올린 뒤 처음 고치는 것이면 올렸던 내용이 기준이다
    // 지운 뒤에 같은 id로 새로 만든 기록은 지움이 기준이다. 아직 알리지 않은 지움이어도 그 앞의 판은 기준이 아니다
    const isRemade = kind === 'entry' && !!cur && st?.hash === DELETED
    const base = st && (isRemade || st.shared || (!st.base && st.batch)) ? { version: st.version, fields: st.fields } : (st?.base ?? null)
    // 지웠다고 알릴 때는 글이 필요 없다
    if (kind === 'entry' && (!base || !cur)) store.dropBase(id)
    else if (kind === 'entry') store.baseFromErased(id)
    if (kind === 'entry' && !cur) store.dropPast(id)
    // 예전에 함께 지운 것은 새로 만든 기록의 것이 아니다
    if (isRemade) along.forget(id)
    // 되돌렸을 때 그사이 고친 파일인지 알 수 있게 요약값을 남긴다
    if (kind === 'attachment' && !cur) store.setFileMark(id, typeof st?.fields?.['sha'] === 'string' ? `- ${st.fields['sha']}` : null)
    const left = st && !cur && isPart(kind) ? along.leave(kind, id, st) : null
    store.put(kind, id, {
      version: this.next(st?.version ?? {}), hash, wire: hash, fields: cur?.fields ?? null, at: left ?? (st ? now() : changedAt(cur, now())),
      shared: false, source: me, batch: 0, base
    })
    // 한 번에 매긴다. 사이에 꺼지거나 다른 컴퓨터의 것을 받으면, 함께 지운 것인지 알 수 없게 된다
    if (kind === 'entry' && !cur) for (const x of along.fresh(id)) this.commitOne(x.kind, x.id)
  }
  next(v: Version): Version {
    const { me } = this.port
    return { ...v, [me]: (v[me] ?? 0) + 1 }
  }
  /** 이 컴퓨터가 붙이고 아직 알리지 않은 첨부인지. 고쳐서 바뀐 첨부는 id에 요약값이 들어 있어 파일이 또 바뀌면 새 id가 필요하다 */
  isNew(id: string, st: State): boolean {
    const { store, me } = this.port
    return !st.shared && !st.base && !isEdited(id) && !store.wasSent(id) && Object.keys(st.version).join() === me
  }
  keep(id: string, version: Version, at: string, i: Item | null): void {
    const { store, now } = this.port
    if (i) store.keepPast(id, { version, at, fields: i.fields, content: i.content ?? '' }, now())
  }
}
