/** 맞추기 한 번의 결과를 모아 화면에 알린다 */
import type { DataScope } from '../../../shared/api'
import type { Core } from '../../core'
import type { Kind, SyncStore } from './store'
import { tr } from '../../../shared/i18n'

export interface SyncResult {
  received: number
  sent: number
  /** 같은 곳을 다르게 고쳐 사본을 만든 기록. 첨부면 id는 그 첨부가 붙은 기록이다 */
  conflicts: { id: string; title: string }[]
  /** 합칠 기준을 몰라 나중에 고친 쪽을 쓰고 다른 쪽 본문을 버전 기록에 남긴 기록 */
  kept: { id: string; title: string }[]
  /** 받아서 바뀐 기록 수 */
  entries: number
  /** 이번에 처음 이었다 */
  joined: boolean
  /** 아직 도착하지 않은 것이 있다 */
  waiting: boolean
  /** 다음으로 미룬 첨부와 그 까닭을 알리는 말 */
  held: string | null
  /** 자리는 있지만 목록이 없어 이름을 모르는 컴퓨터 */
  unnamed: string[]
}
const SCOPE: Record<Kind, DataScope> = {
  template: 'templates', project: 'projects', property: 'properties', tag: 'tags', entry: 'entries', attachment: 'attachments',
  reminder: 'reminders', recurring: 'recurring', folder: 'smartFolders', view: 'views', snippet: 'snippets'
}

/** 여러 번에 나누어 받는 동안 화면의 목록을 다시 읽게 하는 간격(ms). 기록이 많으면 한 번 읽는 데도 오래 걸린다 */
const EVERY = 200

export class Report {
  result!: SyncResult
  private touched = new Map<Kind, Set<string>>()
  /** 마지막으로 모두 알린 때 */
  private toldAt = Number.NEGATIVE_INFINITY
  /** 그 뒤로 열어 둔 기록에도 아직 알리지 않은 것이 있다 */
  private fresh = false

  constructor(private core: Core, private store: SyncStore) {}

  /** 새로 맞추기 시작한다. 지난번에 알리지 못한 사본도 함께 알린다 */
  start(): void {
    const untold = this.core.db.all<{ key: string }>("SELECT key FROM sync_meta WHERE key LIKE 'tell/%' ORDER BY rowid").map(({ key }) => key.slice(5))
    this.result = {
      received: 0, sent: 0, conflicts: untold.map((x) => ({ id: x.slice(0, x.indexOf('/')), title: x.slice(x.indexOf('/') + 1) })), kept: [],
      entries: 0, joined: false, waiting: false, held: null, unnamed: []
    }
    this.touched.clear()
    this.fresh = false
    this.toldAt = Number.NEGATIVE_INFINITY
  }
  /** 끝까지 맞췄다. 결과를 돌려주면 사본도 알린 것이다 */
  end(): SyncResult {
    this.core.db.run("DELETE FROM sync_meta WHERE key LIKE 'tell/%'")
    return this.result
  }
  touch(kind: Kind, id: string): void {
    if (kind === 'entry') this.fresh = true
    const s = this.touched.get(kind)
    if (s) s.add(id)
    else this.touched.set(kind, new Set([id]))
  }
  /** 바뀐 것을 모두 알린다 */
  announce(): void {
    for (const [kind, ids] of this.touched) this.core.changed(SCOPE[kind], [...ids])
    if (this.touched.has('entry')) this.core.changed('tasks')
    this.touched.clear()
    this.fresh = false
    this.toldAt = performance.now()
  }
  /**
   * 나누어 하는 일의 사이마다 부른다. 목록은 모아서 알린다.
   * 열어 둔 기록은 바로 알려야 쓰던 글이 예전 본문 위에 쌓이지 않는다
   */
  progress(): void {
    if (!this.touched.size) return
    if (performance.now() - this.toldAt >= EVERY) this.announce()
    else if (this.fresh) this.core.changed('open')
    this.fresh = false
  }
  /** 만든 사본을 알린다. 도중에 멈추거나 꺼지면 다음에 맞출 때 알리도록 적어 둔다 */
  tell(id: string, title: string): void {
    this.store.setMeta(`tell/${id}/${title}`, '')
    if (!this.result.conflicts.some((c) => c.id === id && c.title === title)) this.result.conflicts.push({ id, title })
  }
  tellCopy(entry: string, name: string): void {
    this.tell(entry, this.copyTitle(entry, name))
  }
  copyTitle(entry: string, name: string): string {
    return `${name.normalize('NFC')} (${this.titleOf(entry)})`
  }
  titleOf(entry: string): string {
    return this.core.db.get<{ title: string }>('SELECT title FROM entries WHERE id = ?', [entry])?.title || tr('제목 없음')
  }
}
