/** 도구를 켜고 끝내는 길. 기록 창이 없어도 돈다. 어느 길로 켜든 여기를 지나므로 잠금과 정책을 한 곳에서 본다 */
import { app, type BrowserWindow } from 'electron'
import type { ToolFrom } from '../../shared/tools/alone'
import { type ToolDef, toolCallOf, TOOLS } from '../../shared/tools/registry'
import type { PictureJob, Received, ToolHost } from '../tools/common/host'
import { toolApi } from '../tools'
import { logError } from './log'
import { tr } from '../../shared/i18n'

export interface DeskHost {
  isLocked(): boolean
  /** 쓸 수 없으면 까닭 */
  blocked(tool: ToolDef): string | null
  makeHost(tool: ToolDef): ToolHost
  /** 잠금을 풀 창을 보인다 */
  showLock(): void
  /** 켜지 못한 까닭을 알린다 */
  tell(tool: ToolDef, why: string): void
  /** 도구 창이 없어도 앱이 남아 있을 까닭이 있는지. 기록 창이 있거나, 닫아도 남는 설정이다 */
  stays(): boolean
}
interface Start {
  tool: ToolDef
  command: string
  from: ToolFrom
  with: Partial<Received>
}
/** 앞서 온 것에 더한다. 파일과 그림은 모두 남기고, 다시 열 작업과 바로 할 일은 마지막 것 하나다 */
const joined = (a: Partial<Received> | undefined, b: Partial<Received>): Received => ({
  files: [...new Set([...(a?.files ?? []), ...(b.files ?? [])])], work: b.work ?? a?.work ?? null, pictures: [...(a?.pictures ?? []), ...(b.pictures ?? [])],
  job: isEmpty(b) ? a?.job : b.job
})
const isEmpty = (x: Partial<Received>): boolean => !x.files?.length && !x.work && !x.pictures?.length
/** 넘긴 그림이 갈 곳이 없다. 기다리는 본문에 알린다 */
const letGo = (pictures: readonly PictureJob[] = []): void => { for (const p of pictures) p.into?.done(null) }

export class ToolDesk {
  readonly api: ReturnType<typeof toolApi>
  private readonly live = new Set<BrowserWindow>()
  /** 잠그려고 하던 것을 적는 중이다 */
  locking = false
  /** 잠겨서 아직 알리지 못한 것 */
  private untold: { tool: ToolDef; why: string }[] = []
  private readonly inbox = new Map<string, Received>()
  /** 잠금을 풀면 켤 것 */
  private waiting: Start[] = []
  /** 켜는 중이거나 파일을 쓰는 중인 일. 이때는 창이 없어도 끝내지 않는다 */
  private readonly busy = new Set<Promise<unknown>>()
  /** 그 가운데 파일을 쓰는 일. 앱을 끝낼 때 다 쓰기를 기다린다 */
  private readonly writing = new Set<Promise<unknown>>()
  /** 넘긴 그림을 받으려고 켜는 일. 도구가 가져가기 전에는 그림이 여기에만 있다 */
  private readonly passing = new Set<Promise<void>>()

  constructor(private o: DeskHost) {
    this.api = toolApi({ blocked: o.blocked, host: o.makeHost })
  }

  // ── 켜기 ──
  /** 메뉴, 트레이, 전역 단축키. from이 없으면 기록 창에서 켠 것이다 */
  run(command: string, from?: ToolFrom): void {
    const call = toolCallOf(command)!
    if (from && from !== 'key') this.open(call.tool, from, {}, command)
    // 단축키는 잠긴 동안에도 도구가 받는다. 찍던 녹화를 끝낼 수 있어야 한다
    else void this.call(call.tool, command, from)
  }
  /** 따로 켠다. 잠겨 있으면 잠금을 푼 뒤에 켠다 */
  open(tool: ToolDef, from: ToolFrom, given: Partial<Received> = {}, command = tool.alone!.command): void {
    const why = this.o.blocked(tool)
    if (why) {
      letGo(given.pictures)
      this.o.tell(tool, why)
      this.settle()
      return
    }
    if (this.o.isLocked()) {
      this.hold({ tool, command, from, with: given })
      this.o.showLock()
      return
    }
    // 넘긴 것이 있을 때만 둔다. 받는 도구만 가져가므로 빈 것을 두면 그대로 남는다
    if (!isEmpty(given)) this.inbox.set(tool.id, joined(this.inbox.get(tool.id), given))
    const call = this.call(tool, command, from)
    if (!given.pictures?.length) return
    this.passing.add(call)
    void call.finally(() => this.passing.delete(call))
  }
  private async call(tool: ToolDef, command: string, from?: ToolFrom): Promise<void> {
    const { method, args } = toolCallOf(command)!
    try {
      await this.during(this.api[tool.id]![method]!.apply(undefined, [...args, ...(from ? [from] : [])]))
    } catch (e) {
      this.o.tell(tool, e instanceof Error ? e.message : String(e))
    }
    // 켜는 사이에 잠겨 도구가 가져가지 않았다. 잠금을 풀면 다시 켠다
    if (from && this.o.isLocked() && this.inbox.has(tool.id)) this.hold({ tool, command, from, with: this.received(tool) })
  }
  /** 도구의 창에 보일 수 없는 것을 알린다. 파일 이름이 들어 있을 수 있어 잠긴 동안에는 미룬다 */
  tell(tool: ToolDef, why: string): void {
    if (this.locking || this.o.isLocked()) this.untold.push({ tool, why })
    else this.o.tell(tool, why)
  }
  received(tool: ToolDef): Received {
    const got = joined(this.inbox.get(tool.id), {})
    this.inbox.delete(tool.id)
    return got
  }
  /** 도구가 아직 가져가지 않은 그림의 수 */
  private get left(): number {
    return [...this.inbox.values(), ...this.waiting.map((s) => s.with)].reduce((n, x) => n + (x.pictures?.length ?? 0), 0)
  }

