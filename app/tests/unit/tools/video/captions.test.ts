import { describe, expect, it } from 'vitest'
import { type Cue, readCues, writeCues } from '../../../../src/shared/tools/captions'
import { FRAME, SECOND as S } from '../../../../src/shared/tools/video-project'

const two: Cue[] = [{ from: S, to: 2.5 * S, text: '안녕하세요' }, { from: 3 * S, to: 4 * S, text: '끝' }]
describe('자막 파일 읽기', () => {
  it.each([
    ['보통', '1\n00:00:01,000 --> 00:00:02,500\n안녕하세요\n\n2\n00:00:03,000 --> 00:00:04,000\n끝\n'],
    ['BOM과 CRLF', '\ufeff1\r\n00:00:01,000 --> 00:00:02,500\r\n안녕하세요\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\n끝\r\n'],
    ['번호 없음', '00:00:01,000 --> 00:00:02,500\n안녕하세요\n\n00:00:03,000 --> 00:00:04,000\n끝'],
    ['점으로 적음', '1\n00:00:01.000 --> 00:00:02.500\n안녕하세요\n\n2\n00:00:03.000 --> 00:00:04.000\n끝\n'],
    ['빈 줄 없음', '1\n00:00:01,000 --> 00:00:02,500\n안녕하세요\n2\n00:00:03,000 --> 00:00:04,000\n끝\n'],
    ['꾸밈 태그', '1\n00:00:01,000 --> 00:00:02,500\n<i>안녕</i>{\\an8}<font color="#fff">하세요</font>\n\n2\n00:00:03,000 --> 00:00:04,000 X1:100 X2:200\n<b>끝</b>\n'],
    ['글이 빈 것과 거꾸로인 것', '1\n00:00:01,000 --> 00:00:02,500\n안녕하세요\n\n2\n00:00:02,600 --> 00:00:02,700\n\n3\n00:00:09,000 --> 00:00:08,000\n거꾸로\n\n4\n00:00:03,000 --> 00:00:04,000\n끝\n'],
    ['VTT', 'WEBVTT - 제목\n\nSTYLE\n::cue { color: red }\n\nNOTE 지운 것\n00:07.000 --> 00:08.000\n메모\n\nintro\n00:01.000 --> 00:02.500 align:start line:10%\n<v 김 책임><c.yellow>안녕</c><00:02.000>하세요\n\n00:03.000 --> 00:04.000\n끝\n']
  ])('%s', (_, file) => expect(readCues(file)).toEqual(two))
  it('글에 있는 숫자 줄과 꺾쇠는 남긴다', () => {
    expect(readCues('1\n00:00:01,000 --> 00:00:02,000\n2026\n\n2\n01:00:03,5 --> 01:00:04\n<Enter>와 <주의> a < b\n둘째 줄\n')).toEqual([
      { from: S, to: 2 * S, text: '2026' }, { from: 3603.5 * S, to: 3604 * S, text: '<Enter>와 <주의> a < b\n둘째 줄' }
    ])
  })
  it('VTT에서만 &amp;를 푼다', () => {
    expect(readCues('WEBVTT\n\n00:01.000 --> 00:02.000\nR&amp;D &lt;b&gt;')[0]!.text).toBe('R&D <b>')
    expect(readCues('00:00:01,000 --> 00:00:02,000\nR&amp;D')[0]!.text).toBe('R&amp;D')
  })
  it('자막이 아닌 파일에서는 아무것도 나오지 않고, 이상한 큰 파일도 바로 읽는다', () => {
    expect(readCues('그냥 글\n12:30 --> 회의')).toEqual([])
    const at = performance.now()
    readCues(`00:00:01,000 --> 00:00:02,000\n${'<i '.repeat(700_000)}\n${'{\\'.repeat(700_000)}`)
    expect(performance.now() - at).toBeLessThan(2000)
  })
})
describe('자막 파일 쓰기', () => {
  it('SRT와 VTT의 모양', () => {
    expect(writeCues(two, 'srt')).toBe('\ufeff1\r\n00:00:01,000 --> 00:00:02,500\r\n안녕하세요\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\n끝\r\n')
    expect(writeCues(two, 'vtt')).toBe('WEBVTT\n\n00:00:01.000 --> 00:00:02.500\n안녕하세요\n\n00:00:03.000 --> 00:00:04.000\n끝\n')
  })
  it.each(['srt', 'vtt'] as const)('%s로 적고 다시 읽으면 같다. 시각은 한 장 안에서 맞는다', (as) => {
    const all: Cue[] = Array.from({ length: 400 }, (_, i) => ({ from: i * 7 * FRAME, to: (i * 7 + 5) * FRAME, text: ['R&D <Enter> 1 < 2', '둘째\n줄', '2026', '&amp; 그대로', '7\n8'][i % 5]! }))
    const back = readCues(writeCues(all, as))
    expect(back.map((c) => c.text)).toEqual(all.map((c) => c.text))
    for (const [i, c] of back.entries()) expect([Math.round(c.from / FRAME), Math.round(c.to / FRAME)]).toEqual([i * 7, i * 7 + 5])
  })
  it('글 안의 빈 줄과 화살표가 다음 자막을 깨뜨리지 않는다', () => {
    const odd = [{ from: S, to: 2 * S, text: '앞\n\n00:00:09,000 --> 00:00:10,000\n뒤' }, { from: 3 * S, to: 4 * S, text: ' \n ' }, two[1]!]
    for (const as of ['srt', 'vtt'] as const) {
      expect(readCues(writeCues(odd, as))).toEqual([{ from: S, to: 2 * S, text: '앞\n00:00:09,000 → 00:00:10,000\n뒤' }, two[1]])
    }
  })
})
