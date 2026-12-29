/** 자막과 제목의 모양을 읽고 고치는 계산. 모두에게 한 번에 적용하는 것이 기본이고, 하나만 다르게 둘 수 있다 */
import { type Caption, type CaptionStyle, type Clip, type Face, type Project, type Title, type TitleStyle, type WordStyle } from './model'

export type Written = Caption | Title
export type Kind = 'caption' | 'title'
export type StyleOf<K extends Kind> = K extends 'caption' ? CaptionStyle : TitleStyle
export const isWritten = (c: Clip): c is Written => c.kind === 'caption' || c.kind === 'title' || c.kind === 'end'
export const kindOfWords = (c: Written): Kind => (c.kind === 'caption' ? 'caption' : 'title')
const PLAIN = Object.freeze({})
export const sharedStyle = <K extends Kind>(p: Pick<Project, 'styles'>, kind: K): StyleOf<K> => (p.styles?.[kind] ?? PLAIN) as StyleOf<K>
export const styleOf = (p: Pick<Project, 'styles'>, c: Caption): CaptionStyle => c.style ?? sharedStyle(p, 'caption')
export const titleStyleOf = (p: Pick<Project, 'styles'>, c: Title): TitleStyle => c.style ?? sharedStyle(p, 'title')

/** 정하지 않은 칸은 남기지 않는다. 꾸미지 않은 프로젝트가 1판으로 남는다 */
function trimmed<S extends object>(style: S): S | undefined {
  const all = Object.entries(style).filter(([, v]) => v !== undefined)
  return all.length ? (Object.fromEntries(all) as S) : undefined
}
export const sameStyle = (a: CaptionStyle | TitleStyle, b: CaptionStyle | TitleStyle): boolean => {
  const [x, y] = [trimmed(a) ?? {}, trimmed(b) ?? {}] as Record<string, unknown>[]
  const keys = Object.keys(x!)
  return keys.length === Object.keys(y!).length && keys.every((k) => x![k] === y![k])
}
/** 모두의 모양을 바꾼다. 따로 정한 것은 그대로 둔다 */
export function setShared<K extends Kind>(p: Project, kind: K, style: StyleOf<K>): Project {
  if (sameStyle(sharedStyle(p, kind), style)) return p
  const { styles, ...rest } = p
  const next = trimmed({ ...styles, [kind]: trimmed(style) })
  return next ? { ...rest, styles: next } : rest
}
const each = (p: Project, f: (c: Written) => Written): Project => {
  let any = false
  const tracks = p.tracks.map((t) => {
    const clips = t.clips.map((c) => (isWritten(c) ? f(c) : c))
    if (clips.every((c, i) => c === t.clips[i])) return t
    any = true
    return { ...t, clips }
  })
  return any ? { ...p, tracks } : p
}
const bare = <C extends Written>({ style: _, ...c }: C): C => c as C
/** 이것만 다르게 두거나(style), 도로 모두를 따르게 한다(null) */
export const setOwn = (p: Project, id: string, style: CaptionStyle | TitleStyle | null): Project =>
  each(p, (c) => (c.id !== id || (!style && !c.style) ? c : style ? ({ ...c, style: trimmed(style) ?? {} } as Written) : bare(c)))
/** 고른 것이 따로 정한 모양이면 그것만, 아니면 모두의 모양을 고친다 */
export function restyle(p: Project, c: Written | undefined, kind: Kind, patch: CaptionStyle): Project {
  const next = { ...(c?.style ?? sharedStyle(p, kind)), ...patch }
  return c?.style ? setOwn(p, c.id, next) : setShared(p, kind, next)
}
/** 이 모양을 모두에게 쓴다. 따로 정한 것도 지운다 */
export const setAll = (p: Project, kind: Kind, style: CaptionStyle | TitleStyle): Project =>
  setShared(each(p, (c) => (kindOfWords(c) === kind && c.style ? bare(c) : c)), kind, style)

/** 말하는 낱말의 모양은 모든 자막에 하나다. null이면 강조하지 않는다 */
export function setWord(p: Project, word: WordStyle | null): Project {
  const now = p.styles?.word
  if (now?.how === word?.how && now?.color === word?.color) return p
  const { styles, ...rest } = p
  const next = trimmed({ ...styles, word: word ? (trimmed(word) as WordStyle) : undefined })
  return next ? { ...rest, styles: next } : rest
}

const stylesIn = (p: Project): (CaptionStyle | TitleStyle)[] =>
  [p.styles?.caption, p.styles?.title, ...p.tracks.flatMap((t) => t.clips.flatMap((c) => (isWritten(c) ? [c.style] : [])))].filter((x) => x !== undefined)
/** 그리려면 읽어야 할 앱의 글씨체. thin은 고딕의 가는 굵기다 */
export function facesIn(p: Project): (Face | 'thin')[] {
  const out = new Set<Face | 'thin'>()
  for (const s of stylesIn(p)) {
    if (s.face && !s.local) out.add(s.face)
    // 글꼴에 없는 글자는 고딕으로 이어지므로 가는 굵기는 어느 글씨체에서나 읽어 둔다
    if (s.weight === 'light') out.add('thin')
  }
  return [...out]
}
/** 쓰는 이 PC의 글꼴 */
export const localsIn = (p: Project): string[] => [...new Set(stylesIn(p).flatMap((s) => s.local ?? []))]
export const isStyled = (p: Project, kind: Kind): boolean =>
  !!p.styles?.[kind] || (kind === 'caption' && !!p.styles?.word) || p.tracks.some((t) => t.clips.some((c) => isWritten(c) && kindOfWords(c) === kind && !!c.style))
