/** 조정과 효과의 판이 보이는 것과 하는 일 */
import { SlidersHorizontal, Sparkles } from 'lucide-react'
import { create } from 'zustand'
import { firstOf, type Kernel, kernelOf, type Setting } from '../kernels'
import { tellError } from '../refusal'
import { paint, usePaint } from '../store'
import { beginTask, endTask } from '../tasks/task'
import { latest } from '../tools/latest'
import { pan } from '../tools/look'
import { EffectPanel } from './EffectPanel'
import { handOver } from './peek'
import { tr } from '../../../../../../shared/i18n'

interface FxState {
  kernel: Kernel | null
  setting: Setting
  /** 앞뒤를 가르는 자리(문서의 가로) */
  cut: number | null
  histogram: number[]
  working: boolean
}
export const useFx = create<FxState>()(() => ({ kernel: null, setting: { n: {}, curve: [], ink: '#111113' }, cut: null, histogram: [], working: false }))
const { getState: now, setState: set } = useFx
/** 효과마다 마지막으로 적용한 값. 앱을 끄면 잊는다 */
const known = new Map<string, Setting>()
let last: { kernel: Kernel; setting: Setting } | null = null
/** 앞뒤 견주기를 껐으면 다음에도 끈 채로 연다 */
let compare = true
let send = latest(async (_: Setting) => {})

const iconOf = (k: Kernel): string => (k.kind === 'adjust' ? 'sliders' : 'sparkles')
/** 보이는 그림의 가운데 */
function middle(): number {
  const { doc, view, room } = usePaint.getState()
  const [left, right] = [Math.max(0, -view.x / view.z), Math.min(doc!.w, (room.w - view.x) / view.z)]
  return Math.round((left + right) / 2)
}
export function openFx(id: string): void {
  if (!usePaint.getState().doc) return
  handOver()
  const kernel = kernelOf(id)
  const { ink } = usePaint.getState()
  const setting = { ...(known.get(id) ?? firstOf(kernel)), ink }
  const cut = compare ? middle() : null
  beginTask({
    id: `fx-${id}`, icon: kernel.kind === 'adjust' ? SlidersHorizontal : Sparkles, say: tr(kernel.name), ok: tr('적용'),
    Panel: EffectPanel, cursor: 'grab', hands: { press: pan },
    run: apply, cancel: close
  })
  set({ kernel, setting, cut, histogram: [], working: false })
  send = latest((v: Setting) => paint.fx.set(v))
  paint.fx.open(id, setting, cut).then((histogram) => set({ histogram }), (e: unknown) => {
    close()
    tellError(e)
  })
}
export function tune(p: Partial<Setting>): void {
  const setting = { ...now().setting, ...p }
  set({ setting })
  send.push(setting)
}
export function split(cut: number | null): void {
  const doc = usePaint.getState().doc!
  const at = cut === null ? null : Math.max(0, Math.min(doc.w, Math.round(cut)))
  set({ cut: at })
  void paint.send.fx.split(at)
}
export function toggleSplit(): void {
  compare = now().cut === null
  split(compare ? middle() : null)
}
function close(): void {
  const { kernel } = now()
  if (!kernel) return
  set({ kernel: null, working: false })
  endTask(`fx-${kernel.id}`)
  void paint.send.desk.abort()
  void paint.send.files.halt()
}
async function apply(): Promise<void> {
  const { kernel, setting, working } = now()
  if (!kernel || working) return
  set({ working: true })
  try {
    await paint.fx.set(setting)
    await paint.fx.apply(tr(kernel.name), iconOf(kernel))
    known.set(kernel.id, setting)
    last = { kernel, setting }
    if (now().kernel !== kernel) return
    set({ kernel: null, working: false })
    endTask(`fx-${kernel.id}`)
  } finally {
    set({ working: false })
  }
}
/** 마지막 효과를 같은 값으로 한 번 더 */
export async function repeatFx(): Promise<void> {
  if (!last) return
  await paint.fx.again(last.kernel.id, last.setting, tr(last.kernel.name), iconOf(last.kernel)).catch(tellError)
}
export const canRepeat = (): boolean => last !== null
