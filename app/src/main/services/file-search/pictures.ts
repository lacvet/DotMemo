/** 그림을 언제 읽을지의 셈과, 남은 그림을 차례로 읽어 모아 적는 흐름. 창과 작업자는 부르는 쪽이 넣는다 */
import type { FileWait } from '../../../shared/types'
import type { PictureRead } from './ocr'
import type { PictureResult } from './save'

/** 이만큼 손대지 않아야 읽는다 (초) */
export const IDLE_SECONDS = 60
/** 읽기 창을 열 때 남아 있어야 하는 메모리. 창이 0.75GB까지 쓴다 */
export const ROOM_OPEN = 2 * 1024 ** 3
/** 이보다 적으면 창을 닫는다. '지금 읽기'도 이만큼은 있어야 연다 */
export const ROOM_MIN = 1024 ** 3
const SAVE_COUNT = 20
const SAVE_EVERY = 20_000

/** process.getSystemMemoryInfo()의 값(KB) */
export interface MemoryInfo {
  free: number
  fileBacked?: number
  purgeable?: number
}
/** 쓸 수 있는 메모리(바이트). 맥은 free가 늘 작아 돌려받을 수 있는 둘을 더한다 */
export const room = (info: MemoryInfo, platform: NodeJS.Platform): number =>
  (info.free + (platform === 'darwin' ? (info.fileBacked ?? 0) + (info.purgeable ?? 0) : 0)) * 1024

export interface Condition {
  /** '지금 읽기'를 눌렀다 */
  hurry: boolean
  battery: boolean
  idleSeconds: number
  room: number
  /** 창이 이미 떠 있다 */
  open: boolean
  /** 녹음을 받아쓰는 중이다. 둘을 함께 돌리면 메모리가 모자란다 */
  hearing?: boolean
}
/** 지금 그림을 읽으면 안 되는 까닭. 없으면 null */
export function pictureWait(at: Condition): FileWait | null {
  if (at.hearing) return 'busy'
  if (!at.hurry && at.battery) return 'battery'
  if (!at.hurry && at.idleSeconds < IDLE_SECONDS) return 'away'
  return at.room < (at.hurry || at.open ? ROOM_MIN : ROOM_OPEN) ? 'memory' : null
}

/** 색인에서 읽기를 기다리는 그림 */
export interface Waiting {
  id: number
  ref: string
  size: number
  mtime: number
}
export interface PictureTurn {
  read(ref: string, stopped: () => boolean): Promise<PictureRead | null>
  save(results: PictureResult[]): Promise<void>
  /** 지금 읽으면 안 되는 까닭. open: 앞 그림을 읽어 창이 떠 있다 */
  blocked(open: boolean): FileWait | null
  /** 문서를 먼저 맞춰야 한다. 읽던 그림은 마저 읽는다 */
  yields(): boolean
  /** 서비스가 멈춘다. 읽던 것도 적을 것도 버린다 */
  halted(): boolean
}

/** 남은 그림을 읽는다. 멈춘 까닭을 돌려준다. null이면 까닭 없이 끝났거나 양보했다 */
export async function readPictures(queue: readonly Waiting[], turn: PictureTurn): Promise<FileWait | null> {
  let held: PictureResult[] = []
  let saved = Date.now()
  let wait: FileWait | null = null
  const flush = async (): Promise<void> => {
    saved = Date.now()
    if (!held.length || turn.halted()) return
    const results = held
    held = []
    await turn.save(results)
  }
  try {
    for (const [i, file] of queue.entries()) {
      if (turn.halted() || turn.yields()) break
      wait = turn.blocked(i > 0)
      if (wait) break
      // 읽는 동안에도 1초마다 본다
      const read = await turn.read(file.ref, () => turn.halted() || (wait = turn.blocked(true)) !== null)
      if (!read) break
      held.push({ ...file, ...read })
      if (held.length >= SAVE_COUNT || Date.now() - saved >= SAVE_EVERY) await flush()
    }
  } finally {
    await flush()
  }
  return wait
}
