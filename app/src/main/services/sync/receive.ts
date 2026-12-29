/** 받은 것을 차례로 반영한다 */
import { dirname } from 'node:path'
import type { Core } from '../../core'
import { qs } from '../../db/sqlite'
import { FileLocked } from '../../locked'
import { type Accept, Unhashed } from './accept'
import type { Along } from './along'
import type { Arrivals } from './arrivals'
import type { Clash } from './clash'
import type { Commits } from './commit'
import type { Delayed } from './delayed'
import type { Disk } from './disk'
import type { SyncFolder, Wire } from './folder'
import type { Form } from './form'
import type { GiveWay } from './giveway'
import { Hold } from './hold'
import type { Items } from './items'
import { arrived, CHUNK, gather, wait, type Waiting } from './port'
import type { Report } from './report'
import type { Resaved } from './resaved'
import type { Revive } from './revive'
import type { Rows } from './rows'
import { KINDS, type SyncStore } from './store'
import { takeTurn } from './turn'

export interface ReceiverPort {
  core: Core
  folder: Pick<SyncFolder, 'findFile'>
  items: Pick<Items, 'coming' | 'breakCycles' | 'depth'>
  disk: Pick<Disk, 'fileOf' | 'targetOf' | 'isSwapping' | 'place'>
  store: Pick<SyncStore, 'meta' | 'setMeta'>
  form: Pick<Form, 'noteForm' | 'isOdd'>
  rows: Pick<Rows, 'insert' | 'write'>
  commits: Pick<Commits, 'hashFiles'>
  resaved: Pick<Resaved, 'look' | 'adopt'>
  along: Pick<Along, 'entryOf'>
  accept: Pick<Accept, 'applyOne'>
  revive: Pick<Revive, 'receive' | 'isKept' | 'edited' | 'passed' | 'hasLeaving'>
  clash: Pick<Clash, 'settle'>
  giveWay: Pick<GiveWay, 'make'>
  arrivals: Pick<Arrivals, 'files' | 'from' | 'follows' | 'isGone' | 'successor'>
  delayed: Pick<Delayed, 'held' | 'unerased' | 'noted'>
  report: Pick<Report, 'result' | 'announce' | 'progress'>
  breathe(): Promise<void>
  /** 편집 중인 내용을 저장한다 */
  flush(): Promise<unknown>
}
export class Receiver {
  constructor(private readonly port: ReceiverPort) {}

