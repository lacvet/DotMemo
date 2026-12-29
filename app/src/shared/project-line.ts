/**
 * 본문 한 줄에 적은 프로젝트: `- [ ] 업체 전화 #프레스_교체 @정서연 >2026-12-28`
 * 아는 프로젝트의 이름과 같을 때만 프로젝트다. 그 밖의 `#…`은 지금처럼 글자나 태그다.
 * 이름이 같은 것이 둘이면 `#상위/이름`으로 적어야 하고, 그 가운데 최상위가 하나뿐이면 맨이름은 최상위다. 그래도 가를 수 없으면 프로젝트로 보지 않는다.
 */
import { readParts } from './task-read'
import { plainInline } from './text'

export interface ProjectName {
  id: string
  name: string
  parentId: string | null
}
export interface ProjectMarks {
  /** 프로젝트가 하나도 없어 어느 줄도 볼 것이 없다 */
  readonly empty: boolean
  /** `#`을 뺀 글이 가리키는 프로젝트 */
  resolve(token: string): string | null
  /** 그 글에 맞는 프로젝트. 둘 이상이면 가를 수 없다 */
  candidates(token: string): readonly string[]
  /** 앱이 본문에 적을 표시(`#`까지). 다시 읽어 그 프로젝트가 되는 모양이 없으면 null */
  markFor(id: string): string | null
}
export interface Mark {
  /** `#`의 자리 */
  from: number
  to: number
  id: string
}

/** 띄어쓰기, `_`, 대소문자만 다른 이름은 같다(`@김_대리`와 같은 방식) */
export const nameKey = (name: string): string => name.normalize('NFC').toLowerCase().replace(/[\s_]+/g, '')
/** 태그처럼 글자나 `_`가 하나는 있어야 한다. `#1234`는 번호로 쓴다 */
const WORD = /[\p{L}_]/u
/** 이름으로 이어지는 글자. 이 밖의 자리에서만 이름이 끝날 수 있다(`#프레스_교체는`은 그 프로젝트가 아니다) */
const NAMED = /[\p{L}\p{N}_/-]/u

export const NO_MARKS: ProjectMarks = { empty: true, resolve: () => null, candidates: () => [], markFor: () => null }

/** 편집기가 저장하며 글자 앞에 붙이는 `\`. 이름을 견줄 때는 뗀다 */
const ESCAPE = /\\(?=[!-/:-@[-`{-~])/g

export function projectMarks(list: readonly ProjectName[]): ProjectMarks {
  if (!list.length) return NO_MARKS
  const byId = new Map(list.map((p) => [p.id, p]))
  const byName = new Map<string, ProjectName[]>()
  for (const p of list) {
    const key = nameKey(p.name)
    if (!key) continue
    const same = byName.get(key)
    if (same) same.push(p)
    else byName.set(key, [p])
  }
  /** 뒤에서부터 상위 이름이 차례로 맞는지 본다 */
  const under = (p: ProjectName, parents: readonly string[]): boolean => {
    let at: ProjectName | undefined = p
    for (let i = parents.length - 1; i >= 0; i--) {
      at = at.parentId ? byId.get(at.parentId) : undefined
      if (!at || nameKey(at.name) !== parents[i]) return false
    }
    return true
  }
  /** 최상위부터 적은 이름. `공장/3라인/점검` */
  const full = (id: string): string => {
    const path: string[] = []
    const seen = new Set<string>()
    for (let p = byId.get(id); p && !seen.has(p.id); p = p.parentId ? byId.get(p.parentId) : undefined) {
      seen.add(p.id)
      path.unshift(nameKey(p.name))
    }
    return path.join('/')
  }
  /** 같은 표시는 여러 줄에 거듭 나온다 */
  const answers = new Map<string, readonly string[]>()
  /** 글에 맞는 프로젝트. 여럿이어도 최상위부터 적은 것과 같은 것이 하나뿐이면 그것 하나다 */
  const hits = (token: string): readonly string[] => {
    let out = answers.get(token)
    if (!out) answers.set(token, (out = find(token.includes('\\') ? token.replace(ESCAPE, '') : token)))
    return out
  }
  const find = (token: string): readonly string[] => {
    if (!WORD.test(token)) return []
    const found = new Set((byName.get(nameKey(token)) ?? []).map((p) => p.id))
    const path = token.split('/').map(nameKey)
    if (path.length > 1) {
      const parents = path.slice(0, -1)
      for (const p of byName.get(path.at(-1)!) ?? []) if (under(p, parents)) found.add(p.id)
    }
    if (found.size < 2) return [...found]
    const whole = path.join('/')
    const roots = [...found].filter((id) => full(id) === whole)
    return roots.length === 1 ? roots : [...found]
  }
  const resolve = (token: string): string | null => {
    const found = hits(token)
    return found.length === 1 ? found[0]! : null
  }
  const written = new Map<string, string | null>()
  const spell = (id: string): string | null => {
    let path = ''
    const seen = new Set<string>()
    for (let p = byId.get(id); p && !seen.has(p.id); p = p.parentId ? byId.get(p.parentId) : undefined) {
      seen.add(p.id)
      const own = p.name.normalize('NFC').trim().replace(/\s+/g, '_')
      // 끝의 '\'는 줄바꿈 표시이고 '#'은 다른 표시의 시작이다
      if (!own || own.includes('#') || own.endsWith('\\')) return null
      path = path ? `${own}/${path}` : own
      if (resolve(path) === id && reads(`#${path}`, id, self)) return `#${path}`
    }
    return null
  }
  const markFor = (id: string): string | null => {
    let m = written.get(id)
    if (m === undefined) written.set(id, (m = spell(id)))
    return m
  }
  const self: ProjectMarks = { empty: false, resolve, candidates: hits, markFor }
  return self
}

