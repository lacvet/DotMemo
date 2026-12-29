/** 절차 기록의 시작, 이어서 하기, 목록 */
import { tr, trLater } from '../../../shared/i18n'
import type { ToolFrom } from '../../../shared/tools/alone'
import { SHOT_KEY, type StepDoc, type StepsLeft } from '../../../shared/tools/steps'
import { DEFAULT_SETTINGS } from '../../../shared/settings'
import type { ToolHost } from '../common/host'
import type { StepsAdapter } from './adapter'
import { Editing } from './editing'
import { Recorder } from './recorder'
import { noteOpen, openId } from './remember'

const RECORDING = trLater('절차를 기록하는 중입니다. 끝낸 뒤에 다시 하세요.')
const MOVING = trLater('데이터 폴더를 옮기는 중입니다. 앱이 다시 켜진 뒤에 기록하세요.')

export class StepsService {
  readonly recorder: Recorder
  readonly editing: Editing
  /** 시작하는 중에 또 누르면 초안이 둘 생긴다 */
  private opening = false
  /** 켤 때 빈 초안을 치우는 일 */
  readonly swept: Promise<void>

  constructor(private host: ToolHost, readonly eye: StepsAdapter, quiet: boolean) {
    const drafts = host.core.stepDrafts
    this.swept = drafts.sweep()
    this.recorder = new Recorder({
      host, eye, drafts, quiet, create: (from) => drafts.create(from),
      done: async (doc) => {
        if (doc) return this.editing.show(doc)
        noteOpen(host, null)
        if (this.editing.open) this.editing.back()
      }
    })
    this.editing = new Editing({
      host, drafts, quiet, more: (doc, step) => this.recorder.begin(doc, { stay: true, more: true, only: step }),
      recording: (id) => this.recorder.using === id
    })
    host.onLock((now) => {
      this.recorder.lock(now)
      return this.editing.lock(now)
    })
    host.onQuit(async (why) => {
      if (why === 'move' && this.recorder.active) return tr(RECORDING)
      await this.recorder.rest()
      await this.editing.settled()
      const said = await this.editing.finish()
      await drafts.rest()
      return said
    })
  }
  private get drafts(): ToolHost['core']['stepDrafts'] {
    return this.host.core.stepDrafts
  }

  // ── 시작 ──
  start = async (from?: ToolFrom): Promise<void> => {
    if (this.host.isLocked()) return this.host.showMain()
    if (from === 'work') {
      const id = this.host.received().work
      return id ? this.open(id) : undefined
    }
    await this.begin(null, !from)
  }
  here = async (entryId?: string): Promise<void> => {
    const entry = entryId ? this.host.core.entries.require(entryId) : null
    if (entry?.isLocked) throw new Error(tr('편집을 막아 둔 기록입니다.'))
    if (this.host.isLocked()) return this.host.showMain()
    await this.begin(entry?.id ?? null, true)
  }
  insert = async (entryId: string): Promise<null> => {
    await this.here(entryId)
    return null
  }
  /** fromMain: 앱 창에서 켰다. 찍는 화면을 가리지 않게 앱 창을 숨긴다 */
  private async begin(from: string | null, fromMain: boolean): Promise<void> {
    if (this.recorder.active) return this.recorder.reveal()
    if (this.editing.open) return this.editing.back()
    if (this.host.isMoving()) throw new Error(tr(MOVING))
    if (this.opening) return
    this.opening = true
    try {
      // 앞서 끝내지 못한 것이 있으면 먼저 묻는다. 기록에서 시작한 것은 새로 만든다
      if (!from && (await this.ask())) return
      const doc = await this.drafts.create(from)
      this.recorder.begin(doc, { stay: !fromMain })
    } finally {
      this.opening = false
    }
  }
  private async ask(): Promise<boolean> {
    const id = openId(this.host)
    if (!id) return false
    const left = (await this.drafts.list()).find((x) => x.id === id)
    if (!left || left.broken || !left.count) {
      noteOpen(this.host, null)
      return false
    }
    this.recorder.ask(await this.drafts.read(id), left)
    return true
  }
  resume = async (): Promise<boolean> => {
    if (this.host.isLocked() || this.recorder.active || this.editing.open || this.opening) return false
    this.opening = true
    try {
      return await this.ask()
    } finally {
      this.opening = false
    }
  }

  // ── 목록 ──
  list = (): Promise<StepsLeft[]> => (this.host.isLocked() ? Promise.resolve([]) : this.drafts.list())
  small = async (id: string, shot: string): Promise<Uint8Array<ArrayBuffer> | null> => (this.host.isLocked() ? null : this.drafts.small(id, shot))
  open = async (id: string): Promise<void> => {
    if (this.host.isLocked()) return this.host.showMain()
    if (this.recorder.active) throw new Error(tr(RECORDING))
    if (this.editing.isMaking) throw new Error(tr('기록을 만드는 중입니다.'))
    if (this.editing.open && this.editing.using !== id) throw new Error(tr('다른 절차를 다듬고 있습니다. 그 창을 닫고 다시 여세요.'))
    if (this.editing.open) return this.editing.back()
    const doc: StepDoc = await this.drafts.read(id).catch((e: unknown) => {
      this.host.dropWork(id)
      throw e
    })
    await this.editing.show(doc)
  }
  toss = async (id: string): Promise<void> => {
    if (this.recorder.using === id || this.editing.uses(id)) throw new Error(tr('지금 쓰는 절차는 버릴 수 없습니다. 창을 닫고 다시 하세요.'))
    await this.drafts.drop(id)
    this.host.dropWork(id)
    if (openId(this.host) === id) noteOpen(this.host, null)
  }

  // ── 막대의 나머지 ──
  setKeys = (keys: unknown): void => {
    const { settings } = this.host.core
    const was = settings.get(SHOT_KEY, (DEFAULT_SETTINGS as Record<string, string>)[SHOT_KEY])
    settings.setMany({ [SHOT_KEY]: String(keys) })
    if (this.recorder.state().phase !== 'live') return
    const error = this.host.holdKey(SHOT_KEY, () => this.recorder.press())
    if (!error) return
    settings.setMany({ [SHOT_KEY]: was })
    this.host.holdKey(SHOT_KEY, () => this.recorder.press())
    throw new Error(error)
  }
  askScreen = (): Promise<boolean> => this.eye.ask()
  openSettings = (): Promise<void> => this.eye.openSettings()
}
