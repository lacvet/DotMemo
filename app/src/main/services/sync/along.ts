/**
 * 기록을 영구 삭제하면 첨부와 알림도 함께 지워진다. 사용자가 따로 지운 것과 가려 적어 둔다.
 * 그래야 다른 컴퓨터가 고친 기록이 되살아날 때 함께 지운 것만 되찾는다
 */
import type { Core } from '../../core'
import type { Wire } from './folder'
import { DELETED } from './items'
import type { Fields, Version } from './merge'
import type { Kind, State, SyncStore } from './store'

export const PARTS = { attachment: 'attachments', reminder: 'reminders' } as const
export type Part = keyof typeof PARTS
export const isPart = (kind: Kind): kind is Part => kind in PARTS

/** 함께 지운 것의 마지막 내용 */
export interface Lost {
  version: Version
  fields: Fields
  at: string
  created?: string
  /** 다른 컴퓨터도 지웠으면 그 때. 그 컴퓨터가 기록과 함께 지운 것이 아니면 되찾지 않는다 */
  also?: string[]
  /** 지웠다고 적을 때까지 쓴 묶음 번호. 그대로면 지웠다는 말을 아직 올리지 않았다 */
  seq: string
}
/** 지웠다는 말에서 함께 지운 것은 기록과 때가 똑같고, 먼저 따로 지운 것은 이만큼 앞선다. 받는 컴퓨터는 이것으로 둘을 가린다 */
const BEFORE = 1000
/** 트리거는 만든 때를 적고, 버전을 매길 때 Lost로 바꾼다 */
const isKeptValue = (value: string): boolean => value.startsWith('{')
const split = (key: string): { kind: Part; id: string } => ({ kind: key.slice(0, key.indexOf(':')) as Part, id: key.slice(key.indexOf(':') + 1) })

export class Along {
  constructor(private readonly core: Pick<Core, 'db'>, private readonly store: SyncStore) {}

  /** 지금 이것이 달린 기록 */
  entryOf(kind: Part, id: string): string | null {
    return this.core.db.get<{ entry_id: string | null }>(`SELECT entry_id FROM ${PARTS[kind]} WHERE id = ?`, [id])?.entry_id ?? null
  }
  hasEntry(entry: string): boolean {
    return !!this.core.db.get('SELECT 1 AS x FROM entries WHERE id = ?', [entry])
  }
  /** 트리거가 적어 두었고 아직 버전을 매기지 않은 것. 기록을 지웠다고 버전을 매긴 바로 뒤에 함께 매긴다 */
  fresh(entry: string): { kind: Part; id: string }[] {
    const { store } = this
    const all = [...store.metas(`with/${entry}/`)]
    // 전에 지웠을 때의 것이다. 되찾다가 꺼졌으면 아직 필요하다
    if (store.meta(`back/${entry}`) === null) for (const [key, value] of all) if (isKeptValue(value)) store.dropMeta(`with/${entry}/${key}`)
    return all.filter(([, value]) => !isKeptValue(value)).map(([key]) => split(key)).filter((x) => store.isDirty(x.kind, x.id))
  }
  /**
   * 첨부나 알림을 지웠다고 버전을 매기기 직전에 부른다. 기록을 지운 것부터 버전을 매긴 뒤여야 한다. 함께 지운 것이면 되찾을 내용을 적는다.
   * 돌려주는 값: 지운 때. 기록이 남아 있으면 null
   */
  leave(kind: Part, id: string, st: State): string | null {
    const { store } = this
    const entry = st.fields?.['entry']
    if (typeof entry !== 'string') return null
    // 지울 때 트리거가 적었다(store.ts)
    const key = `with/${entry}/${kind}:${id}`
    const created = store.meta(key)
    if (this.hasEntry(entry)) {
      if (created !== null) store.dropMeta(key)
      return null
    }
    const erased = store.get('entry', entry)
    const at = erased?.hash === DELETED ? erased.at : null
    if (created === null || isKeptValue(created)) return at && new Date(Date.parse(at) - BEFORE).toISOString()
    // 아무 데도 보낸 적이 없으면 파일도 이 컴퓨터에만 있었다. 되찾을 수 없다
    if (!st.shared && !st.base && st.batch === 0 && !store.wasSent(id)) store.dropMeta(key)
    else store.setMeta(key, JSON.stringify({ version: st.version, fields: st.fields!, at: st.at, created: created || undefined, seq: store.meta('seq')! } satisfies Lost))
    return at
  }
  /** 다른 컴퓨터가 at에 이 기록을 지웠다. 함께 지웠다는 말이 나중에 오더라도 알아보게 적어 둔다 */
  erased(entry: string, at: string): void {
    this.store.setMeta(`erased/${entry}/${at}`, '')
  }
  wasErased(entry: string, at: string): boolean {
    return this.store.meta(`erased/${entry}/${at}`) !== null
  }
  /**
   * 이 컴퓨터에서 이미 지운 것을 다른 컴퓨터도 지웠다. 돌려주는 값: 두 말을 합친 때.
   * 하나라도 따로 지운 것이면 그 때를 남긴다. isWhole: 그 컴퓨터가 올린 것을 모두 읽었는지. 덜 읽었으면 기록을 지웠다는 말이 아직 오지 않았을 수 있다
   */
  also(w: Pick<Wire, 'kind' | 'id' | 'at' | 'base'>, st: State, me: string, isWhole: boolean): string {
    const { store } = this
    const last = [st.at, w.at].sort().at(-1)!
    if (w.kind === 'entry' && this.lost(w.id).length) this.erased(w.id, w.at)
    if (!isPart(w.kind)) return last
    const entry = String((w.base ?? st.base)?.fields?.['entry'])
    const key = `with/${entry}/${w.kind}:${w.id}`
    const value = store.meta(key)
    if (!value || !isKeptValue(value)) return st.source === me ? st.at : last
    const lost = JSON.parse(value) as Lost
    store.setMeta(key, JSON.stringify({ ...lost, also: [...new Set([...(lost.also ?? []), w.at])] } satisfies Lost))
    return isWhole && !this.wasErased(entry, w.at) ? w.at : last
  }
  /** 이 기록과 함께 지운 것 */
  lost(entry: string): { kind: Part; id: string; lost: Lost }[] {
    return [...this.store.metas(`with/${entry}/`)].filter(([, value]) => isKeptValue(value)).map(([key, value]) => ({ ...split(key), lost: JSON.parse(value) as Lost }))
  }
  forget(entry: string): void {
    for (const key of this.store.metas(`with/${entry}/`).keys()) this.store.dropMeta(`with/${entry}/${key}`)
  }
}
