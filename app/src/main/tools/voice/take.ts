/** 하고 있는 녹음 하나의 길이와 소리의 크기. 조용한 까닭을 짐작해 알릴 때를 정한다. 시계도 화면도 모른다 */
import { type Hush, LEVELS_PER_SECOND } from '../../../shared/tools/voice'

/** 이보다 작으면 소리가 들어오지 않는 것으로 본다. 0은 -60dB, 255는 0dB */
const NOTHING = 2
/** 이보다 작으면 아무도 말하지 않는 것으로 본다(-45dB쯤) */
const QUIET = 64
const seconds = (n: number): number => n * LEVELS_PER_SECOND
/** 처음부터 소리가 없으면 마이크를 잘못 고른 것이다 */
const DEAF_AT_FIRST = seconds(6)
/** 듣던 소리가 뚝 끊긴 채 이어질 때 */
const DEAF_LATER = seconds(60)
const LONG = seconds(10 * 60)
/** 이만큼 조용하면 멈춘다. 끝내지는 않는다 */
export const TOO_LONG = seconds(30 * 60)

export class Take {
  /** ms */
  now = 0
  bytes = 0
  readonly flags: number[] = []
  private all = new Uint8Array(4096)
  private size = 0
  private nothing = 0
  private quiet = 0
  private heard = false

  constructor(readonly id: string, readonly entryId: string, /** 쓰고 있는 파일의 이름 */ readonly fileName: string, readonly startedAt: number) {}

  add(now: number, levels: readonly number[], bytes: number): void {
    this.now = Math.max(this.now, now)
    this.bytes = Math.max(this.bytes, bytes)
    for (const x of levels) {
      const v = Math.max(0, Math.min(255, Math.round(x) || 0))
      if (this.size === this.all.length) {
        const more = new Uint8Array(this.size * 2)
        more.set(this.all)
        this.all = more
      }
      this.all[this.size++] = v
      this.nothing = v <= NOTHING ? this.nothing + 1 : 0
      this.quiet = v <= QUIET ? this.quiet + 1 : 0
      if (v > NOTHING) this.heard = true
    }
  }
  /** 처음부터의 소리의 크기 */
  get levels(): Uint8Array {
    return this.all.slice(0, this.size)
  }
  tail(n: number): number[] {
    return [...this.all.subarray(Math.max(0, this.size - n), this.size)]
  }
  get hush(): Hush | null {
    if (this.nothing >= (this.heard ? DEAF_LATER : DEAF_AT_FIRST)) return 'mic'
    return this.quiet >= LONG ? 'long' : null
  }
  get tooLong(): boolean {
    return this.quiet >= TOO_LONG
  }
  /** 사람이 그대로 두라고 했거나 마이크를 바꿨다. 처음부터 다시 센다 */
  stay(): void {
    this.nothing = 0
    this.quiet = 0
    this.heard = false
  }
}
