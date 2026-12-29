/** 읽은 표의 앞 20줄. 열마다 넣을 곳을 고르고, 줄 번호를 누르면 그 줄이 열 이름이 된다 */
import {
  AlignLeft, Calendar, ChevronDown, CircleChevronDown, CircleDot, Flag, Hash, Link, Minus, Pilcrow, SquareCheck, Tags, type LucideIcon
} from 'lucide-react'
import { type ReactElement, useMemo } from 'react'
import { type Msg, tr, trLater } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import { HEAD_ROWS, type TableFile } from '../../../../shared/tables'
import type { PropertyDef, PropertyType } from '../../../../shared/types'
import { Menu, type MenuItem } from '../../ui'
import { PROP_TYPES } from '../views/model/fields'
import { BASE_KEYS, type BaseKey, NEW_TYPES, type Target } from './guess'
import { columnLetter, columnName, dataRows } from './plan'
import s from './table-import.module.css'

const BASE: Record<BaseKey, { label: Msg; icon: LucideIcon }> = {
  title: { label: trLater('제목'), icon: Pilcrow }, entryDate: { label: trLater('날짜'), icon: Calendar },
  status: { label: trLater('상태'), icon: CircleDot }, priority: { label: trLater('우선순위'), icon: Flag },
  tags: { label: trLater('태그'), icon: Tags }, content: { label: trLater('본문'), icon: AlignLeft }
}
const TYPE_ICON: Record<PropertyType, LucideIcon> = {
  text: AlignLeft, number: Hash, select: CircleChevronDown, multiSelect: CircleChevronDown, date: Calendar, checkbox: SquareCheck, url: Link
}
const typeName = (type: PropertyType): string => tr(PROP_TYPES.find((t) => t.value === type)!.label)

export interface Columns {
  targets: readonly Target[]
  props: readonly PropertyDef[]
  /** 새 속성을 만들 수 있는지 */
  makeNew: boolean
  /** 있는 프로젝트를 골랐는지 */
  inProject: boolean
  onTarget(column: number, to: Target): void
}

function describe(t: Target, props: readonly PropertyDef[]): { label: string; icon: LucideIcon } {
  if (t === 'skip') return { label: tr('넣지 않음'), icon: Minus }
  if (t.startsWith('new:')) {
    const type = t.slice(4) as PropertyType
    return { label: tr('새 속성: {type}', { type: typeName(type) }), icon: TYPE_ICON[type] }
  }
  if (t.startsWith('prop:')) {
    const p = props.find((x) => `prop:${x.id}` === t)
    return { label: p?.name ?? '', icon: TYPE_ICON[p?.type ?? 'text'] }
  }
  const b = BASE[t as BaseKey]
  return { label: tr(b.label), icon: b.icon }
}

function choices(c: Columns, column: number): MenuItem[] {
  const item = (to: Target): MenuItem => ({ ...describe(to, c.props), checked: c.targets[column] === to, onSelect: () => c.onTarget(column, to) })
  // 기본 항목에는 그림을 두지 않는다. 같은 이름의 속성 종류(날짜)와 헷갈리지 않게 한다
  const base = (to: BaseKey): MenuItem => ({ ...item(to), icon: undefined })
  const fresh = NEW_TYPES.map((type): MenuItem => {
    const to: Target = `new:${type}`
    return { label: typeName(type), icon: TYPE_ICON[type], checked: c.targets[column] === to, onSelect: () => c.onTarget(column, to) }
  })
  // 가장 자주 고르는 '넣지 않음'은 스크롤 없이 보이게 맨 위에 둔다
  return [
    item('skip'), { separator: true },
    { heading: tr('기본 항목') }, ...BASE_KEYS.map(base),
    ...(c.props.length
      ? [{ separator: true } as const, { heading: c.inProject ? tr('이 프로젝트의 속성') : tr('속성') }, ...c.props.map((p) => item(`prop:${p.id}`))]
      : []),
    ...(c.makeNew ? [{ separator: true } as const, { heading: tr('새 속성 만들기') }, ...fresh] : [])
  ]
}

export function Preview({ file, head, columns, bad, onHead }: {
  file: TableFile
  head: number | null
  /** 없으면 '표 하나로'라서 열마다 고르지 않는다 */
  columns?: Columns
  /** 맞지 않는 칸 'r:i' */
  bad?: ReadonlySet<string>
  onHead(row: number): void
}): ReactElement {
  const rows = useMemo(() => file.rows.slice(0, HEAD_ROWS), [file])
  // 세로로 합친 칸은 기록을 만들 때 아래 줄에도 채운다. 채울 값을 흐리게 보인다
  const byRow = !!columns
  const filled = useMemo(() => new Map(byRow ? dataRows(file, head, true).slice(0, HEAD_ROWS).map((r) => [r.r, r.cells]) : []), [file, head, byRow])
  const right = (i: number): boolean => {
    const t = columns?.targets[i]
    return t === 'new:number' || !!columns?.props.some((p) => p.type === 'number' && t === `prop:${p.id}`)
  }
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: 화살표로 표를 밀어 본다
    <section className={s.sheet} tabIndex={0} aria-label={file.name}>
      <table>
        {columns && (
          <thead>
            <tr>
              <td />
              {file.cols.map((c, i) => {
                const { label, icon: Icon } = describe(columns.targets[i]!, columns.props)
                return (
                  <th key={c} scope="col">
                    <Menu
                      items={() => choices(columns, i)}
                      trigger={
                        <button type="button" className={s.pick} data-skip={columns.targets[i] === 'skip'}
                          aria-label={tr('이 열을 넣을 곳: {name}', { name: columnName(file, head, i) })}
                          onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })}>
                          <Icon size={14} /><span>{label}</span><ChevronDown size={14} />
                        </button>
                      }
                    />
                  </th>
                )
              })}
            </tr>
          </thead>
        )}
        <tbody>
          {rows.map((row) => (
            <tr key={row.r} data-head={row.r === head} data-above={head !== null && row.r < head} data-hidden={row.hidden}>
              <th scope="row">
                <button type="button" tabIndex={-1} onClick={() => onHead(row.r)}
                  title={tr('{n}행을 열 이름으로', { n: num(row.r) })} aria-label={tr('{n}행을 열 이름으로', { n: num(row.r) })}>{row.r}</button>
              </th>
              {row.cells.map((own, i) => {
                const fill = own ? '' : (filled.get(row.r)?.[i] ?? '')
                const text = own || fill
                return (
                  <td key={columnLetter(file.cols[i]!)} title={fill ? tr('합친 칸의 값을 채웁니다') : text.length > 30 ? text : undefined} data-skip={columns?.targets[i] === 'skip'}
                    data-filled={!!fill || undefined} data-bad={bad?.has(`${row.r}:${i}`)} data-right={(head === null || row.r >= head) && right(i)}>{text}</td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