  // ── 잠금 ──
  /** 잠금을 풀면 켤 것이 있거나, 가려 둔 도구 창이 있다. 그러면 잠금을 풀려고 만든 창은 닫아도 된다 */
  get wanted(): boolean {
    return this.waiting.length > 0 || this.live.size > 0
  }
  unlocked(): void {
    for (const { tool, why } of this.untold.splice(0)) this.o.tell(tool, why)
    // 켤 때까지 목록에 둔다. 잠금만 풀 창이 닫힌 것을 보고 앱이 끝나지 않는다
    setImmediate(() => { for (const s of this.waiting.splice(0)) this.open(s.tool, s.from, s.with, s.command) })
  }
  /** 잠긴 동안 여러 번 눌러도 한 번만 켠다 */
  private hold(s: Start): void {
    const same = this.waiting.find((x) => x.tool === s.tool)
    if (!same) {
      this.waiting.push(s)
      return
    }
    Object.assign(same, { command: s.command, from: s.from, with: joined(same.with, s.with) })
  }
  /** 잠금 화면을 닫았다. 나중에 잠금을 풀었을 때 갑자기 뜨지 않게 한다. 넘긴 그림은 다른 곳에 없으므로 남겨 두었다가 연다 */
  forget(): void {
    this.waiting = this.waiting.filter((s) => s.with.pictures?.length)
  }

  // ── 끝내기 ──
  watch(win: BrowserWindow): BrowserWindow {
    this.live.add(win)
    win.on('closed', () => this.live.delete(win))
    return win
  }
  /** 앞에 있는 도구 창을 닫는다. 도구 창이 아니면 false */
  closeFocused(): boolean {
    const win = [...this.live].find((w) => w.isFocused())
    win?.close()
    return !!win
  }
  get hasWindows(): boolean {
    return this.live.size > 0
  }
  /** 이 일이 끝날 때까지 앱을 끝내지 않는다 */
  async during<T>(work: Promise<T>): Promise<T> {
    this.busy.add(work)
    try {
      return await work
    } finally {
      this.busy.delete(work)
      this.settle()
    }
  }
  async write<T>(work: Promise<T>): Promise<T> {
    this.writing.add(work)
    try {
      return await this.during(work)
    } finally {
      this.writing.delete(work)
    }
  }
  /** 끝내기 전에 쓰던 파일을 다 쓴다. 못 썼거나 열지 못한 그림이 있으면 까닭을 돌려준다. 그러면 끝내지 않고 사용자에게 묻는다 */
  async rest(): Promise<string | null> {
    const bad = (await Promise.allSettled(this.writing)).find((r) => r.status === 'rejected')
    if (bad) return bad.reason instanceof Error ? bad.reason.message : String(bad.reason)
    return this.left ? tr('넘긴 그림 {left}장을 아직 열지 못했습니다.', { left: this.left }) : null
  }
  /** 끝내기 전에 모두 마저 쓰게 한다. 막 넘긴 그림이 있으면 받을 도구부터 켠다. 도구는 켤 때 제 할 일을 더하므로 all은 그 뒤에 읽는다 */
  flush(all: () => readonly (() => Promise<string | null>)[], limit: number): Promise<string | null> {
    return flushTools([async () => {
      await Promise.all(this.passing)
      // 까닭이 있으면 쓰던 파일을 기다리지 않고 바로 묻는다. 큰 영상을 만드는 중이면 끝날 때가 없다
      return (await flushTools(all(), limit)) ?? this.rest()
    }], limit)
  }
  /** 끝내지 않기로 했다. 열지 못한 그림이 있으면 다시 켠다 */
  stayed(): void {
    if (this.waiting.length && this.o.isLocked()) this.o.showLock()
    for (const t of TOOLS) if (t.alone && this.inbox.get(t.id)?.pictures.length) void this.call(t, t.alone.command, 'picture')
    // 묻는 동안 도구 창이 모두 닫혔을 수 있다
    this.settle()
  }
  /** 도구만 켰다가 다 닫았으면 앱도 끝낸다 */
  settle(): void {
    // 창을 닫는 처리가 끝난 뒤에 본다
    setImmediate(() => {
      if (this.busy.size || this.live.size || this.waiting.length || this.o.stays()) return
      app.quit()
    })
  }
}
/** 끝내기 전에 도구마다 하던 것을 마저 쓰게 한다. 하나라도 못 쓰면 그 까닭을 돌려준다 */
export async function flushTools(all: readonly (() => Promise<string | null>)[], limit: number): Promise<string | null> {
  const late = Promise.withResolvers<string>()
  const timer = setTimeout(() => late.resolve(tr('도구의 작업을 {n}초 안에 저장하지 못했습니다.', { n: limit / 1000 })), limit)
  try {
    const got = await Promise.all(all.map((f) => Promise.race([f().catch((e: unknown) => {
      logError('tool-quit', e)
      return e instanceof Error ? e.message : String(e)
    }), late.promise])))
    return got.find((x) => x !== null) ?? null
  } finally {
    clearTimeout(timer)
  }
}
