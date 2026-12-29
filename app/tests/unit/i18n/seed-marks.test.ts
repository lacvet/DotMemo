/** 기본 템플릿의 표식이 지금 번역과 맞는지 본다 */
import { expect, it } from 'vitest'
import { allTexts } from '../../../build/texts'
import { seedTemplates } from '../../../src/main/db/seeds'
import { markOf, SEED_MARKS } from '../../../src/main/repos/seed-marks'
import { isBlankRecurring, seedIdOf, shownTemplate } from '../../../src/main/repos/seed-texts'
import { setTexts } from '../../../src/shared/i18n'
import { OTHER_LANGS } from '../../../src/shared/i18n/langs'
import { resolveTemplate } from '../../../src/shared/text'

/** 언어마다 앱이 보이는 기본 템플릿 */
function shown(l: 'ko' | (typeof OTHER_LANGS)[number]): { id: string; name: string; content: string }[] {
  setTexts(l, l === 'ko' ? {} : Object.fromEntries(Object.entries(allTexts()).map(([k, v]) => [k, v[l]!])))
  return [...seedTemplates()].map(([id, seed]) => shownTemplate({ id, name: seed.slice(0, seed.indexOf('\n')), content: seed.slice(seed.indexOf('\n') + 1) }))
}
it('표식이 번역과 같다', () => {
  const want: Record<string, string[]> = {}
  for (const l of OTHER_LANGS) for (const t of shown(l)) (want[t.id] ??= []).push(markOf(t))
  setTexts('ko')
  expect(SEED_MARKS).toEqual(want)
})
it('어느 언어로 적었든 손대지 않은 기본 템플릿과, 그것으로 만든 빈 반복 기록을 알아본다', () => {
  const now = new Date(2026, 11, 23, 9, 5)
  for (const l of ['ko', ...OTHER_LANGS] as const) {
    const made = shown(l).map((t) => ({ ...t, body: resolveTemplate(t.content, { now }) }))
    // 읽는 쪽은 한국어 화면이다
    setTexts('ko')
    for (const t of made) {
      expect(seedIdOf(t)).toBe(t.id)
      expect(seedIdOf({ ...t, content: `${t.content}x` })).toBeNull()
      const [title, timed] = [`${t.name} — 2026-12-23`, /시간|time/.test(t.content.match(/\{\{[^}]+\}\}/g)?.join('') ?? '')]
      // 시각이 든 글은 사람이 고친 시각과 가릴 수 없어 빈 글로 보지 않는다
      expect([t.id, isBlankRecurring(title, '2026-12-23', t.body)]).toEqual([t.id, !timed])
      for (const [a, b, c] of [[`${title}!`, '2026-12-23', t.body], [title, '2026-12-24', t.body], [title, '2026-12-23', `${t.body}\n- 글`], [title, null, t.body]] as const) {
        expect(isBlankRecurring(a, b, c)).toBe(false)
      }
    }
  }
})
