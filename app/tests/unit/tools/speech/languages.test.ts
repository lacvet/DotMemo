/** 한국어가 아닌 말을 받아썼을 때: 무슨 말인지 알기, 띄어쓰기, 줄 나누기 */
import { describe, expect, it } from 'vitest'
import { heardIn } from '../../../../src/main/speech/heard-in'
import { unheard } from '../../../../src/main/tools/common/speech/job'
import { speechLang } from '../../../../src/shared/tools/speech'
import { splitWords } from '../../../../src/shared/tools/transcript'

/** 빈칸이나 |로 나눈 글을 0.2초짜리 낱말로 */
const words = (text: string, each = 0.2) => text.split(/[ |]/).map((t, i) => ({ start: i * each, end: (i + 1) * each, text: t }))
const lines = (text: string): string[] => splitWords(words(text)).map((l) => l.text)

describe('무슨 말이었는지', () => {
  it('띄어 쓰는 말과 안 쓰는 말이 바뀌었을 때만 바꾼다', () => {
    expect(heardIn('今日の会議では3つのことを決めました。', 'ko')).toBe('ja')
    expect(heardIn('今天的会议决定了三件事', 'ko')).toBe('zh')
    expect(heardIn('今天的会议决定了三件事', 'ja')).toBe('zh')
    expect(heardIn('오늘 회 의 에서는 세 가지', 'ja')).toBe('ko')
    expect(heardIn('We agreed on three things', 'zh')).toBe('en')
    expect(heardIn('Cuộc họp hôm nay đã quyết định', 'ja')).toBe('vi')
  })
  it('같은 갈래의 말과 짧은 글은 그대로 둔다', () => {
    expect(heardIn('We agreed on three things', 'ko')).toBe('ko')
    expect(heardIn('오늘 회의에서는', 'en')).toBe('en')
    expect(heardIn('OLED 패널 수율은 三星 자료로 봅니다', 'ko')).toBe('ko')
    expect(heardIn('AIで画像を作ります', 'ja')).toBe('ja')
    expect(heardIn('네', 'ja')).toBe('ja')
    expect(heardIn('', 'zh')).toBe('zh')
  })
  it('화면의 언어로 시작한다', () => expect((['ko', 'en', 'ja', 'zh-Hans', 'vi'] as const).map(speechLang)).toEqual(['ko', 'en', 'ja', 'zh', 'vi']))
})
describe('줄', () => {
  it('일본어와 중국어는 붙여 적고 문장마다 나눈다', () => {
    expect(lines('今|日|の|会|議|では|3|つ|決|め|ました。|次|に|確|認|します。')).toEqual(['今日の会議では3つ決めました。', '次に確認します。'])
    expect(lines('第|一,|准|备|五|台|样|机。|好|吗？')).toEqual(['第一,准备五台样机。', '好吗？'])
  })
  it('긴 문장은 쉼표에서 나눈다', () => {
    const half = '温|度|試|験|は|田|中|さん|が|担|当|し|て|い|て|結|果|は|来|週|出|る|の|で|す|が、'
    expect(lines(`${half}|${half}`)).toHaveLength(2)
  })
  it('띄어 쓰는 말은 그대로다', () => {
    expect(lines('We agreed on three, and more things')).toEqual(['We agreed on three, and more things'])
    expect(lines('패널은 三星 자료로 봅니다.')).toEqual(['패널은 三星 자료로 봅니다.'])
  })
})
describe('지어낸 글로 볼 것', () => {
  const said = (text: string, seconds: number): boolean => unheard(words(text, seconds / text.split(/[ |]/).length), seconds)
  it('빠른 영어와 베트남어를 버리지 않는다', () => {
    // 진짜 엔진이 16.8초에서 받아쓴 만큼(1초에 14자)
    expect(said('We agreed on three things in the meeting today. '.repeat(6).trim().split('. ').map((x, i) => `${x} ${i}`).join('. '), 17)).toBe(false)
    expect(said('Cuộc họp hôm nay đã quyết định ba việc quan trọng cho tuần sau', 4.5)).toBe(false)
  })
  it('말할 수 없을 만큼 빽빽한 글은 버린다', () => {
    expect(said('오늘회의에서는세가지를정했습니다'.repeat(4), 5)).toBe(true)
    expect(said('abcdefghij'.repeat(20), 5)).toBe(true)
  })
})
