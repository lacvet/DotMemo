import { describe, expect, it } from 'vitest'
import { matchName, matchTag } from '../../../src/shared/match-name'

const of = (...names: string[]) => names.map((name) => ({ name }))
const list = of('고객 포털', '설비 점검', '영업 가팀', '1공장 안전', 'Data Lake')

describe('이름 맞추기', () => {
  it.each([
    ['고객포털', '고객 포털'], ['고객-포털', '고객 포털'], ['[업무] 고객 포털', '고객 포털'], ['고객 포털 프로젝트', '고객 포털'],
    ['고객 포탈', '고객 포털'], ['포털 고객', '고객 포털'], ['data-lake', 'Data Lake'], ['Data Lake Project', 'Data Lake'], ['설비 점검 ', '설비 점검']
  ])('%s → %s', (name, to) => expect(matchName(name, list).hit?.name).toBe(to))
  it.each(['영업 나팀', '2공장 안전', '고객', '설비', '인사', '!!!'])('%s은(는) 다른 이름이다', (name) => expect(matchName(name, list).hit).toBeNull())
  it('비슷한 것은 알려만 준다', () => {
    expect(matchName('고객', list).near.map((x) => x.name)).toEqual(['고객 포털'])
    expect(matchName('영업 나팀', list).near.map((x) => x.name)).toEqual(['영업 가팀'])
    expect(matchName('인사', list).near).toEqual([])
  })
  it('둘이 똑같이 맞으면 고르지 않는다', () => {
    const { hit, near } = matchName('고객포털', of('고객 포털', '고객-포털'))
    expect(hit).toBeNull()
    expect(near).toHaveLength(2)
  })
  it('태그는 끝 이름만 적어도 하나뿐이면 맞춘다', () => {
    const tags = of('업무/점검', '업무/회의', '개인/회의', '개발')
    expect(matchTag('점검', tags)?.name).toBe('업무/점검')
    expect(matchTag('회의', tags)).toBeNull()
    expect(matchTag('기타/점검', tags)).toBeNull()
    expect(matchTag('개 발', tags)?.name).toBe('개발')
  })
})
