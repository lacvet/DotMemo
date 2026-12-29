/**
 * 처음부터 들어 있는 템플릿과 스니펫을 다른 언어로 옮긴 글. 한국어 원문은 DB(legacy-schema.sql)와 misc.ts에 있다.
 * DB와 snippets.json은 어느 언어에서나 한국어 원문을 둔다. 손대지 않은 것만 보일 때와 쓸 때 옮긴 글로 바꾸므로, 언어가 다른 두 컴퓨터를 맞추어도 갈라지지 않는다.
 * 본문은 길고 중괄호가 들어 있어, 원문 대신 이름을 키로 쓴다.
 */
import { lang, type Msg, tr, trLater } from '../../shared/i18n'
import { seedTemplates } from '../db/seeds'
import { markOf, SEED_MARKS } from './seed-marks'

const TEMPLATES: Readonly<Record<string, readonly [name: Msg, body: Msg]>> = {
  'tpl-daily': [trLater('📅 일일 업무 일지'), trLater('@본문 tpl-daily')],
  'tpl-meeting': [trLater('📋 회의록'), trLater('@본문 tpl-meeting')],
  'tpl-retrospect': [trLater('🔍 회고록'), trLater('@본문 tpl-retrospect')],
  'tpl-techdoc': [trLater('📄 기술 문서'), trLater('@본문 tpl-techdoc')],
  'tpl-bugreport': [trLater('🐛 버그 리포트'), trLater('@본문 tpl-bugreport')],
  'tpl-weekly': [trLater('📊 주간 보고'), trLater('@본문 tpl-weekly')],
  'tpl-1on1': [trLater('👥 1:1 면담'), trLater('@본문 tpl-1on1')],
  'tpl-idea': [trLater('💡 아이디어 노트'), trLater('@본문 tpl-idea')],
  'tpl-study': [trLater('📖 학습 노트'), trLater('@본문 tpl-study')],
  'tpl-decision': [trLater('⚖️ 의사결정 기록'), trLater('@본문 tpl-decision')],
  'tpl-project-plan': [trLater('🎯 프로젝트 계획'), trLater('@본문 tpl-project-plan')],
  'tpl-changelog': [trLater('📋 변경 이력'), trLater('@본문 tpl-changelog')],
  'tpl-brainstorm': [trLater('🧠 브레인스토밍'), trLater('@본문 tpl-brainstorm')],
  'tpl-incident': [trLater('🚨 장애 보고서'), trLater('@본문 tpl-incident')],
  'tpl-review': [trLater('🔎 코드 리뷰'), trLater('@본문 tpl-review')],
  'tpl-handoff': [trLater('📦 인수인계'), trLater('@본문 tpl-handoff')],
  'tpl-checklist': [trLater('✅ 체크리스트'), trLater('@본문 tpl-checklist')]
}
const SNIPPETS: Readonly<Record<string, Msg>> = {
  mtg: trLater('@스니펫 mtg'), daily: trLater('@스니펫 daily'), week: trLater('@스니펫 week'), tbl3: trLater('@스니펫 tbl3'), tbl2: trLater('@스니펫 tbl2'),
  link: trLater('@스니펫 link'), img: trLater('@스니펫 img')
}

interface Words { name: string; content: string }
function seedOf(id: string): Words | null {
  const seed = seedTemplates().get(id)
  if (seed === undefined) return null
  const at = seed.indexOf('\n')
  return { name: seed.slice(0, at), content: seed.slice(at + 1) }
}
/** 기본 템플릿의 원문과 지금 언어로 옮긴 글. 한국어 화면이거나 기본 템플릿이 아니면 null */
function pairOf(id: string | undefined): { seed: Words; mine: Words } | null {
  const words = id && lang() !== 'ko' ? TEMPLATES[id] : undefined
  const seed = words ? seedOf(id!) : null
  return words && seed ? { seed, mine: { name: tr(words[0]), content: tr(words[1]) } } : null
}
/** 손대지 않은 이름과 본문을 지금 언어로. 하나만 고친 템플릿은 나머지 하나만 옮긴다 */
export function shownTemplate<T extends Words & { id: string }>(t: T): T {
  const p = pairOf(t.id)
  return p ? { ...t, name: t.name === p.seed.name ? p.mine.name : t.name, content: t.content === p.seed.content ? p.mine.content : t.content } : t
}
/** 저장할 글. 옮겨 보인 이름과 본문 가운데 고치지 않은 것은 한국어 원문으로 둔다 */
export function storedTemplate(id: string | undefined, d: Words): Words {
  const p = pairOf(id)
  return p ? { name: d.name === p.mine.name ? p.seed.name : d.name, content: d.content === p.mine.content ? p.seed.content : d.content } : d
}
/** 어느 언어로 적었든 손대지 않은 기본 템플릿이면 그 id */
export function seedIdOf(t: Words): string | null {
  const text = `${t.name}\n${t.content}`
  for (const [id, seed] of seedTemplates()) if (seed === text) return id
  const mark = markOf(t)
  return Object.keys(SEED_MARKS).find((id) => SEED_MARKS[id]!.includes(mark)) ?? null
}
/**
 * 반복 템플릿이 기본 템플릿으로 만든 뒤 아무도 고치지 않은 기록인지. 화면의 언어가 다른 두 컴퓨터는 같은 id의 다른 글을 만든다.
 * 시각이 든 템플릿은 사람이 고친 시각과 가릴 수 없어 늘 아니라고 한다
 */
export function isBlankRecurring(title: unknown, date: unknown, content: string): boolean {
  if (typeof title !== 'string' || typeof date !== 'string' || !title.endsWith(` — ${date}`)) return false
  const name = title.slice(0, -` — ${date}`.length)
  return ['{{date}}', '{날짜}', '{{날짜}}'].some((v) => seedIdOf({ name, content: content.replaceAll(date, v) }) !== null)
}

type Snippets = Readonly<Record<string, string>>
/** 손대지 않은 기본 스니펫을 지금 언어로. base: 한국어 원문 */
export const shownSnippets = (now: Snippets, base: Snippets): Record<string, string> =>
  Object.fromEntries(Object.entries(now).map(([k, v]) => [k, lang() !== 'ko' && SNIPPETS[k] && v === base[k] ? tr(SNIPPETS[k]) : v]))
/** 저장할 스니펫. 옮겨 보인 것을 고치지 않았으면 한국어 원문이다 */
export const storedSnippet = (key: string, body: string, base: Snippets): string =>
  lang() !== 'ko' && SNIPPETS[key] && body === tr(SNIPPETS[key]) ? base[key]! : body
