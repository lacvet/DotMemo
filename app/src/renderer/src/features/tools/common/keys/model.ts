/** 도구의 '하는 일의 표'에서 단축키 표를 만든다. 이름, 묶음, 글쇠만 읽으므로 하는 일(run)이 함께 든 표도 그대로 받는다 */
import { lang, type Msg, original, tr } from '../../../../../../shared/i18n'
import { formatShortcut } from '../../../../lib/shortcuts'

export interface Keyed {
  label: Msg
  /** 묶음의 id */
  group?: string
  /** 'Ctrl+Shift+KeyN'처럼 자판의 자리로 적은 것 */
  keys?: readonly string[]
  /** 전문가 모드에서만 듣는다 */
  expert?: true
}
export interface KeyRow {
  label: string
  /** 'Ctrl+Shift+N'처럼 보일 것 */
  keys: readonly string[]
  /** 이름이 표에 다 보이지 않는 것도 찾게 한다 */
  words?: string
  expert?: true
}
export interface KeyGroup { id: string; title: string; rows: readonly KeyRow[] }

const PLAIN: Record<string, string> = {
  Equal: '=', Minus: '-', BracketLeft: '[', BracketRight: ']', Slash: '/', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Escape: 'Esc'
}
/** 'Ctrl+Shift+KeyN'을 화면에 보일 'Ctrl+Shift+N'으로 */
export const plainKey = (key: string): string =>
  (key === 'Shift+Slash' ? '?' : key.split('+').map((k) => PLAIN[k] ?? k.replace(/^(Key|Digit)/, '')).join('+'))
/** '='은 Shift를 눌러야 '+'가 되어 둘 다 듣는다. 표에는 하나만 적는다 */
const twin = (key: string, all: readonly string[]): boolean => key.includes('Shift+Equal') && all.includes(key.replace('Shift+', ''))

/** groups: 묶음의 id와 이름. 적힌 차례대로 나온다. more: 표에 없는 줄(누르고 있는 키, 도구의 글쇠) */
export function keyGroups(
  groups: Readonly<Record<string, Msg>>, commands: Readonly<Record<string, Keyed>>, more: Readonly<Record<string, readonly KeyRow[]>> = {}
): KeyGroup[] {
  const rows = Object.values(commands).filter((c) => c.keys?.length)
  return Object.entries(groups).map(([id, title]) => ({
    id, title: tr(title),
    rows: [
      ...rows.filter((c) => c.group === id).map((c): KeyRow => ({
        label: tr(c.label).replace(/…$/, ''), keys: c.keys!.filter((k) => !twin(k, c.keys!)).map(plainKey), ...(lang() !== 'ko' && { words: original(c.label) }), ...(c.expert && { expert: true })
      })),
      ...(more[id] ?? [])
    ]
  })).filter((g) => g.rows.length)
}
/** 동작의 이름이나 키로 찾는다. 'ctrl s'처럼 띄어 써도 되고, 맥에서는 ⌘로 찾아도 된다 */
export function findKeys(groups: readonly KeyGroup[], q: string): KeyGroup[] {
  const words = q.toLowerCase().split(/[\s+]+/).filter(Boolean)
  if (!words.length) return [...groups]
  const text = (r: KeyRow): string => `${r.label} ${r.words ?? ''} ${r.keys.flatMap((k) => [k, formatShortcut(k)]).join(' ')}`.toLowerCase()
  return groups.map((g) => ({ ...g, rows: g.rows.filter((r) => { const t = text(r); return words.every((w) => t.includes(w)) }) })).filter((g) => g.rows.length)
}
