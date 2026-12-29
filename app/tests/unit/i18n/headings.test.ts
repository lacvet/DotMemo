/** 어느 언어의 화면에서 남긴 기록이든 다른 언어의 화면이 알아보는지 본다. 번역을 고치면 알아보는 글도 함께 고쳐야 한다 */
import { describe, expect, it } from 'vitest'
import { allTexts } from '../../../build/texts'
import { HEAD } from '../../../src/main/services/stats/decisions'
import { issuesOf } from '../../../src/main/services/stats/issues'
import { type Lang, LANGS } from '../../../src/shared/i18n/langs'
import { SAVED_REPORT } from '../../../src/shared/review'

const texts = allTexts()
const say = (key: string, lang: Lang): string => (lang === 'ko' ? key : texts[key]![lang]!)

describe.each(LANGS.map((l) => l.id))('%s 화면에서 남긴 기록', (lang) => {
  it.each(['주간 보고서', '월간 보고서', '분기 정리', '반기 정리', '연간 정리'])('%s를 다음 보고서에 다시 넣지 않는다', (title) => {
    expect(SAVED_REPORT.test(`# ${say(title, lang)} -- 2026`)).toBe(true)
  })
  it('보고서와 / 메뉴가 적는 정한 것, 이슈의 제목을 읽는다', () => {
    for (const name of ['정한 것', '결정']) expect(HEAD.test(say(name, lang))).toBe(true)
    expect(issuesOf(`## ${say('이슈', lang)}\n- A`)).toEqual([{ text: 'A', done: false, line: 1 }])
  })
})
