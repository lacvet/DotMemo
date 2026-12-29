/** 효과의 목록을 훑는 동안 그림에 비춰 본다. 느린 것은 다음부터 목록의 작은 그림으로만 보인다 */
import { kernelOf, sampleOf } from '../kernels'
import { paint, usePaint } from '../store'
import { latest } from '../tools/latest'

/** 이만큼 머물러야 비춘다. 지나가기만 한 것은 계산하지 않는다 (ms) */
const DWELL = 90
/** 이보다 오래 걸리면 훑을 때마다 끊긴다 (ms) */
const SLOW = 100
const slow = new Set<string>()
let on: string | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let send = latest(async (_: string) => {})

const show = async (id: string): Promise<void> => {
  // 앞의 것을 계산하는 동안 벗어났다
  if (on !== id) return
  const ms = await paint.fx.peek(id, { ...sampleOf(kernelOf(id)), ink: usePaint.getState().ink })
  if (ms !== null && ms > SLOW) slow.add(id)
}
export function peek(id: string): void {
  clearTimeout(timer)
  // 하던 일이 그림에 보이고 있으면 건드리지 않는다
  if (usePaint.getState().task) return
  if (slow.has(id)) {
    unpeek()
    return
  }
  timer = setTimeout(() => {
    if (on === null) send = latest(show)
    on = id
    send.push(id)
  }, DWELL)
}
export function unpeek(): void {
  clearTimeout(timer)
  if (on === null) return
  on = null
  void paint.send.files.halt()
}
/** 고른 효과가 그림을 이어받는다. 비추던 것을 따로 치우지 않는다 */
export function handOver(): void {
  clearTimeout(timer)
  on = null
}
