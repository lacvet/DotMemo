/** 다른 앱을 쓰는 중에도 듣는 단축키. 빠른 메모와 도구가 함께 쓴다. 등록하지 못하면 까닭을 남긴다 */
import { toAccelerator } from './accelerator'
import type { Os } from './os'
import { tr, trLater } from '../../shared/i18n'

export interface KeyJob {
  setting: string
  name: string
  /** 비우면 쓰는 동안에만 듣는다. 도구가 hold로 잡았을 때만 운영체제에 등록한다 */
  run?(): void
}
interface Held {
  value: string
  accelerator: string | null
  error: string | null
}
const PLAIN = trLater('Ctrl(⌘)이나 Alt(⌥)를 포함한 조합을 쓰세요.')
const BUSY = trLater('다른 프로그램이 이미 쓰는 단축키입니다. 다른 조합을 고르세요.')
const SYSTEM = trLater('맥이 화면을 찍을 때 쓰는 단축키입니다. 다른 조합을 고르세요.')
/** 맥의 화면 캡처 단축키. 등록하면 운영체제의 것을 빼앗는다 */
const MAC_CAPTURE = /^(?:Command|Control)\+(?:Control\+)?Shift\+[3-6]$/

export class GlobalKeys {
  private held = new Map<string, Held>()
  /** 쓰는 동안에만 듣는 것 가운데 지금 잡은 것과 할 일 */
  private live = new Map<string, () => void>()
  constructor(
    private os: Pick<Os, 'registerShortcut' | 'unregisterShortcut'>,
    private jobs: readonly KeyJob[],
    private platform: NodeJS.Platform = process.platform
  ) {}

  handles(setting: string): boolean {
    return this.jobs.some((j) => j.setting === setting)
  }
  private jobOf(setting: string): KeyJob {
    return this.jobs.find((j) => j.setting === setting)!
  }
  /** 누르면 할 일. 쓰는 동안에만 듣는 것을 잡지 않았으면 없다 */
  private runOf(job: KeyJob): (() => void) | undefined {
    return job.run ?? this.live.get(job.setting)
  }
  /** 바꾸지 못하면 까닭을 돌려주고 전에 쓰던 것을 그대로 둔다 */
  set(setting: string, value: string): string | null {
    const job = this.jobOf(setting)
    const was = this.held.get(setting)
    if (was && was.value === value && !was.error) return null
    const next = value ? toAccelerator(value, this.platform) : null
    const error = value ? this.register(job, next, was) : null
    if (error) return error
    const run = this.runOf(job)
    // 잡지 않은 동안에는 쓸 수 있는 조합인지 보려고 등록했을 뿐이다
    if (!run && next) this.os.unregisterShortcut(next)
    if (run && was?.accelerator && was.accelerator !== next) this.os.unregisterShortcut(was.accelerator)
    this.held.set(setting, { value, accelerator: next, error: null })
    return null
  }
  /**
   * 쓰는 동안에만 듣는 것을 잡는다. 이때부터 다른 프로그램은 이 조합을 받지 못하므로, 쓰고 나면 꼭 release로 놓는다.
   * 등록하지 못하면 까닭을 돌려준다. 설정이 비어 있으면 잡을 것이 없다
   */
  hold(setting: string, value: string, run: () => void): string | null {
    const job = this.jobOf(setting)
    this.release(setting)
    this.live.set(setting, run)
    const next = value ? toAccelerator(value, this.platform) : null
    const error = value ? this.register(job, next, undefined) : null
    this.held.set(setting, { value, accelerator: error ? null : next, error })
    return error
  }
  /** 잡은 것을 놓는다. 여러 번 불러도 된다 */
  release(setting: string): void {
    if (!this.live.delete(setting)) return
    const was = this.held.get(setting)
    if (was?.accelerator) this.os.unregisterShortcut(was.accelerator)
  }
  private register(job: KeyJob, next: string | null, was: Held | undefined): string | null {
    if (!next || !/Command|Control|Alt|^F\d/.test(next)) return tr(PLAIN)
    if (this.platform === 'darwin' && MAC_CAPTURE.test(next)) return tr(SYSTEM)
    if (next === was?.accelerator) return null
    const other = this.jobs.find((j) => j !== job && this.held.get(j.setting)?.accelerator === next)
    if (other) return tr('‘{name}’ 단축키와 같습니다. 다른 조합을 고르세요.', { name: other.name })
    try {
      return this.os.registerShortcut(next, this.runOf(job) ?? (() => {})) ? null : tr(BUSY)
    } catch (e) {
      return tr('단축키를 등록하지 못했습니다: {why}', { why: e instanceof Error ? e.message : String(e) })
    }
  }
  /** 설정에 적힌 대로 맞춘다. off: 정책이 꺼서 듣지 않을 것 */
  apply(settings: Record<string, string>, off: (setting: string) => boolean = () => false): void {
    for (const job of this.jobs) {
      const { setting } = job
      const value = off(setting) ? '' : (settings[setting] ?? '')
      // 잡지 않은 것은 조합만 적어 둔다. 다른 단축키를 정할 때 겹치는지 본다
      if (!this.runOf(job)) {
        this.held.set(setting, { value, accelerator: value ? toAccelerator(value, this.platform) : null, error: null })
        continue
      }
      const error = this.set(setting, value)
      if (error) this.held.set(setting, { value, accelerator: this.held.get(setting)?.accelerator ?? null, error })
    }
  }
  /** 등록한 조합과 등록하지 못한 까닭 */
  state(): { setting: string; name: string; keys: string; error: string | null }[] {
    return this.jobs.map(({ setting, name }) => {
      const h = this.held.get(setting)
      return { setting, name, keys: h?.accelerator && !h.error ? h.value : '', error: h?.error ?? null }
    })
  }
}
