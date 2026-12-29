/**
 * 비슷한 글자 찾기. 0단계를 잴 때 쓴 기준(speech-bench/stage0/criteria.py)과 같은 답을 내야 한다.
 * near.fixture.json은 그 기준으로 지어낸 낱말과 받아쓴 줄을 견주어 만든 것이다
 */
import { describe, expect, it } from 'vitest'
import { matcher, plain } from '../../../../src/shared/tools/near'
import data from './near.fixture.json'

/** 남는 글자가 없는 말은 뺀다. 채점 기준은 그런 말을 모든 줄에서 찾았다고 하지만 앱은 찾지 않는다 */
const WORDS = data.words.flatMap((word, i) => (data.norm[i] ? [{ word, i }] : []))
const found = (pick: 'exact' | 'near'): number[][] => WORDS.map(({ word }) => {
  const m = matcher(word)!
  return data.lines.flatMap((line, i) => (m[pick](line) ? [i] : []))
})
const wanted = (pick: 'exact' | 'near'): number[][] => WORDS.map(({ i }) => data[pick][i]!)

describe('비슷한 글자 찾기', () => {
  it('빈칸과 부호를 빼고 소문자로 본다', () => {
    expect(data.words.map(plain)).toEqual(data.norm)
  })
  it('적은 그대로 맞는 줄이 같다', () => expect(found('exact')).toEqual(wanted('exact')))
  it('비슷한 글자까지 맞는 줄이 같다', () => {
    expect(wanted('near').flat().length).toBeGreaterThan(wanted('exact').flat().length)
    expect(found('near')).toEqual(wanted('near'))
  })
  it('두 글자까지는 그대로만 찾는다', () => {
    expect(matcher('수율')!.near('수열이 올랐습니다')).toBe(false)
    expect(matcher('리플로')!.near('리풀로 공정')).toBe(true)
  })
  it('남는 글자가 없으면 찾지 않는다', () => {
    expect(matcher('  ?! ')).toBeNull()
    expect(matcher('')).toBeNull()
  })
  it('자모가 32개를 넘는 긴 말도 찾는다', () => {
    const long = '품질 개선 과제 월간 점검 회의를 시작하겠습니다'
    expect(matcher(long)!.near('품질 개선 과제 월간 점검 회의를 시작하겠읍니다')).toBe(true)
    expect(matcher(long)!.near('전혀 다른 이야기를 길게 합니다 오늘은 날씨가 좋습니다')).toBe(false)
  })
})
