/** 굵은 글씨나 단추가 섞인 글. `trRich('막은 연결 <b>{n}건</b>', { n, b: (x) => <strong>{x}</strong> })` */
import { Fragment, type ReactNode } from 'react'
import { type Args, raw, type TextKey } from '../../../shared/i18n'
import { fill, parse, type Value } from '../../../shared/i18n/message'
import { locale } from '../../../shared/i18n'

type Tags<K extends string> = K extends `${string}<${infer T}>${infer Rest}` ? (T extends `/${string}` ? never : T extends `${infer N}/` ? N : T) | Tags<Rest> : never
type Draw = (inside: ReactNode) => ReactNode
type RichArgs<K extends string> = (Args<K> extends [infer V] ? V : unknown) & { readonly [T in Tags<K>]: Draw }

const TAG = /<(\w+)\/>|<(\w+)>|<\/(\w+)>/g

export function trRich<K extends TextKey>(key: K, values: RichArgs<K>): ReactNode {
  const all = values as Readonly<Record<string, Value | Draw>>
  // 값에 든 <…>를 꾸밈으로 읽지 않도록 꾸밈을 먼저 나누고, 그 사이의 글에만 값을 끼운다
  const text = raw(key)
  const rules = new Intl.PluralRules(locale())
  const plain = (from: number, to: number): string => fill(parse(text.slice(from, to)), all as Readonly<Record<string, Value>>, rules)
  const stack: { tag: string; out: ReactNode[] }[] = [{ tag: '', out: [] }]
  let at = 0
  const push = (x: ReactNode): void => { const { out } = stack.at(-1)!; out.push(<Fragment key={out.length}>{x}</Fragment>) }
  for (const m of text.matchAll(TAG)) {
    if (m.index > at) push(plain(at, m.index))
    at = m.index + m[0].length
    if (m[1]) push((all[m[1]] as Draw)(null))
    else if (m[2]) stack.push({ tag: m[2], out: [] })
    else if (stack.length > 1) { const { tag, out } = stack.pop()!; push((all[tag] as Draw)(out)) }
  }
  if (at < text.length) push(plain(at, text.length))
  return stack[0]!.out
}
