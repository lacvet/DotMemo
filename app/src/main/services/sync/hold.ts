/**
 * 영구 삭제하라는 말을 미루는 일. 지워도 되는지 아직 모르는 기록이 있으면 그 기록에 달린 것과 가리키는 것까지 함께 미룬다.
 * 기록만 미루면 첨부와 알림이 먼저 없어지고, 가리키던 것이 없어져 비운 연결을 고친 것으로 보아 지운 기록이 되살아난다
 */
import type { Core } from '../../core'
import type { Along } from './along'
import type { Wire } from './folder'
import { type SyncPort, wait } from './port'

export interface HoldPort extends Pick<SyncPort, 'core'> {
  core: Core
  along: Pick<Along, 'entryOf'>
}
const keyOf = (w: Pick<Wire, 'kind' | 'id'>): string => `${w.kind}:${w.id}`

export class Hold {
  private readonly held = new Set<Wire>()

  /** from: 받은 것마다 그것을 올린 컴퓨터 */
  constructor(private readonly port: HoldPort, private readonly from: Map<Wire, string>) {}

  add(w: Wire): void {
    this.held.add(w)
  }
  /** erase 가운데 미룬 것과 이어진 것을 함께 미룬다. 돌려주는 값: 지금 지울 것 */
  split(erase: Wire[]): Wire[] {
    if (!this.held.size) return erase
    const all = Map.groupBy(erase, keyOf)
    // 도는 동안 늘어난 것도 차례가 온다. 상위의 상위까지 따라간다
    for (const w of this.held) for (const key of this.near(w)) for (const x of all.get(key) ?? []) this.held.add(x)
    return erase.filter((w) => !this.held.has(w))
  }
  /** 미룬 기록과 함께 지운 첨부인지 */
  isPart(w: Wire): boolean {
    if (w.fields || w.kind !== 'attachment' || !this.held.size) return false
    const entry = this.port.along.entryOf(w.kind, w.id)
    return [...this.held].some((x) => x.kind === 'entry' && x.id === entry && this.from.get(x) === this.from.get(w))
  }
  /** 다음에 다시 보게 적어 둔다 */
  save(): void {
    const { core } = this.port
    if (this.held.size) core.db.tx(() => { for (const w of this.held) wait(this.port, { w, device: this.from.get(w)! }) })
  }

  /** 이것에 달린 것과 이것이 가리키는 것. 첨부는 파일을 옮기는 차례에 따로 본다 */
  private near({ kind, id }: Wire): string[] {
    const list = (to: string, sql: string): string[] => this.port.core.db.all<{ x: string | null }>(sql, [id]).flatMap(({ x }) => (x ? [`${to}:${x}`] : []))
    if (kind === 'project') return list('project', 'SELECT parent_id AS x FROM projects WHERE id = ?')
    if (kind !== 'entry') return []
    return [
      ...list('reminder', 'SELECT id AS x FROM reminders WHERE entry_id = ?'),
      ...list('entry', 'SELECT parent_id AS x FROM entries WHERE id = ?'),
      ...list('project', 'SELECT project_id AS x FROM entries WHERE id = ?'),
      ...list('property', 'SELECT property_id AS x FROM property_values WHERE entry_id = ?'),
      ...list('tag', 'SELECT LOWER(t.name) AS x FROM entry_tags e JOIN tags t ON t.id = e.tag_id WHERE e.entry_id = ?')
    ]
  }
}
