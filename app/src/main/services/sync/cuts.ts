/**
 * 이미 지운 것을 가리켜 비워 둔 값.
 * 다른 컴퓨터가 고쳐 되살아나면 받은 그대로 되돌린다. 그러지 않으면 이 컴퓨터에서만 연결이 끊긴 채 남는다
 */
import { DELETED, hashOf, type Item, type Items, trim } from './items'
import { compare, type Version } from './merge'
import type { Report } from './report'
import type { Rows } from './rows'
import type { Kind, SyncStore } from './store'
import { takeTurn } from './turn'

export interface CutsPort {
  store: SyncStore
  items: Pick<Items, 'coming' | 'read' | 'write' | 'breakCycles'>
  rows: Pick<Rows, 'write'>
  report: Pick<Report, 'touch'>
  breathe(): Promise<void>
}
/** 받은 내용. 본문은 기록에 그대로 있으므로 적지 않는다 */
type Kept = Omit<Item, 'content'> & { version: Version }
const split = (x: string): [Kind, string] => [x.slice(0, x.indexOf(':')) as Kind, x.slice(x.indexOf(':') + 1)]

export class Cuts {
  constructor(private readonly port: CutsPort) {}

  /** gone: 가리키던 것(`종류:id`). 버전을 매긴 뒤에 부른다 */
  keep(kind: Kind, id: string, i: Item, gone: string[]): void {
    const { store } = this.port
    const kept: Kept = { fields: i.fields, created: i.created, updated: i.updated, version: store.get(kind, id)!.version }
    for (const x of gone) store.setMeta(`cut/${x}/${kind}:${id}`, JSON.stringify(kept))
  }
  /** 가리키던 것이 되살아났으면 되돌린다 */
  async mend(): Promise<void> {
    const { store, items, rows, breathe } = this.port
    const back = new Map<string, boolean>()
    const isBack = (x: string): boolean => {
      if (!back.has(x)) back.set(x, store.get(...split(x))?.hash !== DELETED)
      return back.get(x)!
    }
    const list = [...store.metas('cut/')].map(([key, value]) => {
      const at = key.indexOf('/')
      return { key, value, to: key.slice(0, at), of: key.slice(at + 1) }
    }).filter((x) => isBack(x.to))
    if (!list.length) return
    items.coming = new Set()
    for (let i = 0; i < list.length;) {
      rows.write(() => {
        i += takeTurn(list.slice(i), ({ key, value, of }) => {
          store.dropMeta(`cut/${key}`)
          this.restore(...split(of), JSON.parse(value) as Kept)
        })
      })
      await breathe()
    }
  }
  private restore(kind: Kind, id: string, { version, ...i }: Kept): void {
    const { store, items, report } = this.port
    const st = store.get(kind, id)
    // 그 뒤로 바뀌었으면 비운 것까지 다른 컴퓨터에 알렸다
    if (!st || store.isDirty(kind, id) || compare(st.version, version) !== 'same') return
    const item = { ...i, content: items.read(kind, id)?.content }
    const gone = items.write(kind, id, item)
    const now = trim(items.read(kind, id), st.fields, i.fields)
    store.put(kind, id, { ...st, hash: hashOf(now), fields: now?.fields ?? null })
    store.clean(kind, id)
    if (gone.length) this.keep(kind, id, item, gone)
    if (kind === 'entry' || kind === 'project') items.breakCycles(kind, [id])
    report.touch(kind, id)
  }
}
