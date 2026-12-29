/** AI 도구가 적은 프로젝트와 태그를 이미 있는 것에 맞추고, 연관된 기록을 찾아 잇는다. 모두 이 컴퓨터 안에서 셈한다 */
import { readSkipTags, skipsTag } from '../../shared/ai'
import { AI_TONE, offTone, readTone } from '../../shared/ai-tone'
import { titleDate } from '../../shared/day-title'
import { tr } from '../../shared/i18n'
import { flatName, matchName, matchTag } from '../../shared/match-name'
import type { Core } from '../core'
import { hiddenFromAi } from './ai/skip'
import { related } from './stats/related'

/** AI에게 이름을 알려 주는 것은 사용자가 ‘찾고 고치기’를 허락했을 때뿐이다 */
export interface Fit { tell: boolean }
const NAMES = 30

/**
 * 있는 프로젝트의 이름. 조금 다르게 적었으면 있는 것으로 바꾸고, 없으면 까닭과 고를 것을 알린다.
 * 말없이 새로 만들면 비슷한 프로젝트가 늘어난다. 프로젝트가 하나도 없거나 만들라고 적었을 때만 새로 만든다.
 */
export function fitProject(core: Core, name: string, fresh: boolean, { tell }: Fit): { name: string; note?: string } {
  const all = core.projects.list()
  const live = all.filter((p) => p.status !== 'archive')
  const exact = [...live, ...all].find((p) => p.name.trim().toLowerCase() === name.trim().toLowerCase())
  if (exact) return { name: exact.name }
  if (fresh || !live.length) return { name }
  const { hit, near } = matchName(name, live)
  if (hit) return { name: hit.name, note: tr('‘{from}’을(를) 있는 프로젝트 ‘{to}’(으)로 넣었습니다.', { from: name, to: hit.name }) }
  const rest = live.filter((p) => !near.includes(p))
  const names = [...near, ...rest].slice(0, NAMES).map((p) => p.name).join(', ')
  throw new Error([
    tr('‘{name}’ 프로젝트가 없습니다.', { name }),
    tell ? tr('있는 프로젝트: {names}.', { names }) : tr('project를 빼거나 사용자에게 이름을 물어보세요. ‘찾고 고치기’를 허락하면 있는 이름을 알려 줍니다.'),
    tr('정말 새로 만들려면 newproject: yes를 함께 적으세요.')
  ].join(' '))
}

const count = (text: string, name: string): number => {
  let n = 0
  for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + name.length)) {
    const [before, after] = [text[at - 1] ?? ' ', text[at + name.length] ?? ' ']
    // ‘재점검’의 ‘점검’은 세지 않는다. 뒤에는 조사가 올 수 있어 한글 태그는 앞만 본다
    if (!/[\p{L}\p{N}]/u.test(before) && !(/[a-z0-9]$/.test(name) && /[a-z0-9]/.test(after))) n++
  }
  return n
}
/** 이만큼이면 묻지 않고 붙인다. 화면의 추천은 SOME부터 보인다 */
export const SURE = 2
const SOME = 1
/** 이미 쓰는 태그 가운데 이 글에 맞는 것. 제목과 본문에 나온 말과, 비슷한 기록에 붙은 태그로 고른다 */
export function guessTags(core: Core, e: { id?: string; title: string; content: string; tags: readonly string[] }, from = SOME, most = 5): string[] {
  const has = new Set(e.tags.map((t) => t.toLowerCase()))
  const never = readSkipTags(core.settings.get('v5_ai_skip_tags', ''))
  const all = core.tags.list().filter((t) => (t.entryCount ?? 0) > 0 && !has.has(t.name.toLowerCase()) && !(never.length && skipsTag([t.name], never)))
  if (!all.length) return []
  const [title, text] = [e.title.toLowerCase(), e.content.slice(0, 200_000).toLowerCase()]
  const near = new Map<string, number>()
  if (e.id) {
    const like = related(core, e.id, 5).filter((r) => r.score >= 0.3)
    const tags = core.tags.byEntries(like.map((r) => r.entryId))
    for (const r of like) for (const t of tags.get(r.entryId) ?? []) near.set(t.name, (near.get(t.name) ?? 0) + r.score)
  }
  return all
    .map((t) => {
      const leaf = t.name.slice(t.name.lastIndexOf('/') + 1).toLowerCase()
      const named = leaf.length < 2 ? 0 : (count(title, leaf) ? 2 : 0) + Math.min(2, count(text, leaf) * 0.7)
      return { name: t.name, score: named + Math.min(2, (near.get(t.name) ?? 0) * 1.5), used: t.entryCount ?? 0 }
    })
    .filter((t) => t.score >= from)
    .sort((a, b) => b.score - a.score || b.used - a.used || (a.name < b.name ? -1 : 1))
    .slice(0, most).map((t) => t.name)
}
export function guessFor(core: Core, id: string, sure: boolean): string[] {
  const e = core.entries.require(id)
  return guessTags(core, { id, title: e.title, content: e.content, tags: e.tags.map((t) => t.name) }, sure ? SURE : SOME, sure ? 3 : 5)
}
/** 적은 태그를 있는 것으로. 없는 것은 적은 대로 새로 생긴다 */
export function fitTags(core: Core, names: readonly string[]): { tags: string[]; fresh: string[] } {
  const all = core.tags.list()
  const fresh: string[] = []
  const tags = names.map((n) => {
    const hit = matchTag(n, all)
    if (!hit) fresh.push(n)
    return hit?.name ?? n
  })
  return { tags: [...new Set(tags)], fresh }
}

/** 이보다 비슷해야 잇는다. 태그 하나만 같은 것은 넘지 못한다 */
const CLOSE = 0.5
const LINKS = 3
/** 본문 끝에 이을 기록. 제목이 겹치거나 링크로 쓸 수 없는 것, 일지, AI에게 보내지 않을 기록은 뺀다 */
export function kin(core: Core, id: string): { id: string; title: string; date: string }[] {
  const self = core.entries.require(id)
  const hidden = hiddenFromAi(core)
  const body = self.content.toLowerCase()
  return related(core, id, 12).flatMap((r) => {
    if (r.score < CLOSE || hidden.has(r.entryId) || /[[\]|#^]/.test(r.title) || !r.title.trim() || titleDate(r.title)) return []
    if (body.includes(`[[${r.title.trim().toLowerCase()}`) || flatName(r.title) === flatName(self.title)) return []
    const found = core.entries.findByTitle(r.title)
    const twins = core.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM entries WHERE deleted_at IS NULL AND LOWER(title) = LOWER(?)', [r.title])!.n
    return found?.id === r.entryId && twins === 1 ? [{ id: r.entryId, title: r.title.trim(), date: found.entryDate }] : []
  }).slice(0, LINKS)
}
export const kinLine = (list: readonly { title: string }[]): string => tr('이어진 기록: {links}', { links: list.map((k) => `[[${k.title}]]`).join(' · ') })

/** 설정에서 고른 말투와 다르게 끝난 문장을 AI에게 알린다. AI가 적은 글만 본다 */
export function toned(core: Core, body: string): string[] {
  const off = offTone(body, readTone(core.settings.get(AI_TONE, '')))
  return off.length ? [tr('고른 말투와 다른 문장이 {n}개 있습니다: {list}', { n: off.length, list: off.slice(0, 3).map((s) => `“${s.slice(0, 60)}”`).join(', ') })] : []
}
