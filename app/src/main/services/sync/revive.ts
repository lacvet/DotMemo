/**
 * 한 컴퓨터가 영구 삭제한 기록을 다른 컴퓨터가 고쳤으면 기록은 남는다. 그때 기록과 함께 지운 첨부와 알림도 남긴다.
 * 그러지 않으면 되살아난 기록에서 첨부와 알림만 빠진다
 */
import type { Core } from '../../core'
import { FileLocked } from '../../locked'
import { safeFileName } from '../../repos/attachments'
import { type Along, isPart, type Lost, type Part, PARTS } from './along'
import type { Disk } from './disk'
import { sameFamily } from './edited'
import type { SyncFolder, Wire } from './folder'
import { DELETED, hashOf, type Items } from './items'
import { compare, type Version } from './merge'
import { waitingFor } from './port'
import type { Report } from './report'
import type { Rows } from './rows'
import type { SyncStore } from './store'
import type { Versions } from './versions'

export interface RevivePort {
  core: Core
  store: SyncStore
  folder: Pick<SyncFolder, 'findFile'>
  items: Pick<Items, 'write'>
  disk: Pick<Disk, 'fileOf' | 'targetOf' | 'place'>
  rows: Pick<Rows, 'insert' | 'copyRow' | 'relatives' | 'write'>
  versions: Pick<Versions, 'next'>
  along: Pick<Along, 'entryOf' | 'hasEntry' | 'wasErased' | 'lost' | 'forget'>
  report: Pick<Report, 'touch'>
  me: string
  breathe(): Promise<void>
}
type FileWire = Pick<Wire, 'id' | 'version' | 'fields' | 'at' | 'created'>

/** 파일이 올 때까지 적어 두는 자리 */
const seatOf = ({ id, fields }: FileWire): string => `${safeFileName(String(fields!['entry']))}/${id}`
type Leaving = Pick<Wire, 'kind' | 'id' | 'version' | 'fields' | 'at'>

export class Revive {
  /** 지금 받고 있는, 첨부와 알림을 지우라는 말 */
  private leaving = new Map<string, Leaving[]>()
  /** 지금 받고 있는, 파일이 있는 첨부 */
  private coming: Leaving[] = []
  /** 고쳤지만 보낼 수 없는 첨부. edited: 기록을 남긴다. passed: 이미 한 번 남겼으므로 지운다 */
  readonly edited = new Set<string>()
  readonly passed = new Set<string>()

  constructor(private readonly port: RevivePort) {}

  // ── 고친 컴퓨터 ──
  receive(all: Leaving[]): void {
    this.leaving = Map.groupBy(all.filter((w) => !w.fields && isPart(w.kind)), (w) => `${w.kind}:${w.id}`)
    this.coming = all.filter((w) => w.kind === 'attachment' && typeof w.fields?.['sha'] === 'string')
    this.edited.clear()
    this.passed.clear()
  }
  /** 남긴 기록과 함께 지웠다는 말인지. 그러면 이것도 남긴다. 따로 지운 컴퓨터가 하나라도 있으면 남기지 않는다 */
  isKept(w: Omit<Leaving, 'version'>): boolean {
    if (w.fields || !isPart(w.kind)) return false
    const { along } = this.port
    const entry = along.entryOf(w.kind, w.id)
    return !!entry && along.hasEntry(entry) && [w, ...(this.leaving.get(`${w.kind}:${w.id}`) ?? [])].every((x) => along.wasErased(entry, x.at))
  }
  /**
   * 기록을 지운 컴퓨터(device)가 모르던 첨부. 하나라도 있으면 본문을 고치지 않았어도 기록을 남긴다. 함께 지우면 그 파일은 어디에도 없다.
   * 아는 첨부면 그것도 지웠다고 함께 알렸거나, 그 컴퓨터가 붙인 것이다
   */
  unknown(entry: string, device: string): string[] {
    const { store, disk } = this.port
    const isKnown = (id: string, version: Version): boolean => Object.keys(version).every((d) => d === device)
      || !!this.leaving.get(`attachment:${id}`)?.some((w) => ['same', 'older'].includes(compare(version, w.version)))
    const here = this.filesOf(entry)
    return [
      ...here.filter((id) => {
        if (!disk.fileOf(id)) return false
        const st = store.get('attachment', id)
        return !st || store.isDirty('attachment', id) || this.edited.has(id) || !isKnown(id, st.version)
      }),
      // 다른 컴퓨터가 붙인 것을 지우라는 말과 함께 받았다
      ...this.coming.filter((w) => w.fields!['entry'] === entry && !here.includes(w.id) && store.get('attachment', w.id)?.hash !== DELETED && !isKnown(w.id, w.version)).map((w) => w.id)
    ]
  }
  private filesOf(entry: string): string[] {
    return this.port.core.db.all<{ id: string }>('SELECT id FROM attachments WHERE entry_id = ?', [entry]).map((r) => r.id)
  }
  /** 지우라는 말을 받고도 아직 지우지 못한 첨부가 있는지 */
  hasLeaving(entry: string): boolean {
    return !!this.leaving.size && this.filesOf(entry).some((id) => this.leaving.has(`attachment:${id}`) && !this.passed.has(id))
  }
  /** 기록을 지운 컴퓨터에도 가도록 다시 알린다. 이미 받았어도 붙일 기록이 없어 놓지 못했다 */
  tellAgain(ids: string[]): void {
    const { store, versions, me } = this.port
    for (const id of ids) {
      const st = store.get('attachment', id)
      // 아직 알리지 않은 것은 어차피 올리고, 지우라는 말이 온 것은 그것을 받을 때 알린다
      if (!st || st.batch === 0 || store.isDirty('attachment', id) || this.leaving.has(`attachment:${id}`)) continue
      store.put('attachment', id, { ...st, version: versions.next(st.version), shared: false, source: me, batch: 0, base: { version: st.version, fields: st.fields } })
    }
  }

