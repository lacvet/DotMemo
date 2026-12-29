/** 표에 여러 칸 붙여넣기. 한 번의 작업으로 쓰고, 실패하거나 실행 취소하면 이전 값으로 되돌린다. */
import type { RenamedLinks } from '../../../../../shared/types'
import { api, type EntryPatch, type EntrySummary, type PropertyValue } from '../../../lib/api'
import { useUi } from '../../../lib/store'
import { toast, toastError } from '../../../lib/toast'
import { confirm } from '../../../ui'
import { changeFor, OPTION_COLORS, type Change, type Field } from '../model/fields'
import { groupValue, type Group } from '../model/query'
import { planPaste, type Plan } from '../model/sheet'
import { hold, isHeld } from './hold'
import type { Item } from './ListView'
import type { Coll } from './state'
import { isTitled } from '../../../../../shared/day-title'
import { sentences, tr } from '../../../../../shared/i18n'
import { num } from '../../../../../shared/i18n/dates'

/** 표의 줄. 묶은 표에는 묶음마다 계산 줄이 있다 */
export type TableItem = Item | { kind: 'summary'; group: Group }
const MAX_CELLS = 20_000
interface Write {
  id: string
  patch?: EntryPatch
  props: [string, PropertyValue][]
}
const count = (n: number): string => num(n)

/** 붙인 값과, 되돌릴 때 쓸 이전 값 */
function writesOf(plan: Plan, c: Coll): { next: Write[]; back: Write[] } {
  const next: Write[] = []
  const back: Write[] = []
  for (const { entry: e, changes } of plan.edits) {
    const patches = changes.flatMap((x) => x.patch ?? [])
    const patch = patches.length ? (Object.assign({}, ...patches) as EntryPatch) : undefined
    const props = changes.flatMap((x) => x.prop ?? [])
    next.push({ id: e.id, patch, props: props.map((p) => [p.id, p.value]) })
    back.push({
      id: e.id,
      patch: patch && (Object.fromEntries(Object.keys(patch).map((k) => [k, k === 'tags' ? e.tags.map((t) => t.name) : e[k as keyof EntrySummary]])) as EntryPatch),
      props: props.map((p) => [p.id, c.values[e.id]?.[p.id] ?? null])
    })
  }
  return { next, back }
}
async function write(list: readonly Write[]): Promise<void> {
  const groups = new Map<string, { ids: string[]; patch: EntryPatch }>()
  for (const w of list) {
    if (!w.patch) continue
    const k = JSON.stringify(w.patch)
    const g = groups.get(k)
    if (g) g.ids.push(w.id)
    else groups.set(k, { ids: [w.id], patch: w.patch })
  }
  const jobs = [
    ...[...groups.values()].map((g) => () => api.entries.updateMany(g.ids, g.patch)),
    ...list.flatMap((w) => w.props.map(([p, v]) => () => api.properties.setValue(w.id, p, v)))
  ]
  // 하나씩 기다리면 느리고, 한꺼번에 보내면 그동안 다른 요청이 밀린다
  for (let i = 0; i < jobs.length; i += 50) await Promise.all(jobs.slice(i, i + 50).map((run) => run()))
}

/** 제목이 바뀐 기록을 가리키던 [[옛 제목]]도 고친다 */
async function renameLinks(plan: Plan, linked: ReadonlySet<string>): Promise<RenamedLinks[]> {
  const done: RenamedLinks[] = []
  for (const { entry: e, changes } of plan.edits) {
    const to = changes.find((x) => x.patch?.title)?.patch?.title
    if (!to || !e.title.trim() || !linked.has(e.id) || isTitled(await api.entries.findByTitle(e.title), e.title)) continue
    done.push(await api.links.renameReferences(e.title, to, e.id))
  }
  return done
}
async function linkedIds(plan: Plan): Promise<Set<string>> {
  if (!plan.edits.some((x) => x.entry.title.trim() && x.changes.some((y) => y.patch?.title))) return new Set()
  if (((await api.settings.all())['v5_update_links_on_rename'] ?? 'true') !== 'true') return new Set()
  return new Set(await api.links.targets())
}

