/** 맞추는 일을 나누어 맡은 것들을 만들어 서로 잇는다. 각자 무엇을 쓰는지는 그 파일의 Port에 있다 */
import type { Core } from '../../core'
import { Accept } from './accept'
import { Along } from './along'
import { Arrivals } from './arrivals'
import { Clash } from './clash'
import { Commits } from './commit'
import { Cuts } from './cuts'
import { Delayed } from './delayed'
import { Disk } from './disk'
import type { Opened } from './edited'
import { Exchange } from './exchange'
import type { SyncFolder } from './folder'
import { Form } from './form'
import { GiveWay } from './giveway'
import { Items } from './items'
import { OpenedFiles } from './opened'
import { Peers } from './peers'
import { Publisher, type PublisherPort } from './publish'
import { Receiver } from './receive'
import { Renewal } from './renew'
import { Report } from './report'
import { Resaved } from './resaved'
import { Revive } from './revive'
import { Rows } from './rows'
import type { SyncStore } from './store'
import { Versions } from './versions'

export interface PartsPort {
  core: Core
  store: SyncStore
  folder: SyncFolder
  /** 앱에서 연 첨부 */
  opened: Opened | undefined
  options: PublisherPort['options']
  now(): string
  /** 다른 일에 차례를 넘긴다. 멈춰 달라는 요청이 있었으면 SyncStopped로 끝난다 */
  breathe(): Promise<void>
  /** 편집 중인 내용을 저장한다 */
  flush(): Promise<unknown>
  /** 앱을 끝내기 전의 마지막 맞추기인지 */
  last(): boolean
}
/** engine.ts가 바로 부르는 것 */
export interface Parts {
  report: Report
  items: Items
  delayed: Delayed
  disk: Disk
  peers: Peers
  arrivals: Arrivals
  rows: Rows
  renewal: Renewal
  commits: Commits
  resaved: Resaved
  cuts: Cuts
  revive: Revive
  receiver: Receiver
  publisher: Publisher
}
/** 뒤의 것은 앞의 것만 쓴다. 서로 돌아가며 부르지 않는다 */
export function assemble({ core, store, folder, opened: seen, options, now, breathe, flush, last }: PartsPort): Parts {
  const me = folder.device
  const locate = (id: string): string | null => disk.fileOf(id)
  // 적어 두는 것
  const items = new Items(core, store)
  const report = new Report(core, store)
  const delayed = new Delayed()
  const disk = new Disk(core)
  const peers = new Peers(core, store, folder)
  const arrivals = new Arrivals(core, store)
  const opened = new OpenedFiles(core, seen)
  const form = new Form(store, folder, delayed)
  const along = new Along(core, store)
  const versions = new Versions({ store, items, along, me, now })
  const rows = new Rows({ core, store, items, disk, versions, report })
  // 이 컴퓨터의 변경
  const renewal = new Renewal({ core, store, items, disk, opened, rows, now })
  const commits = new Commits({ core, store, items, disk, form, versions, renewal, delayed, me, breathe })
  const resaved = new Resaved({ core, store, folder, items, disk, form, opened, rows, versions, delayed, report, peers, now, breathe, last })
  // 받기
  const cuts = new Cuts({ store, items, rows, report, breathe })
  const revive = new Revive({ core, store, folder, items, disk, rows, versions, along, report, me, breathe })
  const accept = new Accept({ core, store, items, disk, versions, report, peers, cuts, along, revive, me, now })
  const exchange = new Exchange({ core, store, folder, items, disk, form, rows, arrivals })
  const clash = new Clash({
    core, store, folder, items, disk, form, opened, rows, versions, resaved, accept, exchange, arrivals, delayed, report, peers, me
  })
  const giveWay = new GiveWay({ core, store, folder, items, disk, form, rows, resaved, accept, exchange, clash, arrivals, report, peers, me })
  const receiver = new Receiver({ core, store, folder, items, disk, form, rows, commits, resaved, along, accept, revive, clash, giveWay, arrivals, delayed, report, breathe, flush })
  // 올리기
  const publisher = new Publisher({
    core, store, folder, items, disk, form, versions, commits, delayed, report, peers, locate, options, me, now, breathe
  })
  return { report, items, delayed, disk, peers, arrivals, rows, renewal, commits, resaved, cuts, revive, receiver, publisher }
}
