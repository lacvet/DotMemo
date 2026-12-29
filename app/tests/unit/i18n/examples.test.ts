import { describe, expect, it } from 'vitest'
import { allTexts } from '../../../build/texts/index.ts'
import { readQuickTask } from '../../../src/shared/quick-task'

const today = '2026-12-24'
/** 예문이 든 글. 따옴표 안이나 쌍점 뒤가 예문이다 */
const examples = Object.entries(allTexts()).filter(([k]) => /내일 14시|금요일까지/.test(k))
const inside = (t: string): string[] => {
  // 설명서는 치는 글을 백틱에 적는다. 날짜로 시작하고 할 일의 이름이 있는 것만 본다
  if (t.includes('`')) return [...t.matchAll(/`(?:\[\] )?((?:12\/28|2027-01-15)[^`]*)`/g)].map((m) => m[1]!).filter((x) => /\p{L}/u.test(x))
  return [/[“「‘]([^”」’]+)[”」’]/.exec(t.replace('[] ', ''))?.[1] ?? t.replace(/^[^:：]+[:：]\s*/, '')]
}

describe('화면에 예로 든 빠른 할 일을 앱이 그대로 알아듣는다', () => {
  it('예문이 있다', () => {
    expect(examples.length).toBeGreaterThan(3)
    expect(examples.flatMap(([, each]) => Object.values(each).flatMap(inside)).length).toBeGreaterThan(20)
  })
  for (const [, each] of examples) for (const [lang, text] of Object.entries(each)) for (const said of inside(text)) it(`${lang}: ${said}`, () => {
    const read = readQuickTask(said.trim().replace(/\s*>$/, ''), today)
    expect(read.due).toBe(lang === 'vi' ? '2027-01-15' : '2026-12-28')
    if (said.includes(':')) expect(read.tail).toContain('14:00')
    // 남은 이름에 날짜나 시각이 섞이지 않는다
    expect(read.text.replace(read.tail, '')).not.toMatch(/\d/)
  })
})