/** items[row]의 fields[col] 칸부터 오른쪽 아래로 채운다 */
export async function pasteCells(c: Coll, grid: readonly (readonly string[])[], items: readonly TableItem[], row: number, fields: readonly Field[], col: number): Promise<void> {
  if (isHeld()) return
  if (grid.reduce((n, r) => n + r.length, 0) > MAX_CELLS) return toastError(new Error(tr('한 번에 {MAX_CELLS}칸까지 붙여넣을 수 있습니다. 나누어 붙여넣으세요.', { MAX_CELLS: count(MAX_CELLS) })))
  const below = items.slice(row).flatMap((x) => (x.kind === 'entry' ? [x] : []))
  const plan = planPaste(grid, below.map((x) => x.entry), fields.slice(col), c.values)
  const skipped = plan.skipped ? tr(' 읽기 전용이거나 값이 맞지 않는 {skipped}칸은 건너뛰었습니다.', { skipped: count(plan.skipped) }) : ''
  if (!plan.cells) return toast(tr('붙여넣을 수 있는 값이 없습니다.{skipped}', { skipped }))
  const n = plan.creates.length
  if (n && !(await confirm({ title: tr('새 기록 {n}개를 만들까요?', { n: count(n) }), message: tr('붙여넣을 내용이 표의 마지막 줄보다 깁니다. 취소하면 아무것도 바꾸지 않습니다.'), confirmLabel: tr('만들고 붙여넣기') }))) return
  if (!n && !plan.edits.length) return toast(tr('이미 같은 값입니다.{skipped}', { skipped }))

  const { next, back } = writesOf(plan, c)
  const made: string[] = []
  let links: RenamedLinks[] = []
  const revert = (): Promise<void> => hold(async () => {
    await write(back)
    if (made.length) {
      await api.entries.remove(made)
      useUi.getState().dropEntries(made)
    }
    for (const x of [...links].reverse()) if (x.changed) await api.links.undoRename(x.undo)
    for (const { def, added } of plan.options) {
      const now = (await api.properties.defs(c.projectId)).find((d) => d.id === def.id)
      const gone = new Set(added.map((o) => o.id))
      if (now) await api.properties.saveDef({ ...now, options: now.options.filter((o) => !gone.has(o.id)) })
    }
  })
  // 묶은 표에서는 마지막 줄과 같은 묶음에 들어가게 한다
  const last = below.at(-1)?.group
  const same = c.groupField && last !== undefined ? groupValue(c.groupField, last) : undefined
  const base: (Change | null)[] = c.groupField && same !== undefined ? [changeFor(c.groupField, same)] : []
  try {
    await hold(async () => {
      for (const { def, added } of plan.options)
        await api.properties.saveDef({ ...def, options: [...def.options, ...added.map((o, i) => ({ ...o, color: OPTION_COLORS[(def.options.length + i + 1) % OPTION_COLORS.length]! }))] })
      const linked = await linkedIds(plan)
      await write(next)
      links = await renameLinks(plan, linked)
      // 정렬 기준이 같으면 나중에 만든 기록이 위에 온다. 아래 줄부터 만들어 붙인 순서를 지킨다
      for (const changes of [...plan.creates].reverse()) {
        const id = await c.create([...base, ...changes], '', false)
        if (!id) throw new Error(tr('새 기록을 만들지 못했습니다.'))
        made.push(id)
      }
    })
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e)
    return revert().then(() => toastError(new Error(tr('붙여넣지 못해 원래대로 되돌렸습니다. {why}', { why }))), toastError)
  }
  const unlinked = links.find((x) => x.kept)
  const said = sentences(tr('{n}칸을 붙여넣었습니다.', { n: count(plan.cells) }), n && tr('새 기록 {n}개를 만들었습니다.', { n: count(n) }))
  toast(sentences(`${said}${skipped}`, unlinked?.why, unlinked && tr('그 기록을 가리키던 링크는 옛 제목으로 남아 이어지지 않습니다.')), { label: tr('실행 취소'), run: () => void revert().catch(toastError) })
}
