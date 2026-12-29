/** 첨부 파일의 앞부분이 확장자와 맞는지 */
import type { Attachment } from '../../../shared/types'
import { FileLocked, isLocked } from '../../locked'
import type { Delayed } from './delayed'
import { isWhole } from './edited'
import type { SyncFolder } from './folder'
import type { SyncStore } from './store'

export class Form {
  constructor(private store: SyncStore, private folder: Pick<SyncFolder, 'findFile'>, private delayed: Pick<Delayed, 'note'>) {}

  /** 처음부터 확장자와 맞지 않는 파일인지 적어 둔다. 이런 파일은 고쳐도 그대로 보낸다 */
  async noteForm(id: string, file: string): Promise<void> {
    const raw = !(await isWhole(file).catch(() => true))
    if (raw !== this.store.isRaw(id)) this.store.setRaw(id, raw)
  }
  /**
   * 파일의 앞부분이 확장자와 맞는지. odd: 맞던 파일이 맞지 않게 바뀌었다. 이런 파일이 다른 컴퓨터의 온전한 파일을 밀어내면 안 되므로 보내지 않는다.
   * raw: 바뀌기 전에도 맞지 않았다. 그대로 다룬다
   */
  /** 이 모습의 파일이 온전하지 않아 보내지 않기로 했는지 */
  isOdd(id: string, stamp: string): boolean {
    return this.store.meta(`odd/${id}`) === stamp
  }
  async formOf(a: Attachment, file: string, stamp: string | null, before: string | null, size: number): Promise<'whole' | 'raw' | 'odd'> {
    const key = `odd/${a.id}`
    if (!stamp || this.store.meta(key) !== stamp) {
      if (await this.wholeness(file)) return 'whole'
      // 다시 이었으면 적어 둔 것은 지금 파일을 본 것이다. 폴더에 있는 파일과 견준다
      const known = !!this.store.get('attachment', a.id)
      if (known && this.store.isRaw(a.id)) return 'raw'
      // 5.12.2에서 올린 뒤 아직 적어 두지 않았으면 폴더에 있는 바뀌기 전의 파일을 본다
      const was = before && (await this.folder.findFile(before, size))
      if (was ? !(await isWhole(was, file)) : !known) return 'raw'
      if (stamp) this.store.setMeta(key, stamp)
    }
    this.delayed.note('odd', file)
    return 'odd'
  }
  private async wholeness(file: string): Promise<boolean> {
    try {
      return await isWhole(file)
    } catch (e) {
      throw isLocked(e) ? new FileLocked(file, e) : e
    }
  }
}
