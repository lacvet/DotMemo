/** 단어 빈도. 형태소 분석기 없이, 조사와 '하다' 어미를 받침 규칙과 글 안의 쓰임으로 떼어 낸다. */
import { STOP_WIDE, wordsIn } from './words-wide'

const STOP = new Set([...STOP_WIDE, ...
  `그리고 그러나 하지만 그래서 그런데 또는 또한 및 등 등을 등의 이것 그것 저것 이런 그런 저런 이렇게 그렇게 여기 거기 저기 우리 저희 제가 내가 네가 당신 있다 있는 있음 있고 있습니다 없다 없는 없음 없이 없습니다
  한다 하다 하는 하고 하며 하여 해서 했다 합니다 했습니다 하기 하면 하지 해야 된다 되다 되는 되어 됩니다 되었다 됐다 이다 입니다 이며 이고 아니다 아닌 같다 같은 같이 위해 위한 위해서 대한 대해 대해서 통해 통한 따라 따른 관련 관한 경우 때문 때문에 정도 이상 이하 이후 이전 부터 까지
  모든 각각 다른 어떤 무엇 어디 언제 누가 매우 너무 조금 많이 많은 가장 다시 아직 이미 바로 모두 먼저 다음 지금 오늘 내일 어제 이번 지난 해당 기타 내용 부분 사항 관련된 가능 가능한 필요 필요한 필요함 예정 진행 완료 확인
  the and for with that this from are was were has have had not but you your can will would should all any its our their they them his her she him into out about than then there here when what which who how why does did been being also more most some such only just via per etc com www http https org`
    .split(/\s+/)
])

/** [조사, 앞 글자 조건(1: 받침 있음, 2: 받침 없음, 3: 받침 없거나 ㄹ, 0: 무관), 근거 없이 떼도 되는지] 긴 것부터 */
const JOSA: [string, 0 | 1 | 2 | 3, boolean][] = [
  ['으로부터', 1, true], ['에서부터', 0, true], ['이라고는', 1, true],
  ['으로는', 1, true], ['으로도', 1, true], ['에서는', 0, true], ['에서도', 0, true], ['에게서', 0, true], ['로부터', 3, true], ['이라는', 1, true], ['이라고', 1, true], ['까지는', 0, true], ['까지의', 0, true], ['에서의', 0, true], ['으로의', 1, true], ['입니다', 0, true], ['이었다', 1, true],
  ['에서', 0, true], ['에게', 0, true], ['으로', 1, true], ['까지', 0, true], ['부터', 0, true], ['처럼', 0, true], ['보다', 0, false], ['마다', 0, true], ['라는', 2, true], ['라고', 2, true], ['이나', 1, false], ['이며', 1, true], ['이고', 1, true], ['에는', 0, true], ['에도', 0, true], ['에만', 0, true], ['과의', 1, true], ['와의', 2, true], ['과는', 1, true], ['와는', 2, true], ['로는', 3, true], ['로도', 3, true], ['만을', 0, true], ['들이', 0, true], ['들은', 0, true], ['들을', 0, true], ['들의', 0, true], ['이다', 1, false], ['조차', 0, false], ['밖에', 0, false], ['하고', 0, true],
  ['을', 1, true], ['를', 2, true], ['은', 1, true], ['는', 2, true],
  ['의', 0, false], ['에', 0, false], ['이', 1, false], ['가', 2, false], ['과', 1, false], ['와', 2, false], ['로', 3, false], ['도', 0, false], ['만', 0, false], ['들', 0, false], ['나', 2, false], ['랑', 2, false]
]
/** [어미, 근거 없이 떼도 되는지] '정리하였습니다' → '정리' */
const VERB: [string, boolean][] = [
  ['하였습니다', true], ['되었습니다', true], ['했습니다', true], ['하겠습니다', true], ['됐습니다', true], ['합니다', true], ['됩니다', true], ['하였다', true], ['되었다', true], ['하도록', true], ['되도록', true], ['하려고', true], ['시키는', true], ['하면서', true], ['해야', true],
  ['한다', true], ['했다', true], ['된다', true], ['됐다', true], ['하는', true], ['되는', true], ['하여', true], ['해서', true], ['하며', true], ['하고', true], ['되고', true], ['되어', true], ['하면', true], ['되면', true], ['하기', true], ['하지', true], ['했던', true], ['해줘', true],
  ['한', false], ['할', false], ['함', false], ['된', false], ['될', false], ['됨', false], ['해', false]
]