  /** 새로 읽은 것을 기다리던 첨부와 합쳐, 다른 판에 밀려나지 않은 것만 반영한다. only: 이 컴퓨터의 것만 */
  async take(fresh: Waiting[], only?: string): Promise<void> {
    const from = gather(this.port, fresh, only)
    if (from.size) await this.apply([...from.keys()].sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind)), from)
  }
  private async apply(all: Wire[], from: Map<Wire, string>): Promise<void> {
    const { core, items, rows, accept, revive, arrivals, report, breathe } = this.port
    const { db } = core
    let erase: Wire[] = []
    const hold = new Hold(this.port, from)
    // 첨부가 아닌 것을 미뤄 두는 일은 거의 없다
    const hasWaited = !!db.get("SELECT 1 AS x FROM sync_waiting WHERE kind <> 'attachment' LIMIT 1")
    /** 미뤄 둔 것은 반영할 때 함께 치운다. 먼저 치우면 사이에 꺼졌을 때 잊는다 */
    const take = (w: Wire, erasing: boolean): ReturnType<Accept['applyOne']> => {
      const left = accept.applyOne(w, from.get(w)!, erasing)
      if (hasWaited && !left) arrived(this.port, w)
      return left
    }
    const rest = all.filter((w) => w.kind !== 'attachment')
    const parents: Record<'entry' | 'project', Set<string>> = { entry: new Set(), project: new Set() }
    const coming = new Set<string>()
    for (let i = 0; i < rest.length;) {
      i += takeTurn(rest.slice(i), (w) => { if (w.fields && !arrivals.isGone(w)) coming.add(`${w.kind}:${w.id}`) })
      await breathe()
    }
    items.coming = coming
    revive.receive(all)
    for (let i = 0; i < rest.length;) {
      const part = rest.slice(i, i + CHUNK)
      await this.saveEdits(part)
      // 가리키는 기록·프로젝트가 아직 도착하지 않았을 수 있다. 도착하면 저절로 이어진다
      rows.write(() => {
        i += takeTurn(part, (w) => {
          const left = take(w, false)
          if (left === 'later') hold.add(w)
          else if (left) erase.push(w)
          else if ((w.kind === 'entry' || w.kind === 'project') && w.fields?.['parent']) parents[w.kind].add(w.id)
        })
      })
      report.progress()
      await breathe()
    }
    // 지우라는 말 뒤에 고친 것도 왔으면 기록을 남긴다. 첨부를 지우기 전에 정해야 함께 남는다
    const edited = erase.filter((w) => w.kind === 'entry' && coming.has(`entry:${w.id}`))
    if (edited.length) {
      const kept = new Set(edited.filter((w) => !db.tx(() => take(w, false))))
      erase = erase.filter((w) => !kept.has(w))
    }
    // 첨부를 지우기 전에 정한다
    erase = hold.split(await this.checkFiles(erase, hold, (w) => db.tx(() => take(w, false))))
    db.tx(() => {
      items.breakCycles('project', parents.project)
      items.breakCycles('entry', parents.entry)
    })
    // 첨부는 파일을 옮기느라 오래 걸릴 수 있다
    report.announce()
    // 지운 첨부부터 치운다. 같은 이름의 새 파일로 바꾼 것이면 그 자리에 놓여야 본문의 링크가 이어진다. 가진 적 없는 첨부를 지우라는 말은 고친 것을 받은 뒤에 본다
    const turn = new Map(all.filter((x) => x.kind === 'attachment').map((x) => [x, x.fields ? 1 : core.attachments.get(x.id) ? 0 : 2]))
    arrivals.files = [...turn.keys()].sort((a, b) => turn.get(a)! - turn.get(b)!)
    arrivals.from = from
    for (const w of arrivals.files) {
      if (hold.isPart(w) && !arrivals.successor(core.attachments.get(w.id)!)) wait(this.port, { w, device: from.get(w)! })
      else await this.applyFile(w, from.get(w)!)
      report.progress()
      await breathe()
    }
    // 열려 있거나 해서 첨부를 아직 지우지 못했으면 기록도 미룬다
    for (const w of erase) if (w.kind === 'entry' && revive.hasLeaving(w.id)) hold.add(w)
    erase = hold.split(erase)
    hold.save()
    // 지우는 것은 가리키던 값이 모두 바뀐 뒤에, 외래 키 규칙을 켜고 한다
    // 하위부터 지운다. 상위를 먼저 지우면 하위의 연결이 끊기고, 그것을 고친 것으로 보아 함께 지운 하위가 되살아난다
    const depth = new Map<Wire, number>()
    for (let i = 0; i < erase.length;) {
      i += takeTurn(erase.slice(i), (w) => { depth.set(w, items.depth(w.kind, w.id)) })
      await breathe()
    }
    erase.sort((a, b) => KINDS.indexOf(b.kind) - KINDS.indexOf(a.kind) || depth.get(b)! - depth.get(a)!)
    for (let i = 0; i < erase.length;) {
      const part = erase.slice(i, i + CHUNK)
      await this.saveEdits(part)
      i += takeTurn(part, (w) => db.tx(() => {
        // 받는 사이에 붙인 첨부가 있다
        if (take(w, true)) wait(this.port, { w, device: from.get(w)! })
      }))
      report.progress()
      await breathe()
    }
  }
  /**
   * 지울 기록에 방금 저장한 첨부가 있는지 본다. 고친 것이면 기록을 남기고, 아직 알 수 없으면 미룬다. 돌려주는 값: 그대로 지울 것.
   * 기록을 지우면 첨부도 함께 지워지므로, 첨부를 지우는 차례에 보면 늦다
   */
  private async checkFiles(erase: Wire[], hold: Hold, take: (w: Wire) => unknown): Promise<Wire[]> {
    const { core, store, form, resaved, revive, delayed, report, breathe } = this.port
    const out: Wire[] = []
    for (const [i, w] of erase.entries()) {
      let isBusy = false
      let isEdited = false
      const spared = new Map<string, string>()
      for (const { id } of w.kind === 'entry' ? core.attachments.list(w.id) : []) {
        try {
          const x = await resaved.look(id)
          if (x === 'same') continue
          if (x === 'busy') isBusy = true
          // 새 첨부로 바꾸면 지운 컴퓨터가 모르는 첨부가 되어 기록이 남는다
          else if (await resaved.adopt(id, x)) isEdited = true
          else if (!form.isOdd(id, x.stamp)) isBusy = true
          // 보낼 수 없는 파일이다. 한 번은 남기고, 그대로인데 또 지우면 지운다. 그러지 않으면 지울 때마다 돌아온다
          else if (store.meta(`spared/${id}`) === x.stamp) revive.passed.add(id)
          else spared.set(id, x.stamp)
        } catch (e) {
          if (!(e instanceof FileLocked)) throw e
          delayed.held.set(id, e)
          isBusy = true
        }
      }
      for (const id of spared.keys()) revive.edited.add(id)
      const left = isEdited || spared.size ? take(w) : isBusy ? 'later' : 'erase'
      if (!left) for (const [id, stamp] of spared) store.setMeta(`spared/${id}`, stamp)
      else if (left === 'later') {
        hold.add(w)
        report.result.waiting = true
      } else out.push(w)
      if (i % CHUNK === 0) await breathe()
    }
    return out
  }
  /**
   * 덮거나 지우기 직전마다, 나누어 하는 사이에 편집기에 쓴 글을 저장한다. 그래야 고친 것으로 보고 합친다.
   * 이 컴퓨터에 없던 기록뿐이면 쓰던 글도 없다
   */
  private async saveEdits(part: Wire[]): Promise<void> {
    const { core, flush } = this.port
    const ids = part.filter((w) => w.kind === 'entry').map((w) => w.id)
    if (ids.length && core.db.get(`SELECT 1 AS x FROM entries WHERE id IN (${qs(ids.length)}) LIMIT 1`, ids)) await flush()
  }
  private async applyFile(w: Wire, device: string): Promise<void> {
    const { delayed, report } = this.port
    const { noted } = delayed
    try {
      if (await this.takeFile(w, device)) return
      if (delayed.noted === noted) report.result.waiting = true
    } catch (e) {
      if (!(e instanceof FileLocked)) throw e
      delayed.held.set(w.id, e)
      if (!w.fields) delayed.unerased.add(w.id)
    }
    wait(this.port, { w, device })
  }
  /** 파일이 아직 도착하지 않았으면 false */
  private async takeFile(w: Wire, device: string): Promise<boolean> {
    for (let first = true; ; first = false) {
      try {
        return await this.tryFile(w, device)
      } catch (e) {
        if (!(e instanceof Unhashed)) throw e
        // 받는 사이에 되돌린 첨부다. 요약값을 계산하고 다시 한다. 그래도 모르면 다음에 한다
        if (!first) return false
        await this.port.commits.hashFiles()
      }
    }
  }
  private async tryFile(w: Wire, device: string): Promise<boolean> {
    const { core, folder, disk, form, rows, accept, revive, giveWay, arrivals, delayed } = this.port
    const { db } = core
    const locked = delayed.held.get(w.id)
    if (locked) throw locked
    const f = w.fields
    if (!f) {
      if (!revive.isKept(w) && !(await giveWay.make(w))) return false
      db.tx(() => {
        arrived(this.port, w)
        accept.applyOne(w, device, true)
      })
      return true
    }
    // 예전 첨부가 자리를 비우지 못했으면 함께 미룬다
    const first = arrivals.follows.get(w.id)
    if (first) {
      if (delayed.held.has(first)) throw delayed.held.get(first)!
      return false
    }
    const clash = await this.port.clash.settle(w)
    if (clash !== null) return clash
    let file: string | null = null
    let have = !!core.attachments.get(w.id)
    // 기록만 담은 백업을 되살리면 파일이 없다. 폴더에 있으면 받는다
    if (have && typeof f['sha'] === 'string' && !disk.fileOf(w.id) && (await folder.findFile(f['sha'], Number(f['size'])))) have = false
    if (!have && !arrivals.isGone(w) && typeof f['sha'] === 'string' && typeof f['path'] === 'string') {
      const target = disk.targetOf(f['path'])
      if (!target) return true
      // 지울 파일이 열려 있어 아직 그 자리에 있다. 다른 이름으로 두면 본문의 링크가 끊어지므로 함께 미룬다
      const there = core.attachments.resolvePath(f['path'])
      for (const id of there ? delayed.unerased : []) if (disk.fileOf(id) === there) throw delayed.held.get(id)!
      if (disk.isSwapping(dirname(target))) return false
      const source = await folder.findFile(f['sha'], Number(f['size']))
      if (!source || !(file = await disk.place(source, target, f['sha']))) return false
    }
    db.exec('PRAGMA foreign_keys = OFF')
    try {
      db.tx(() => {
        arrived(this.port, w)
        if (!have && !arrivals.isGone(w)) rows.insert(w, file)
        accept.applyOne(w, device, false)
      })
    } finally {
      db.exec('PRAGMA foreign_keys = ON')
    }
    if (file) await form.noteForm(w.id, file)
    return true
  }
}
