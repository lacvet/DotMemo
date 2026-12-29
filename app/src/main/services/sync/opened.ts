/** 앱에서 연 첨부의 자리에 지금도 그 첨부가 있는지 */
import type { Core } from '../../core'
import type { Opened } from './edited'

export class OpenedFiles {
  constructor(private core: Pick<Core, 'attachments'>, private opened: Opened | undefined) {}

  has(file: string): boolean {
    return !!this.opened?.has(this.openedAs(file))
  }
  /** 앱에서 연 첨부의 이름. 파일이 있는 자리로 적는다 */
  private openedAs(file: string): string {
    return this.core.attachments.toRef(file).normalize('NFC')
  }
  /** 이 컴퓨터에서 고친 것이면 열어 둔 프로그램도 그 내용을 안다. next가 없으면 다른 컴퓨터의 파일로 바뀐 것이다 */
  follow(file: string, id: string, next?: string): void {
    const seen = this.opened?.get(this.openedAs(file))
    if (seen) seen.ids = [...seen.ids.filter((x) => x !== id), ...(next ? [next] : [])]
  }
  /** 앱에서 연 뒤에 다른 컴퓨터의 파일로 바뀐 자리인지. 열어 둔 프로그램은 바뀐 것을 모르고 저장한다 */
  isStale(file: string, id: string): boolean {
    const seen = this.opened?.get(this.openedAs(file))
    return !!seen && !seen.ids.includes(id)
  }
}
