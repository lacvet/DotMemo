/**
 * 두 컴퓨터 맞추기의 순서: 내 변경에 버전을 매기고 → 다른 컴퓨터의 변경을 받아 합치고 → 내 변경을 올린다.
 * DB를 다루는 구간은 모두 동기 코드라 도중에 사용자의 저장이 끼어들지 않는다.
 */
import type { Core } from '../../core'
import type { Opened } from './edited'
import type { SyncFolder, Wire } from './folder'
import { assemble, type Parts } from './parts'
import { adoptLate, forsake, type Released, type ReleasePort, release } from './release'
import type { SyncResult } from './report'
import type { SyncStore } from './store'
import { dueOf, refill, tidy } from './tidy'

export type { SyncResult } from './report'

export interface EngineOptions {
  name: string
  platform: string
  /** 편집 중인 내용을 저장한다 */
  flush(): Promise<unknown>
  now?(): Date
  /** 앱을 끝내거나 데이터를 바꾸려고 멈춰야 하는지 */
  stopped?(): boolean
  /** 앱을 끝내기 전의 마지막 맞추기인지. 자주 바뀌어 모아 두던 첨부도 보낸다 */
  last?(): boolean
  /** 앱에서 연 첨부. 첨부가 바뀌면 여기에도 적는다 */
  opened?: Opened
  /** 묶음을 쓰기 직전. 이미 쓴 번호면 막는다 */
  beforeWrite?(seq: number): void
}
/** 멈춰 달라는 요청으로 끝났다. 다음에 이어서 한다 */
export class SyncStopped extends Error {}

export class SyncEngine {
  private readonly parts: Parts
  private readonly port: ReleasePort

  constructor(private core: Core, private store: SyncStore, private folder: SyncFolder, private opts: EngineOptions) {
    const now = (): string => (opts.now?.() ?? new Date()).toISOString()
    const breathe = (): Promise<void> => this.breathe()
    this.parts = assemble({ core, store, folder, opened: opts.opened, options: opts, now, breathe, flush: () => opts.flush(), last: () => !!opts.last?.() })
    const { disk, rows, peers, delayed, publisher } = this.parts
    this.port = {
      core, store, folder, now, breathe,
      locate: (id) => disk.fileOf(id),
      canPlace: (w) => !!disk.targetOf(String(w.fields!['path'])) || rows.relatives(w.id, String(w.fields!['entry'])).length > 0,
      isUnsure: () => peers.older.includes(null),
      receive: (wires, device) => this.receive(wires, device),
      publish: () => publisher.publish(),
      reason: () => delayed.reason([], { often: new Set() })
    }
  }
  /** 다른 일에 차례를 넘기고, 멈춰 달라는 요청이 있었으면 끝낸다. DB는 항상 구간 단위로 온전하다 */
  private async breathe(): Promise<void> {
    await new Promise((r) => setImmediate(r))
    if (this.opts.stopped?.()) throw new SyncStopped()
  }

  /** folderId: 처음 연결할 때 확인한 폴더의 표시 */
  async run(folderId: string): Promise<SyncResult> {
    const { report, items, delayed, arrivals, disk, peers, commits, cuts, revive, publisher } = this.parts
    report.start()
    items.shas.clear()
    delayed.start()
    arrivals.follows.clear()
    disk.start()
    peers.start()
    const joining = this.store.meta('joined') !== '1'
    // 폴더가 끊겨 있어도 고친 시각은 남긴다. 처음 맞출 때는 받은 것과 비교한 뒤에 매긴다
    if (joining) {
      this.store.markAll()
      await commits.hashFiles()
    } else await this.commit()
    await this.folder.check(folderId)
    try {
      const behind = await this.pull(joining)
      await cuts.mend()
      await revive.mend()
      await this.commit()
      if (behind.size) await commits.resend(behind)
      if (joining) {
        this.store.setMeta('joined', '1')
        this.core.db.run("DELETE FROM sync_meta WHERE key LIKE 'was/%' OR key LIKE 'met/%'")
      }
      report.result.joined = joining
    } finally {
      report.announce()
    }
    const due = this.opts.last?.() ? 'none' : dueOf(this.port)
    if (due !== 'none') await refill(this.port, true)
    await publisher.publish()
    if (due === 'tidy') await tidy(this.port)
    report.result.held = delayed.reason(peers.older)
    return report.end()
  }

  /** 더는 쓰지 않는 컴퓨터를 뺀다. run 뒤에 부른다 */
  release = (device: string, agreed?: string[]): Promise<Released> => release(this.port, device, agreed)

  /** 이 컴퓨터에서 바뀐 것에 버전을 매긴다 */
  commit(): Promise<void> { return this.parts.commits.commit() }

  /** 다른 컴퓨터의 변경을 받는다. 돌려주는 값: 앱을 올려 전에 모르던 값을 알게 된 컴퓨터와 그 세대 */
  private async pull(joining: boolean): Promise<Map<string, number>> {
    const { report, peers, resaved, renewal, receiver } = this.parts
    const { list, present, unnamed } = await peers.look()
    report.result.unnamed = unnamed
    peers.whole = await forsake(this.port, present)
    // 받기 전에 본다. 그래야 받은 파일에 밀려나지 않는다
    if (!joining) await resaved.findEdited()
    // 혼자면 바꾸지 않아도 이 컴퓨터의 것이 원래 이름을 쓴다. 뒤에 예전 버전이 이으면 첨부가 둘로 갈라지기만 한다
    else if (peers.others && !peers.older.length) await renewal.renewEdited()

    const { fresh, cursors } = await peers.read(list)
    if (peers.partial) report.result.waiting = true
    await receiver.take(fresh)
    adoptLate(this.port, present)
    return peers.remember(list, cursors)
  }
  /** 빼려는 컴퓨터에서 가려낸 것을 받는다. 그 컴퓨터는 이제 없는 것으로 본다 */
  private async receive(wires: Wire[], device: string): Promise<void> {
    const { report, peers, arrivals, cuts, revive, receiver } = this.parts
    peers.partial = false
    peers.whole.add(device)
    peers.olds.delete(device)
    arrivals.follows.clear()
    try {
      await receiver.take(wires.map((w) => ({ w, device })), device)
      await cuts.mend()
      await revive.mend()
      await this.commit()
    } finally {
      report.announce()
    }
  }
}
