/** 창에서 기록으로 보내는 일의 흐름: 편집 중인 것을 먼저 저장시키고, 보내고, 창을 닫고 알린다. 마지막 것은 잠깐 되돌릴 수 있다 */
import { tr } from '../../../shared/i18n'
import type { ClipSep, SendTo } from '../../../shared/tools/clips'
import type { Core } from '../../core'
import type { Panel } from './panel'
import { type Part, type Sent, takeBack, toRecord, toTask } from './send'

export interface Records {
  core: () => Core
  /** 편집 중인 것을 저장시킨다. 실패하면 까닭 */
  flush: () => Promise<string | null>
}
/** 되돌릴 수 있는 시간 */
export const UNDO_MS = 5 * 60_000

export class Outbox {
  private last: (Sent & { until: number }) | null = null
  /** 방금 띄운 알약의 말 */
  said = ''

  constructor(private readonly o: { records: Records; panel: Panel; now: () => number }) {}

  /** 편집 중인 글을 저장한 뒤에 본문을 만진다. 저장하지 못하면 아무것도 하지 않는다 */
  private async saved(): Promise<Core> {
    const error = await this.o.records.flush()
    if (error) throw new Error(tr('편집 중인 내용을 저장하지 못해 붙이지 않았습니다. {error}', { error }))
    return this.o.records.core()
  }
  private done(sent: Sent): void {
    this.last = { ...sent, until: this.o.now() + UNDO_MS }
    this.said = sent.said
    this.o.panel.close()
    this.o.panel.said(0)
  }
  async send(parts: readonly Part[], to: SendTo, sep: ClipSep): Promise<void> {
    const core = await this.saved()
    this.done(toRecord(core, parts, to, sep, new Date(this.o.now())))
  }
  async task(text: string): Promise<void> {
    const core = await this.saved()
    this.done(toTask(core, text, new Date(this.o.now())))
  }
  get undoable(): string | null {
    return this.last && this.last.until > this.o.now() ? this.last.said : null
  }
  async undo(apply: boolean): Promise<void> {
    const last = this.last
    if (!apply || !last || last.until <= this.o.now()) {
      this.last = null
      return
    }
    const core = await this.saved()
    // 되돌리지 못하는 까닭은 다시 해도 같다
    this.last = null
    takeBack(core, last.back)
  }
  /** 끄거나 잠글 때. 본문의 사본을 버린다 */
  forget(): void {
    this.last = null
    this.said = ''
  }
}
