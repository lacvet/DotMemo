/** 이어 하기 파일과, '도구' 화면의 최근 작업에 보일 '이어서 하기' */
import type { Bytes, DraftHead, DraftInfo } from '../../../shared/tools/paint'
import type { ToolHost } from '../common/host'
import { said } from '../common/said'
import { tr } from '../../../shared/i18n'

const headOf = (json: string): DraftHead => {
  try {
    const { name, home } = JSON.parse(json) as Partial<DraftHead>
    return { name: name || tr('그림'), home: home ?? null }
  } catch {
    return { name: tr('그림'), home: null }
  }
}
const DAY = 86_400_000
const urlOf = (png: Bytes | null): string | null => png && `data:image/png;base64,${Buffer.from(png).toString('base64')}`

export class Drafts {
  private daily: ReturnType<typeof setInterval> | undefined
  constructor(private host: ToolHost) {}

  /**
   * 창을 여는 동안 뒤에서 오래된 것을 치운다. 도구만 켜 쓰면 앱의 일정(Scheduler)이 돌지 않는다.
   * 목록과 이어서 하기는 다 치운 뒤에 답하므로 곧 사라질 그림을 보이지 않는다
   */
  opened(): void {
    const sweep = (): void => void this.files.sweep(new Date()).catch((e: unknown) => console.error('이어 하기 파일을 치우지 못했습니다', e))
    sweep()
    clearInterval(this.daily)
    this.daily = setInterval(sweep, DAY)
  }

  private get files(): ToolHost['core']['pictureDrafts'] {
    return this.host.core.pictureDrafts
  }
  async list(): Promise<DraftInfo[]> {
    const all = await this.files.list()
    return Promise.all(all.map(async ({ id, head, at }) => ({ ...headOf(head), id, at, picture: urlOf(await this.files.picture(id)) })))
  }
  /** 작은 그림은 최근 작업에 알리지 않는다. 운영체제가 작은 그림을 따로 베껴 두면, 가리기 전의 모습이 파일을 지운 뒤에도 남는다 */
  private tell(id: string, name: string): void {
    this.host.keepWork({ key: id, title: name, note: tr('저장하지 않음') })
  }
  begin = async ({ name, home }: DraftHead): Promise<string> => {
    const id = await said(this.files.start(JSON.stringify({ name, home } satisfies DraftHead)))
    this.tell(id, name)
    return id
  }
  open = async (id: string): Promise<DraftHead & { state: string }> => {
    try {
      const { head, state } = await said(this.files.open(id))
      return { ...headOf(head), state }
    } catch (e) {
      if (!(await this.files.has(id))) this.host.dropWork(id)
      throw e
    }
  }
  picture = (id: string, png: Bytes): Promise<void> => said(this.files.draw(id, png))
  tile = (id: string, n: number, bytes: Bytes): Promise<void> => said(this.files.tile(id, n, bytes))
  state = (id: string, json: string): Promise<void> => said(this.files.state(id, String(json)))
  read = (id: string, n: number): Promise<Bytes> => said(this.files.read(id, n))
  tidy = (id: string, keep: number[]): Promise<void> => said(this.files.tidy(id, keep))
  leave = (id: string): Promise<void> => this.files.leave(id)
  drop = async (id: string): Promise<void> => {
    await said(this.files.drop(id))
    this.host.dropWork(id)
  }
  letGo = (): Promise<void> => {
    clearInterval(this.daily)
    return this.files.letGo()
  }
}
