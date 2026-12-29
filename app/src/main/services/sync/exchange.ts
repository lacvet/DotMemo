/** 받은 파일을 이 컴퓨터에 있는 첨부의 자리에 놓는다 */
import { existsSync, mkdirSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { Attachment } from '../../../shared/types'
import type { Core } from '../../core'
import { assertClosed } from '../../locked'
import type { Arrivals } from './arrivals'
import type { Disk } from './disk'
import { sameFamily, stampAt, statOf } from './edited'
import { fetchBeside, type SyncFolder, type Wire } from './folder'
import type { Form } from './form'
import type { Items } from './items'
import type { Rows } from './rows'
import type { SyncStore } from './store'

export interface ExchangePort {
  core: Core
  store: SyncStore
  folder: Pick<SyncFolder, 'findFile'>
  items: Pick<Items, 'shaOf'>
  disk: Pick<Disk, 'locate' | 'targetOf' | 'sharing' | 'place' | 'isSwapping' | 'placed' | 'mine'>
  form: Pick<Form, 'noteForm'>
  rows: Pick<Rows, 'write'>
  arrivals: Pick<Arrivals, 'files' | 'isGone'>
}
export class Exchange {
  constructor(private readonly port: ExchangePort) {}

  /**
   * 받은 파일을 이 컴퓨터에 있는 첨부의 자리에 놓는다. 그래야 본문의 링크가 이어진다. 파일이 아직 없거나 그사이 이 컴퓨터의 파일이 바뀌었으면 false. 놓을 자리가 없으면 아무것도 하지 않는다.
   * kept: 그 자리에 있던 파일의 사본을 둔 곳. 없으면 휴지통으로 옮긴다
   */
  async put(w: Wire, mine: Attachment, kept: string | null, done: (file: string) => void): Promise<boolean> {
    const { core, store, folder, disk, form, rows } = this.port
    const { attachments } = core
    const f = w.fields!
    const there = disk.locate(mine)
    const target = there ?? disk.targetOf(String(f['path']))
    if (!target || (!there && existsSync(target))) return true
    if (there) assertClosed(there)
    const before = there && stampAt(there)
    // 고쳤는지 본 뒤에 또 저장했다
    const seen = store.fileMark(mine.id)
    if (there && seen && seen !== before && statOf(there)?.size) return false
    const source = await folder.findFile(String(f['sha']), Number(f['size']))
    if (!source) return false
    // 합친 기록이 같은 파일을 쓰는데 그쪽은 내용이 다르다. 이 첨부에만 파일을 따로 둔다. 그 자리를 바꾸면 다른 첨부가 고친 것이 되어 두 컴퓨터가 끝없이 주고받는다
    if (there && !this.together(disk.sharing(mine, there), String(f['sha']))) {
      const file = await disk.place(source, there, String(f['sha']))
      if (!file || !attachments.get(mine.id)) return false
      rows.write(() => done(file))
      await form.noteForm(w.id, file)
      return true
    }
    mkdirSync(dirname(target), { recursive: true })
    disk.isSwapping(dirname(target))
    const got = await fetchBeside(source, target, String(f['sha'])).catch((e) => {
      // 동기화 프로그램이 폴더의 파일을 아직 쓰고 있다
      if ((e as NodeJS.ErrnoException).code === 'EBUSY') return null
      throw e
    })
    if (!got) return false
    try {
      if (!attachments.get(mine.id) || (there ? stampAt(there) !== before : existsSync(target))) return false
      if (there) assertClosed(there)
      const undo = attachments.exchange(got, target, there ? (kept ? { copy: kept } : { trash: mine.entryId }) : null)
      try {
        rows.write(() => done(target))
        disk.placed.set(target, { stamp: stampAt(target)!, sha: String(f['sha']) })
        disk.mine(dirname(target))
      } catch (e) {
        undo()
        throw e
      }
      await form.noteForm(w.id, target)
      return true
    } finally {
      await rm(got, { force: true })
    }
  }
  /** 같은 파일을 쓰는 다른 첨부도 모두 이 내용으로 바뀌는지 */
  together(others: Attachment[], sha: string): boolean {
    const { items, arrivals } = this.port
    return others.every((a) => items.shaOf(a.id) === sha
      || arrivals.files.some((x) => x.fields?.['sha'] === sha && x.fields['entry'] === a.entryId && sameFamily(x.id, a.id) && !arrivals.isGone(x)))
  }
}
