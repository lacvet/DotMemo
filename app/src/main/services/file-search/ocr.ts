/** 그림 한 장을 읽기 창으로 읽는다. 창 하나를 열어 두고 한 번에 한 장만 읽으며, 한동안 쉬면 닫는다 */
import { open } from 'node:fs/promises'
import { MAX_PIXELS, MIN_SIDE, type OcrBegin, type OcrLine, type OcrStep } from '../../../shared/ocr'
import { imageSize } from '../export/image-size'

/** 한 장에 들이는 시간의 한도. 넘으면 읽은 데까지 남긴다 */
export const PIC_LIMIT = 180_000
/** 창이 이만큼 답이 없으면 닫는다 */
export const PIC_HANG = 30_000
export const CLOSE_AFTER = 60_000
const STEP = 1000
/** 크기를 알려고 읽는 머리글의 길이 */
const HEAD = 256 * 1024

/** 읽기 창 하나. ocr-window.ts가 만들고 시험은 가짜를 넣는다 */
export interface OcrPage {
  /** 다음에 begin이 읽을 그림. 파일의 자리이거나 PNG 자체다. null이면 앞의 것을 놓는다 */
  show(picture: string | Uint8Array | null): void
  begin(): Promise<OcrBegin>
  step(ms: number): Promise<OcrStep>
  destroy(): void
}

export interface PictureLine {
  text: string
  /** [x, y, 폭, 높이] 천분율 */
  box: number[]
}
export interface PictureRead {
  /** retry: 창이 죽거나 오류가 났다. 다음에 다시 읽는다 */
  state: 'ok' | 'empty' | 'broken' | 'big' | 'slow' | 'retry'
  lines: PictureLine[]
  cut: boolean
}
const only = (state: PictureRead['state']): PictureRead => ({ state, lines: [], cut: false })

class Hung extends Error {}

/** 머리글로 화소 수를 본다. 모르는 형식(webp, 돌려 찍은 사진)은 null이고 창이 연 뒤에 본다 */
async function headSize(path: string | Uint8Array): Promise<{ width: number; height: number } | null> {
  if (typeof path !== 'string') return imageSize(Buffer.from(path.buffer, path.byteOffset, Math.min(path.byteLength, HEAD)))
  const file = await open(path, 'r').catch(() => null)
  if (!file) return null
  try {
    const head = Buffer.alloc(HEAD)
    const { bytesRead } = await file.read(head, 0, HEAD, 0)
    return imageSize(head.subarray(0, bytesRead))
  } catch {
    return null
  } finally {
    await file.close()
  }
}

const union = (a: number[], b: number[]): number[] => {
  const x = Math.min(a[0]!, b[0]!)
  const y = Math.min(a[1]!, b[1]!)
  return [x, y, Math.max(a[0]! + a[2]!, b[0]! + b[2]!) - x, Math.max(a[1]! + a[3]!, b[1]! + b[3]!) - y]
}
/** 같은 행의 조각은 한 줄로 잇는다 */
function gather(lines: PictureLine[], read: readonly OcrLine[]): void {
  for (const piece of read) {
    const last = lines.at(-1)
    if (piece.first || !last) lines.push({ text: piece.text, box: piece.box })
    else {
      last.text += ` ${piece.text}`
      last.box = union(last.box, piece.box)
    }
  }
}

export class PictureReader {
  private page: Promise<OcrPage> | null = null
  private idle: ReturnType<typeof setTimeout> | undefined
  private drop: (() => void) | null = null
  /** 창이 하나이므로 차례로 읽는다 */
  private last: Promise<unknown> = Promise.resolve()
  /** 사용자가 기다리는 그림의 수 */
  private urgent = 0

  constructor(private open: () => Promise<OcrPage>, private size = headSize) {}

  /** null: 그만두었다. 창을 열지 못하면 던진다. 사용자가 기다리는 그림이 오면 읽던 것을 그만두고, 부른 쪽이 나중에 처음부터 다시 읽는다 */
  read(path: string, stopped: () => boolean): Promise<PictureRead | null> {
    return this.inTurn(() => this.one(path, () => this.urgent > 0 || stopped()))
  }
  /** 사용자가 기다리는 그림. 뒤에서 읽던 것보다 먼저 읽는다 */
  async readFirst(png: Uint8Array, stopped: () => boolean): Promise<PictureRead | null> {
    this.urgent++
    try {
      return await this.inTurn(() => this.one(png, stopped))
    } finally {
      this.urgent--
    }
  }
  private inTurn<T>(read: () => Promise<T>): Promise<T> {
    const turn = this.last.then(read)
    this.last = turn.catch(() => {})
    return turn
  }

  private async one(path: string | Uint8Array, stopped: () => boolean): Promise<PictureRead | null> {
    const size = await this.size(path)
    if (size && size.width * size.height > MAX_PIXELS) return only('big')
    if (size && Math.min(size.width, size.height) < MIN_SIDE) return only('empty')
    if (stopped()) return null
    clearTimeout(this.idle)
    try {
      this.page ??= this.open()
      // 창을 열지 못한 것은 그림 탓이 아니다
      const page = await this.guard(this.page).catch((e: unknown) => {
        this.shut()
        if (stopped()) return null
        throw e
      })
      if (!page) return null
      return await this.walk(page, path, stopped).finally(() => page.show(null))
    } finally {
      this.rest()
    }
  }

  private async walk(page: OcrPage, path: string | Uint8Array, stopped: () => boolean): Promise<PictureRead | null> {
    const lines: PictureLine[] = []
    const started = Date.now()
    const some = (cut: boolean): PictureRead | null => (lines.length ? { state: 'ok', lines, cut } : null)
    try {
      page.show(path)
      const begun = await this.guard(page.begin())
      if (begun.state !== 'ok') return only(begun.state)
      for (;;) {
        if (stopped()) return null
        const step = await this.guard(page.step(STEP))
        gather(lines, step.lines)
        if (step.done) return some(false) ?? only('empty')
        if (Date.now() - started >= PIC_LIMIT) return some(true) ?? only('slow')
      }
    } catch (e) {
      this.shut()
      if (stopped()) return null
      if (e instanceof Hung) return some(true) ?? only('slow')
      console.warn('[file-search] 그림을 읽지 못했습니다', e)
      return only('retry')
    }
  }

  /** 창의 답을 기다린다. 30초가 넘거나 창을 닫으면 그만 기다린다 */
  private guard<T>(answer: Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Hung('The reading window did not answer')), PIC_HANG)
      const drop = (): void => {
        clearTimeout(timer)
        reject(new Error('The reading window was closed'))
      }
      this.drop = drop
      answer.then(resolve, reject).finally(() => {
        clearTimeout(timer)
        if (this.drop === drop) this.drop = null
      })
    })
  }

  private rest(): void {
    clearTimeout(this.idle)
    if (!this.page) return
    this.idle = setTimeout(() => this.close(), CLOSE_AFTER)
    this.idle.unref?.()
  }

  /** 뒤에서 읽던 쪽이 창을 닫는다. 사용자가 기다리는 그림이 있으면 그대로 둔다 */
  close(): void {
    if (!this.urgent) this.shut()
  }
  /** 창을 바로 닫는다. 기다리던 답은 버린다 */
  shut(): void {
    clearTimeout(this.idle)
    const page = this.page
    this.page = null
    this.drop?.()
    void page?.then((p) => p.destroy(), () => {})
  }
}
