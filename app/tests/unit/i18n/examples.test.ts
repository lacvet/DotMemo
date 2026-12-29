import { describe, expect, it } from 'vitest'
import { allTexts } from '../../../build/texts/index.ts'
import { type Lang, setTexts } from '../../../src/shared/i18n'
import { readQuickTask } from '../../../src/shared/quick-task'

const today = '2026-12-24'
/** 예문이 든 글. 따옴표 안이나 쌍점 뒤가 예문이다. ‘넣어 줘’는 AI에게 하는 말이라 뺀다 */
const examples = Object.entries(allTexts()).filter(([k]) => /내일 14시|금요일까지/.test(k) && !k.includes('할 일로 넣어 줘'))
/** 언어마다 예문에 쓰는 날짜 */
const DATED = /[Tt]omorrow|Friday|明日|金曜日|明天|周五|[Nn]gày mai|thứ sáu/
const inside = (t: string): string[] => {
  // 설명서는 치는 글을 백틱에 적는다
  if (t.includes('`')) return [...t.matchAll(/`(?:\[\] )?([^`]+)`/g)].map((m) => m[1]!).filter((x) => DATED.test(x))
  return [/[“「‘]([^”」’]+)[”」’]/.exec(t.replace('[] ', ''))?.[1] ?? t.replace(/^[^:：]+[:：]\s*/, '')]
}

describe('화면에 예로 든 빠른 할 일을 앱이 그대로 알아듣는다', () => {
  it('예문이 있다', () => {
    expect(examples.length).toBeGreaterThan(3)
    expect(examples.flatMap(([, each]) => Object.values(each).flatMap(inside)).length).toBeGreaterThan(20)
  })
  for (const [, each] of examples) for (const [lang, text] of Object.entries(each)) for (const said of inside(text)) it(`${lang}: ${said}`, () => {
    setTexts(lang as Lang)
    const read = readQuickTask(said.trim().replace(/\s*>$/, ''), today)
    setTexts('ko')
    // 2026-12-24는 목요일이라 내일과 금요일이 같다
    expect(read.due).toBe('2026-12-25')
    if (/\d/.test(said)) expect(read.tail).toContain('14:00')
    // 남은 이름에 날짜나 시각이 섞이지 않는다
    expect(read.text.replace(read.tail, '')).not.toMatch(new RegExp(`\\d|${DATED.source}`))
  })
})
