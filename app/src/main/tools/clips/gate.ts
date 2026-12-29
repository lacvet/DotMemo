/** 모아도 되는지. 회사의 정책 파일과 윈도우의 그룹 정책을 본다 */
import type { ClipBlock } from '../../../shared/tools/clips'

/** 'off'는 분명히 꺼 두었다, 'unread'는 확인하지 못했다 */
export type Rule = 'off' | 'unread' | null

export class Gate {
  /** 윈도우의 정책은 켤 때와 켜 둔 앱을 시작할 때 읽어 둔다 */
  private windows: Rule = null

  constructor(private readonly o: { policyRead: () => Promise<unknown>; company: () => Rule; windows: () => Promise<Rule> }) {}

  /** 회사 정책 파일이 분명히 껐다. 모아 둔 것도 지운다 */
  get forbidden(): boolean { return this.o.company() === 'off' }

  get block(): ClipBlock | null {
    const company = this.o.company()
    if (company) return company === 'off' ? 'company' : 'company-unread'
    if (!this.windows) return null
    return this.windows === 'off' ? 'windows' : 'windows-unread'
  }
  async check(): Promise<ClipBlock | null> {
    await this.o.policyRead()
    this.windows = this.o.company() ? null : await this.o.windows().catch(() => 'unread' as const)
    return this.block
  }
  forget(): void {
    this.windows = null
  }
}
