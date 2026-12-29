/** 지금 받고 있는 첨부의 목록 */
import type { Attachment } from '../../../shared/types'
import type { Core } from '../../core'
import { outranks, sameFamily } from './edited'
import type { Wire } from './folder'
import { DELETED } from './items'
import { compare } from './merge'
import type { SyncStore } from './store'

export class Arrivals {
  /** 받을 차례대로. 지우라는 것도 들어 있다 */
  files: Wire[] = []
  /** 그것을 올린 컴퓨터 */
  from = new Map<Wire, string>()
  /** 예전 첨부가 비워 줄 자리를 기다리는 첨부 → 예전 첨부 */
  readonly follows = new Map<string, string>()

  constructor(private core: Pick<Core, 'attachments'>, private store: SyncStore) {}

  /** 이 컴퓨터에서 이미 지운 것이 더 새 것인지 */
  isGone(w: Wire): boolean {
    const st = this.store.get(w.kind, w.id)
    return st?.hash === DELETED && ['newer', 'same'].includes(compare(st.version, w.version))
  }
  /** 이 첨부를 고쳐 만든 새 첨부 */
  successor(mine: Attachment): Wire | undefined {
    const name = this.store.get('attachment', mine.id)?.fields?.['name'] ?? mine.fileName
    const list = this.files.filter((x) => typeof x.fields?.['sha'] === 'string' && x.id !== mine.id && x.fields['entry'] === mine.entryId
      && sameFamily(x.id, mine.id) && !this.isGone(x) && !this.core.attachments.get(x.id))
    return list.sort((a, b) => +(b.fields!['name'] === name) - +(a.fields!['name'] === name)
      || (outranks(a.id, String(a.fields!['sha']), b.id, String(b.fields!['sha'])) ? -1 : 1))[0]
  }
}
