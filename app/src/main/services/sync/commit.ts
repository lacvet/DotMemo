/** 이 컴퓨터에서 바뀐 것을 찾아 버전을 매긴다 */
import { existsSync } from 'node:fs'
import type { Core } from '../../core'
import { FileLocked, isLocked } from '../../locked'
import { sha256File } from '../data/files'
import type { Delayed } from './delayed'
import type { Disk } from './disk'
import { stampAt } from './edited'
import type { Form } from './form'
import { DELETED, hashOf, type Items } from './items'
import type { Fields } from './merge'
import { CHUNK } from './port'
import type { Renewal } from './renew'
import type { SyncStore } from './store'
import { takeTurn } from './turn'
import type { Versions } from './versions'

export interface CommitsPort {
  core: Core
  store: SyncStore
  items: Pick<Items, 'shas' | 'unhashed' | 'withAdded'>
  disk: Pick<Disk, 'fileOf' | 'folderOf' | 'isSwapping'>
  form: Pick<Form, 'noteForm'>
  versions: Pick<Versions, 'commitOne' | 'next'>
  renewal: Pick<Renewal, 'hasHeir' | 'renew'>
  delayed: Pick<Delayed, 'held' | 'later'>
  me: string
  breathe(): Promise<void>
}
export class Commits {
  /** 다시 이었는데 폴더에 있는 같은 첨부와 아직 나누지 못한 것. 먼저 알리면 한 첨부에 두 내용이 생긴다 */
  private unsettled = new Set<string>()

  constructor(private readonly port: CommitsPort) {}

  async commit(): Promise<void> {
    const { core, store, items, versions, delayed, breathe } = this.port
    this.markSnippets()
    this.unsettled = new Set(core.db.all<{ id: string }>(
      "SELECT w.id FROM sync_waiting w JOIN attachments a ON a.id = w.id LEFT JOIN sync_state s ON s.kind = w.kind AND s.id = w.id WHERE w.kind = 'attachment' AND s.id IS NULL"
    ).map((r) => r.id))
    await this.hashFiles()
    for (;;) {
      const list = store.dirty(CHUNK + delayed.held.size + delayed.later.size + this.unsettled.size)
        .filter((d) => !(d.kind === 'attachment' && (this.unsettled.has(d.id) || items.unhashed(d.id))))
      if (!list.length) break
      core.db.tx(() => takeTurn(list, (d) => versions.commitOne(d.kind, d.id)))
      await breathe()
      await this.hashFiles()
    }
  }
  /**
   * 상대가 앱을 올려 새 값을 알게 됐다. 이미 받은 기록에서는 그 값을 버렸으므로, 값이 채워진 기록만 버전을 하나 올려 다시 올린다.
   * 내용은 직전 버전과 같으므로 그것을 기준으로 함께 보낸다. 상대가 그동안 고친 본문과 제대로 합쳐진다.
   */
  async resend(peers: Map<string, number>): Promise<void> {
    const { core, store, items, versions, me, breathe } = this.port
    const ids = items.withAdded()
    for (let i = 0; i < ids.length;) {
      i += core.db.tx(() => takeTurn(ids.slice(i, i + CHUNK), (id) => {
        if (store.isDirty('entry', id)) versions.commitOne('entry', id)
        const st = store.get('entry', id)
        if (!st || st.hash === DELETED) return
        // 아직 올리지 않은 수정은 원래 기준을 그대로 둔다
        const unsent = !st.shared && st.batch === 0
        if (!unsent) store.dropBase(id)
        store.put('entry', id, {
          ...st, version: versions.next(st.version), wire: st.hash, shared: false, source: me, batch: 0,
          base: unsent ? st.base : { version: st.version, fields: st.fields }
        })
      }))
      await breathe()
    }
    core.db.tx(() => peers.forEach((knows, device) => store.setMeta(`knows:${device}`, String(knows))))
  }
  /** 스니펫은 DB가 아니라 파일에 있어 직접 비교한다 */
  private markSnippets(): void {
    const { core, store } = this.port
    // 깨지거나 없어진 파일을 '모두 지웠다'로 알고 다른 컴퓨터의 스니펫까지 지우면 안 된다. 마지막으로 맞춘 내용으로 되살린다
    if (core.snippets.lost) {
      const last = core.db.all<{ id: string; fields: string }>("SELECT id, fields FROM sync_state WHERE kind = 'snippet' AND fields IS NOT NULL")
        .map((r) => [r.id, String((JSON.parse(r.fields) as Fields)['body'])])
      // 처음 맞추는 것이면 되살릴 내용이 없다. 파일은 그대로 두고 받기만 한다
      if (!last.length) return
      core.snippets.repair(Object.fromEntries(last) as Record<string, string>)
    }
    const cur = existsSync(core.paths.snippets) ? core.snippets.stored() : {}
    const known = new Map(core.db.all<{ id: string; hash: string }>("SELECT id, hash FROM sync_state WHERE kind = 'snippet'").map((r) => [r.id, r.hash]))
    for (const [k, body] of Object.entries(cur)) if (known.get(k) !== hashOf({ fields: { body } })) store.mark('snippet', k)
    if (existsSync(core.paths.snippets)) for (const [k, h] of known) if (!(k in cur) && h !== DELETED) store.mark('snippet', k)
  }
  async hashFiles(): Promise<void> {
    const { core, store, items, disk, form, renewal, delayed, breathe } = this.port
    for (const row of core.db.all<{ id: string }>("SELECT id FROM sync_dirty WHERE kind = 'attachment'")) {
      let { id } = row
      if (!items.unhashed(id) || delayed.held.has(id)) continue
      const file = disk.fileOf(id)
      // 붙이자마자 엑셀에서 저장하는 중이다. 없는 파일로 알리지 않는다
      if (!file && disk.isSwapping(disk.folderOf(id))) {
        delayed.later.add(id)
        continue
      }
      try {
        const before = file && stampAt(file)
        const sha = file ? await sha256File(file) : null
        if (sha && renewal.hasHeir(id)) id = renewal.renew(id, sha, file!)
        items.shas.set(id, sha)
        const was = store.fileMark(id)
        // 고쳐 저장한 첨부를 떼었다가 되돌렸다. 다른 컴퓨터가 예전 파일을 갖고 있을 수 있으므로 고친 것으로 알린다
        const edited = was?.startsWith('- ') && was !== `- ${sha}`
        if (file && before && stampAt(file) === before) store.setFileMark(id, edited ? `${before} ${sha}` : before)
        if (file) await form.noteForm(id, file)
      } catch (e) {
        // 읽을 수 있게 되면 올린다. 없는 파일로 적으면 다른 컴퓨터는 파일을 받지 못한다
        if (isLocked(e)) delayed.held.set(id, new FileLocked(file!, e))
        else items.shas.set(id, null)
      }
      await breathe()
    }
  }
}