/** 적어도 되는지 볼 때 표시 뒤에 붙여 보는 글. 앱이 뒤에 적는 것과, 이름의 글자와 짝이 되어 가릴 수 있는 것 */
const AFTER = ['', ' @김 14:00-15:00 (매주 금)', ' >2026-12-28', ' `코드` [보기](a.md) <br> ](b.md)']
/**
 * 적은 표시를 줄에서 다시 읽어 그 자리 그 프로젝트가 나오고, 5.28.0이 사람, 시간, 반복, 쉬는 날을 그대로 읽는가.
 * 목록과 미리 보기가 꾸밈 글자를 떼는 이름도 적지 않는다
 */
function reads(mark: string, id: string, marks: ProjectMarks): boolean {
  const head = `업체 ${mark}`
  const found = AFTER.every((tail) => {
    const got = findMarks(`- [ ] ${head}${tail}`, marks)
    return got.length === 1 && got[0]!.id === id && got[0]!.from === 9 && got[0]!.to === 9 + mark.length
  })
  // `&amp;` 같은 문자 참조와 `*기울임*`은 편집기가 다른 글자로 읽는다
  if (!found || plainInline(mark) !== mark || /\*[^*]+\*|&(?:#[xX]?[0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);/.test(mark)) return false
  const bare = readParts(head)
  if (bare.head !== head || bare.person !== null || bare.start !== null || bare.rule !== null) return false
  const full = readParts(`${head} (쉬는 날 빼고) @김 14:00-15:00 (매주 금)`)
  return full.head === `${head} (쉬는 날 빼고)` && full.person === '김' && full.start === 840 && full.end === 900 && full.rule === '매주 금' && full.shift === 'skip'
}

/** 목록마다 이름별로 센 수. 할 일이 많은 화면은 줄마다 물으므로 목록이 바뀔 때만 다시 센다 */
const counted = new WeakMap<readonly ProjectName[], Map<string, number>>()
function countNames(list: readonly ProjectName[]): Map<string, number> {
  let of = counted.get(list)
  if (!of) {
    of = new Map()
    for (const p of list) {
      const key = nameKey(p.name)
      of.set(key, (of.get(key) ?? 0) + 1)
    }
    counted.set(list, of)
  }
  return of
}
/** 이름이 같은 프로젝트가 있으면 붙여 말할 상위 이름. 없으면 null. 목록은 고치지 않고 새로 만들어 준다 */
export function upName(p: ProjectName, list: readonly ProjectName[]): string | null {
  if (!p.parentId) return null
  const same = countNames(list).get(nameKey(p.name)) ?? 0
  // 하나뿐이면 저 자신이거나, 목록에 없는 프로젝트와 이름이 같은 다른 것이다
  if (!same || (same === 1 && list.some((x) => x.id === p.id))) return null
  return list.find((x) => x.id === p.parentId)?.name ?? null
}
/** 화면에 보일 이름. 같은 이름이 있으면 `4라인 / 점검` */
export function projectLabel(p: ProjectName, list: readonly ProjectName[]): string {
  const up = upName(p, list)
  return up === null ? p.name : `${up} / ${p.name}`
}

/**
 * 지금의 프로젝트를 나눠 주는 곳. 줄을 읽는 곳이 많아, 화면의 언어(shared/i18n)처럼 한곳에 두고 함께 본다.
 * 주 프로세스는 저장소가, 화면은 프로젝트 목록을 읽은 곳이 정한다. 돌려받은 함수는 그만 나눠 줄 때 부른다
 */
let shared: () => ProjectMarks = () => NO_MARKS
export function shareMarks(get: () => ProjectMarks): () => void {
  shared = get
  return () => { if (shared === get) shared = () => NO_MARKS }
}
export const knownMarks = (): ProjectMarks => shared()

/** 읽지 않는 곳: 인라인 코드, 위키 링크, 마크다운 링크와 그림, 주석과 태그, 주소 */
const HIDDEN = new RegExp([
  /(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/, /!?\[\[[^\]\n]*\]\]/, /!?\[(?:[^[\]]|\[[^\]]*\])*\](?:\((?:[^()\n]|\([^()\n]*\))*\)|\[[^\]\n]*\])/,
  /<!--[\s\S]*?-->/, /<\/?[a-zA-Z][^<>\n]*>/, /\b(?:[a-zA-Z][a-zA-Z0-9+.-]*:\/\/|www\.)\S+/
].map((r) => r.source).join('|'), 'g')
const TOKEN = /(?<=^|[\s(])#([^\s#]+)/g
/** 가릴 것이 있을 수 있는 글. 대부분의 줄에는 없어 그때는 가리는 일을 건너뛴다 */
const MAY_HIDE = /[`[<]|:\/\/|www\./

/** 아는 이름과 맞는 `#…`의 자리와 후보. 가를 수 없는 것도 담는다. 적힌 차례다 */
export function scanMarks(line: string, marks: ProjectMarks = knownMarks()): { from: number; to: number; ids: readonly string[] }[] {
  if (marks.empty || !line.includes('#')) return []
  // 자리를 지키며 가린다. 빈칸이 아니어야 가린 글 바로 뒤의 #이 표시가 되지 않는다
  const seen = MAY_HIDE.test(line) ? line.replace(HIDDEN, (x) => '\uFFFC'.repeat(x.length)) : line
  const out: { from: number; to: number; ids: readonly string[] }[] = []
  for (const m of seen.matchAll(TOKEN)) {
    const token = m[1]!
    // 긴 것부터 본다. `#V5.2_개발.`은 마침표를 떼면 맞고, `#A사_납품(2차)`는 괄호까지가 이름이다
    for (let end = token.length; end > 0; end--) {
      if (end < token.length && NAMED.test(token[end]!)) continue
      const ids = marks.candidates(token.slice(0, end))
      if (!ids.length) continue
      out.push({ from: m.index, to: m.index + 1 + end, ids })
      break
    }
  }
  return out
}
/** 한 줄(또는 할 일의 글)에 적힌 프로젝트 표시. 적힌 차례다 */
export const findMarks = (line: string, marks: ProjectMarks = knownMarks()): Mark[] =>
  scanMarks(line, marks).flatMap((m) => (m.ids.length === 1 ? [{ from: m.from, to: m.to, id: m.ids[0]! }] : []))

/** 표시를 뗀 글. 앞의 빈칸을 함께 떼고, 맨 앞의 표시는 뒤의 빈칸을 뗀다. 화면에 보일 이름이다 */
export function stripMarks(text: string, marks: ProjectMarks = knownMarks(), found = findMarks(text, marks)): string {
  let out = text
  for (const m of [...found].reverse()) {
    const before = out.slice(0, m.from).trimEnd()
    const after = out.slice(m.to)
    out = before ? before + after : after.trimStart()
  }
  return out
}
