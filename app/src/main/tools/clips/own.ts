/** 내가 클립보드에 넣은 것을 기억해 다시 모으지 않는다. 메모리에만 있고, 다른 것이 복사되면 잊는다 */
import type { ClipSource, Picture } from '../../../shared/tools/clips'
import type { Made } from './out'

/** 넣은 뒤 그 알림이 올 때까지 */
const NOTICE = 2000
/** 운영체제가 그림을 다시 만들어 바이트가 달라질 수 있어 크기로 견준다 */
const PICTURE = 10_000
const lines = (t: string): string => t.replace(/\r\n/g, '\n')

/** 읽은 것. 글과 그림만 적어 둔다 */
export interface Seen { text?: string; picture?: Picture }
export function watched(source: ClipSource, seen: Seen): ClipSource {
  return {
    formats: () => source.formats(),
    uris: () => source.uris(),
    flag: (format) => source.flag(format),
    text: async () => (seen.text = await source.text()),
    html: () => source.html(),
    image: async () => (seen.picture = await source.image())
  }
}

export class Own {
  private last: { text?: string; size?: Made['size']; at: number } | null = null
  private due = 0

  wrote(made: Made, now: number): void {
    this.last = { at: now, ...(made.out.text === undefined ? {} : { text: lines(made.out.text) }), ...(made.size ? { size: made.size } : {}) }
    this.due = now + NOTICE
  }
  /** 이번 알림이 내가 넣은 것의 알림으로 보이는지. 넣은 뒤 처음 한 번만 */
  expected(now: number): boolean {
    const mine = now < this.due
    this.due = 0
    return mine
  }
  /** 읽은 것이 내가 넣은 것인지. 아니면 잊는다 */
  is({ text, picture }: Seen, now: number): boolean {
    const last = this.last
    if (!last) return false
    const same = text?.trim()
      ? lines(text) === last.text
      : !!picture && !!last.size && now - last.at < PICTURE && picture.width === last.size.width && picture.height === last.size.height
    if (!same) this.last = null
    return same
  }
  forget(): void {
    this.last = null
    this.due = 0
  }
}
