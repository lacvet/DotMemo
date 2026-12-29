/** 받아쓰기를 기다릴지, 스레드 몇으로 할지, 얼마나 남았는지(계획 6절). 값을 받아 셈만 한다 */
import type { Capturing, SpeechWait } from '../../../../shared/tools/speech'

export const ROOM_TO_START = 2 * 1024 ** 3
export const ROOM_TO_GO_ON = 512 * 1024 ** 2
/** 이만큼 비우면 넷으로 한다(초) */
const IDLE = 60

export interface Condition {
  capturing: Capturing | null
  battery: boolean
  idleSeconds: number
  /** 남은 메모리(바이트) */
  free: number
  /** 한꺼번에 돌릴 수 있는 스레드 */
  cpus: number
  /** '지금 빨리' */
  hurry: boolean
  /** 엔진이 열려 있다 */
  running: boolean
}
export type Pace = { wait: SpeechWait } | { threads: number }

export function pace(c: Condition): Pace {
  if (c.capturing) return { wait: c.capturing }
  if (c.battery && !c.hurry) return { wait: 'battery' }
  if (c.free < (c.running ? ROOM_TO_GO_ON : ROOM_TO_START)) return { wait: 'memory' }
  const fast = c.hurry || c.idleSeconds > IDLE
  const [slow, quick] = c.cpus < 8 ? [1, 2] : [2, 4]
  return { threads: fast ? quick : slow }
}

/** 이만큼 해 본 뒤부터 이번 것의 빠르기를 믿는다 */
const ENOUGH = 4
const RECENT = 8
const UNIT = 300

/** left: 남은 소리(초). ratios: 지금 스레드로 한 조각마다 걸린 시간 ÷ 소리의 길이. saved: 앞 녹음에서 잰 값. 모르면 null */
export function remaining(left: number, ratios: readonly number[], saved: number | null): number | null {
  const recent = ratios.slice(-RECENT).sort((a, b) => a - b)
  const mid = recent.length >> 1
  const ratio = recent.length >= ENOUGH ? (recent.length % 2 ? recent[mid]! : (recent[mid - 1]! + recent[mid]!) / 2) : saved
  return ratio === null ? null : Math.ceil((left * ratio) / UNIT) * UNIT
}