  // ── 지운 컴퓨터 ──
  /** 이 컴퓨터가 지운 기록이 되살아난다. 도중에 꺼져도 다음에 이어서 되찾게 적어 둔다 */
  note(entry: string): void {
    this.port.store.setMeta(`back/${entry}`, '')
  }
  /** 되살아난 기록과 함께 지웠던 것을 되찾는다. 지웠다는 말을 올리기 전에 부른다 */
  async mend(): Promise<void> {
    const { store, along, breathe } = this.port
    for (const [id, value] of store.metas('fill/')) await this.fill(id, JSON.parse(value) as FileWire)
    for (const entry of store.metas('back/').keys()) {
      // 그사이 다시 지웠으면 다음에 되살아날 때 되찾는다
      if (along.hasEntry(entry)) {
        for (const { kind, id, lost } of along.lost(entry)) {
          // 다른 컴퓨터가 따로 지운 것이면 되찾지 않는다
          const isWanted = !lost.also?.some((at) => !along.wasErased(entry, at))
          if (isWanted && this.isLost(kind, id, entry)) await this.takeBack(kind, id, lost)
          await breathe()
        }
        along.forget(entry)
      }
      store.dropMeta(`back/${entry}`)
    }
  }
  private async takeBack(kind: Part, id: string, lost: Lost): Promise<void> {
    const { core, store, items, rows, report } = this.port
    const { fields, created, at } = lost
    if (kind === 'reminder') {
      rows.write(() => {
        items.write(kind, id, { fields, created })
        this.undo(kind, id, lost)
      })
      report.touch(kind, id)
      return
    }
    const w: FileWire = { id, version: lost.version, fields, at, created }
    const file = await this.fetch(w)
    core.db.tx(() => {
      if (!this.isLost(kind, id, String(fields['entry']))) return
      rows.insert({ kind, ...w }, file)
      this.undo(kind, id, lost)
      if (file || typeof fields['sha'] !== 'string') return
      // 빈자리에 같은 이름의 새 파일을 붙여도 섞이지 않게, 파일이 올 때까지 다른 이름을 적어 둔다
      core.db.run('UPDATE attachments SET file_path = ? WHERE id = ?', [seatOf(w), id])
      // 지울 때 적은 표시가 남아 있으면 고친 파일로 안다
      store.setFileMark(id, null)
      store.setMeta(`fill/${id}`, JSON.stringify(w))
    })
  }
  /** 지운 적이 없던 것으로 되돌린다. 지웠다는 말이 이미 나갔으면 그보다 새 버전으로 알린다 */
  private undo(kind: Part, id: string, { version, fields, at, seq }: Lost): void {
    const { store, versions, me } = this.port
    const gone = store.get(kind, id)!
    const isUntold = store.meta('seq') === seq && gone.batch === 0 && compare(gone.version, versions.next(version)) === 'same'
    const hash = hashOf({ fields })
    const next: Version = isUntold ? version : versions.next(gone.version)
    store.put(kind, id, { version: next, hash, wire: hash, fields, at, shared: isUntold, source: me, batch: 0, base: isUntold ? null : { version, fields } })
  }
  /** 되찾을 때 폴더에 없던 파일이 왔으면 놓는다 */
  private async fill(id: string, w: FileWire): Promise<void> {
    const { core, store, disk, rows } = this.port
    const isEmpty = (): boolean => !!core.attachments.get(id) && !disk.fileOf(id)
    /** 기다리는 동안 다른 기록에 합쳐 생긴 첨부. 같은 파일을 가리킨다 */
    const copies = (): { id: string }[] => core.db.all('SELECT id FROM attachments WHERE file_path = ? AND id <> ?', [seatOf(w), id])
    const file = isEmpty() || copies().length ? await this.fetch(w) : null
    core.db.tx(() => {
      const others = copies()
      if ((isEmpty() || others.length) && !file) return
      if (isEmpty()) rows.insert({ kind: 'attachment', ...w }, file)
      for (const x of others) rows.copyRow({ ...core.attachments.get(x.id)!, filePath: file! }, x.id, String(w.fields!['sha']), file!, false)
      store.dropMeta(`fill/${id}`)
    })
  }
  private async fetch({ fields }: FileWire): Promise<string | null> {
    const { folder, disk } = this.port
    const { sha, size, path } = fields!
    if (typeof sha !== 'string' || typeof path !== 'string') return null
    const target = disk.targetOf(path)
    const source = target && (await folder.findFile(sha, Number(size)))
    return source ? disk.place(source, target, sha).catch((e) => {
      if (e instanceof FileLocked) return null
      throw e
    }) : null
  }
  /** 아직 지워져 있고, 다른 컴퓨터가 보내 줄 것도 없는지. 고친 첨부가 왔거나 오는 중이면 예전 첨부는 필요 없다 */
  private isLost(kind: Part, id: string, entry: string): boolean {
    const { core, store, along, rows } = this.port
    return along.hasEntry(entry) && store.get(kind, id)?.hash === DELETED && !core.db.get(`SELECT 1 AS x FROM ${PARTS[kind]} WHERE id = ?`, [id])
      && !(kind === 'attachment' && rows.relatives(id, entry).length)
      && !waitingFor(this.port).some(({ w }) => w.kind === kind && w.fields && (w.id === id || (kind === 'attachment' && sameFamily(w.id, id))))
  }
}
