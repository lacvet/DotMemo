/** 다듬기 창에서 하는 일. 단추, 메뉴, 글쇠가 함께 부른다 */
import { tr } from '../../../../../shared/i18n'
import { MOST_STEPS, type Step } from '../../../../../shared/tools/steps'
import { api } from '../../../lib/api'
import { toast, toastError } from '../../../lib/toast'
import type { Layer } from '../common/annotate/model'
import { addText as withText, change, coverTargets, indexOf, merge, move, remove, viewAll, withCover } from './model'
import { edit, editDoc, ensure, flush, select, undo, useSheet } from './store'

const undoable = (message: string): void => toast(message, { label: tr('되돌리기'), run: undo })
const doc = () => useSheet.getState().now?.doc
export const canAdd = (): boolean => (doc()?.steps.length ?? 0) < MOST_STEPS

export function addText(after: string | null = useSheet.getState().current): void {
  if (!canAdd()) return
  const id = crypto.randomUUID()
  editDoc((d) => withText(d, after, id), { outside: true })
  select(id)
}
export function drop(ids: readonly string[] = useSheet.getState().picked): void {
  if (!ids.length) return
  editDoc((d) => remove(d, ids), { outside: true })
  undoable(tr('단계 {n}개를 지웠습니다', { n: ids.length }))
}
export function shift(by: -1 | 1): void {
  const { picked } = useSheet.getState()
  editDoc((d) => move(d, picked, by))
  const x = useSheet.getState()
  if (x.now && x.current) useSheet.setState({ said: tr('{n}단계로 옮겼습니다', { n: indexOf(x.now.doc, x.current) + 1 }) })
}
export function mergeInto(ids: readonly string[], keep: string): void {
  editDoc((d) => merge(d, ids, keep), { outside: true })
  useSheet.setState({ merging: null, current: keep, picked: [keep] })
}
/** 고른 것들, 하나만 골랐으면 앞 단계와. 그림이 둘 이상이면 남길 것을 묻는다 */
export function mergeAsk(ids: readonly string[] = useSheet.getState().picked): void {
  const d = doc()
  if (!d || !ids.length) return
  const all = ids.length > 1 ? ids : [d.steps[indexOf(d, ids[0]!) - 1]?.id, ids[0]!].filter((x): x is string => !!x)
  const steps = d.steps.filter((s) => all.includes(s.id))
  if (steps.length < 2) return
  const pictures = steps.filter((s) => s.shot)
  if (pictures.length > 1) useSheet.setState({ merging: steps.map((s) => s.id), current: ids.at(-1)!, picked: all })
  else mergeInto(steps.map((s) => s.id), (pictures[0] ?? steps[0]!).id)
}

export function applyViewAll(from: string): void {
  let changed = 0
  editDoc((d) => {
    const x = viewAll(d, from)
    changed = x.changed
    return x.doc
  }, { outside: true })
  if (changed) undoable(tr('단계 {n}개의 보이는 곳을 바꿨습니다', { n: changed }))
}
/** 가리는 레이어를 크기가 같은 모든 화면에 넣는다. join: 방금 그린 것과 한 번에 되돌린다 */
export async function coverAll(cover: Layer, from: Step, join: boolean): Promise<void> {
  const d = doc()
  if (!d || !from.shot) return
  const { ids, other } = coverTargets(d, from.shot)
  for (const id of ids) await ensure(id)
  edit((snap) => {
    let next = snap.doc
    const marks = { ...snap.marks }
    for (const id of ids) {
      const had = marks[id]
      if (!had) continue
      const now = withCover(had, cover)
      if (now === had) continue
      marks[id] = now
      next = change(next, id, { marks: 'own' })
    }
    return { doc: next, marks }
  }, { outside: true, join })
  useSheet.setState({ covering: false, offer: null, wave: true })
  setTimeout(() => useSheet.setState({ wave: false }), 600)
  undoable(tr('단계 {n}개에 가렸습니다', { n: ids.length }) + (other ? ` · ${tr('크기가 다른 단계 {m}개에는 넣지 않았습니다', { m: other })}` : ''))
}
/** 적던 것을 마저 적고 더 찍으러 간다. step: 이 단계의 화면만 */
export async function more(step?: string): Promise<void> {
  const why = await flush()
  if (why) throw new Error(why)
  await api.steps.more(step)
}
export const moreNow = (step?: string): void => void more(step).catch(toastError)
export const stepNo = (id: string | null): number => (doc() ? indexOf(doc()!, id) : -1) + 1
export function go(by: -1 | 1): void {
  const d = doc()
  if (!d) return
  const to = d.steps[indexOf(d, useSheet.getState().current) + by]
  if (to) select(to.id)
}
