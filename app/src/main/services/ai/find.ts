/** 물음에 맞는 기록을 앱의 찾기로 고르고, 맞는 낱말의 언저리만 뽑는다. 따로 색인을 만들지 않는다 */
import { type AiPart, type AiPicked, skipsTag } from '../../../shared/ai'
import type { Core } from '../../core'
import { split, tokens } from './prompts'

const MOST_NOTES = 8
/** 찾기 연산자로 읽히지 않게 한다 */
const plain = (w: string): string => w.replace(/["':#\-*()]/g, ' ').replace(/\s+/g, ' ').trim()

export function excerpts(core: Core, question: string, words: readonly string[], skip: readonly string[], room: number): AiPicked {
  const own = question.split(/\s+/).map(plain).filter((w) => w.length > 1)
  // 모델이 뽑은 낱말을 앞에 두고, 하나도 맞지 않으면 물음의 낱말로 찾는다
  const lists = [words.map(plain).filter((w) => w.length > 0).slice(0, 8), own.slice(0, 10)]
  const score = new Map<string, { n: number; words: Set<string> }>()
  for (const list of lists) {
    if (score.size) break
    list.forEach((w, i) => {
      core.search.query({ text: w, limit: 30, archiveMode: 'all' }).forEach((h, at) => {
        const s = score.get(h.entryId) ?? { n: 0, words: new Set<string>() }
        // 앞의 낱말일수록 중요하다. 여러 낱말이 함께 있는 기록이 하나만 있는 기록보다 앞선다
        s.n += (1 / (i + 1)) * (1 + 1 / (at + 1)) * (h.titleTerms.some((t) => h.title.toLowerCase().includes(t.toLowerCase())) ? 1.5 : 1) + 1
        for (const t of h.terms) s.words.add(t.toLowerCase())
        score.set(h.entryId, s)
      })
    })
  }
  const parts: AiPart[] = []
  let skipped = 0
  let left = room
  for (const [id, s] of [...score].sort((a, b) => b[1].n - a[1].n)) {
    if (parts.length === MOST_NOTES || left < 100) break
    const e = core.entries.get(id)
    if (!e) continue
    if (skipsTag(e.tags.map((t) => t.name), skip)) { skipped++; continue }
    const text = around(e.content, [...s.words], Math.min(left, Math.max(300, Math.floor(room / 4))))
    parts.push({ entryId: id, title: e.title, date: e.entryDate, text })
    left -= tokens(text) + 40
  }
  return { parts, skipped }
}
/** 낱말이 있는 문단과 그 앞뒤를 자리가 허락하는 만큼 모은다. 뺀 곳은 …로 적는다 */
export function around(content: string, words: readonly string[], most: number): string {
  if (tokens(content) <= most) return content
  const blocks = split(content, Math.max(60, Math.floor(most / 5))).map((b) => b.text)
  const hits = blocks.map((b, i) => ({ i, n: words.reduce((n, w) => n + (b.toLowerCase().includes(w) ? 1 : 0), 0) }))
  const order = [...hits.filter((h) => h.n).sort((a, b) => b.n - a.n || a.i - b.i).flatMap(({ i }) => [i, i + 1, i - 1]), 0]
  const keep = new Set<number>()
  let size = 0
  for (const i of order) {
    if (!blocks[i] || keep.has(i)) continue
    const n = tokens(blocks[i])
    if (size + n > most) continue
    keep.add(i)
    size += n
  }
  let last = -1
  return [...keep].sort((a, b) => a - b).map((i) => { const gap = i > last + 1 ? '…\n' : ''; last = i; return gap + blocks[i]!.trim() }).join('\n\n')
}