const HANGUL = /^[가-힣]+$/
function finalOf(ch: string): number {
  return (ch.charCodeAt(0) - 0xac00) % 28
}
function fits(stem: string, cond: 0 | 1 | 2 | 3): boolean {
  if (!cond) return true
  const f = finalOf(stem.at(-1)!)
  // '서울로'처럼 ㄹ 받침 뒤에는 '로'가 온다
  return cond === 1 ? f > 0 : cond === 2 ? f === 0 : f === 0 || f === 8
}

/** 토큰을 (어간, 근거 없이 떼도 되는지)로 나눌 수 있는 모든 방법. 긴 어미부터 */
function splits(token: string): { stem: string; sure: boolean; end: string }[] {
  const out: { stem: string; sure: boolean; end: string }[] = []
  for (const [e, sure] of VERB) if (token.endsWith(e) && token.length - e.length >= 2) out.push({ stem: token.slice(0, -e.length), sure, end: e })
  for (const [e, cond, sure] of JOSA) {
    if (!token.endsWith(e) || token.length - e.length < 2) continue
    const stem = token.slice(0, -e.length)
    if (fits(stem, cond)) out.push({ stem, sure, end: e })
  }
  return out.sort((a, b) => b.end.length - a.end.length)
}

/** 본문에서 단어로 셀 글자만 남긴다 */
export function plainForWords(md: string): string {
  return md
    .replace(/^[ \t]*(```|~~~)[\s\S]*?(^[ \t]*\1|(?![\s\S]))/gm, ' ')
    .replace(/`[^`\n]*`/g, ' ')
    .replace(/<[^>\n]+>/g, ' ')
    .replace(/!\[[^\]]*\]\((?:[^()\n]|\([^()\n]*\))*\)/g, ' ')
    .replace(/\]\((?:[^()\n]|\([^()\n]*\))*\)/g, '] ')
    .replace(/\b(?:https?|file|mailto):\S+/gi, ' ')
    .replace(/\S+@\S+\.\S+/g, ' ')
    .replace(/\(\([0-9a-f]{6}\)\)/g, ' ')
}

export function wordFrequency(texts: Iterable<string>, limit = 50): { word: string; count: number }[] {
  const raw = new Map<string, number>()
  for (const t of texts)
    for (const w of wordsIn(plainForWords(t.normalize('NFC')))) if (w.length >= 2) raw.set(w, (raw.get(w) ?? 0) + 1)

  // 어간 후보마다 서로 다른 어미가 몇 가지 붙었는지 센다. 두 가지 이상이거나 단독으로 쓰였으면 실제 단어로 본다.
  const ends = new Map<string, Set<string>>()
  const cand = new Map<string, ReturnType<typeof splits>>()
  for (const w of raw.keys()) {
    if (!HANGUL.test(w)) continue
    const s = splits(w)
    if (!s.length) continue
    cand.set(w, s)
    for (const { stem, end } of s) {
      const set = ends.get(stem) ?? new Set<string>()
      ends.set(stem, set.add(end))
    }
  }
  const known = (stem: string): boolean => raw.has(stem) || (ends.get(stem)?.size ?? 0) >= 2
  const reduce = (w: string): string => {
    if (STOP.has(w)) return w
    const s = cand.get(w)
    if (!s) return w
    const hit = s.find((x) => known(x.stem)) ?? s.find((x) => x.sure)
    // '회의에서는' → '회의에서' → '회의'처럼 겹친 조사까지 뗀다
    return hit ? reduce(hit.stem) : w
  }
  const count = new Map<string, { n: number; forms: Map<string, number> }>()
  for (const [w, n] of raw) {
    const base = HANGUL.test(w) ? reduce(w) : w
    const k = base.toLowerCase()
    if (k.length < 2 || STOP.has(k) || STOP.has(w)) continue
    const c = count.get(k) ?? { n: 0, forms: new Map<string, number>() }
    c.n += n
    c.forms.set(base, (c.forms.get(base) ?? 0) + n)
    count.set(k, c)
  }
  return [...count.values()]
    .filter((c) => c.n >= 2)
    .map((c) => ({ word: [...c.forms].sort((a, b) => b[1] - a[1])[0]![0], count: c.n }))
    .sort((a, b) => b.count - a.count || (a.word < b.word ? -1 : 1))
    .slice(0, limit)
}

/** 제목의 단어마다 비교에 쓸 형태(원형과 조사를 뗀 후보)를 돌려준다. 한 글자와 불용어는 뺀다. */
export function titleForms(title: string): string[][] {
  return wordsIn(title)
    .map((w) => [w.toLowerCase(), ...(HANGUL.test(w) ? splits(w).map((s) => s.stem) : [])].filter((w) => w.length >= 2 && !STOP.has(w)))
    .filter((f) => f.length)
}
