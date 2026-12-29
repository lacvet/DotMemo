/** 낱말을 줄로 나누고 .vtt로 적고 읽는다 */
import { describe, expect, it } from 'vitest'
import { isTranscriptName, readTranscript, splitWords, transcriptName, writeTranscript } from '../../../../src/shared/tools/transcript'
import type { Word } from '../../../../src/shared/tools/speech'

const word = (start: number, end: number, text: string): Word => ({ start, end, text })
const words = (text: string, from = 0, each = 0.5): Word[] => text.split(' ').map((w, i) => word(from + i * each, from + (i + 1) * each, w))

describe('낱말을 줄로', () => {
  it('마침표, 물음표, 느낌표에서 나눈다', () => {
    expect(splitWords(words('회의를 시작합니다. 수율은? 좋습니다! 다음')).map((l) => l.text)).toEqual(['회의를 시작합니다.', '수율은?', '좋습니다!', '다음'])
  })
  it('1.2초 넘게 쉬면 나눈다', () => {
    const got = splitWords([word(0, 1, '하나'), word(2.2, 3, '둘'), word(4.3, 5, '셋')])
    expect(got).toEqual([{ from: 0, to: 3000, text: '하나 둘' }, { from: 4300, to: 5000, text: '셋' }])
  })
  it('80자를 넘으면 그다음 낱말부터 새 줄이다', () => {
    const got = splitWords(words(Array.from({ length: 30 }, () => '가나다라').join(' ')))
    // 다섯 글자씩 열일곱 낱말이면 85로 80을 넘는다
    expect(got.map((l) => l.text.split(' ').length)).toEqual([17, 13])
  })
  it('낱말이 없으면 줄이 없다', () => expect(splitWords([])).toEqual([]))
})

const sample = {
  lines: [{ from: 754_200, to: 759_800, text: '교체 부품은 다음 주 <수요일> & 목요일에 들어옵니다.' }, { from: 3_600_000, to: 3_601_005, text: 'A --> B' }],
  gaps: [{ kind: 'quiet' as const, from: 0, to: 300_000 }, { kind: 'unheard' as const, from: 720_000, to: 748_000 }]
}

describe('.vtt', () => {
  it('표준 자막으로 적고 날짜나 컴퓨터를 적지 않는다', () => {
    expect(writeTranscript(sample)).toBe(`WEBVTT

NOTE sntn-transcript 1
model: cohere-transcribe-2-nano-q8_0 190d17c4

NOTE sntn-gap quiet 00:00:00.000 00:05:00.000

NOTE sntn-gap unheard 00:12:00.000 00:12:28.000

00:12:34.200 --> 00:12:39.800
교체 부품은 다음 주 &lt;수요일&gt; &amp; 목요일에 들어옵니다.

01:00:00.000 --> 01:00:01.005
A → B
`)
  })
  it('적은 것을 그대로 읽는다. 시각 사이의 화살표만 바뀐다', () => {
    const got = readTranscript(writeTranscript(sample))
    expect(got.gaps).toEqual(sample.gaps)
    expect(got.lines).toEqual([sample.lines[0], { ...sample.lines[1]!, text: 'A → B' }])
    expect(readTranscript(writeTranscript(got))).toEqual(got)
  })
  it('줄이 없어도 적고 읽는다', () => {
    expect(readTranscript(writeTranscript({ lines: [], gaps: [] }))).toEqual({ lines: [], gaps: [] })
  })
  it('다른 프로그램에서 고쳐 저장한 것(BOM, CRLF, 번호)도 읽는다', () => {
    const got = readTranscript('\ufeffWEBVTT\r\n\r\n1\r\n00:00:01.000 --> 00:00:02.000\r\n<i>안녕</i>\r\n')
    expect(got.lines).toEqual([{ from: 1000, to: 2000, text: '안녕' }])
  })
  it('깨졌거나 다른 파일이면 읽은 만큼만 준다', () => {
    for (const x of ['', 'WEBVTT', '아무 글', 'WEBVTT\n\n00:00:01 --> \n글', 'WEBVTT\n\nNOTE sntn-gap quiet x y\n']) {
      expect(readTranscript(x)).toEqual({ lines: [], gaps: [] })
    }
  })
  it('잘린 파일은 앞의 줄까지 읽는다', () => {
    const cut = writeTranscript(sample).slice(0, -12)
    expect(readTranscript(cut).lines).toHaveLength(1)
  })
})

describe('이름', () => {
  it('녹음과 확장자만 다르다', () => {
    expect(transcriptName('voice_20261226_140003_ab12cd34.m4a')).toBe('voice_20261226_140003_ab12cd34.vtt')
    expect(transcriptName('voice_20261226_140003_ab12cd34_1.M4A')).toBe('voice_20261226_140003_ab12cd34_1.vtt')
  })
  it('녹음의 글인 이름만 글로 본다', () => {
    for (const n of ['voice_20261226_140003_ab12cd34.vtt', 'voice_20261226_140003_ab12cd34_0f1e2d3c.vtt', 'voice_20261226_140003_ab12cd34 (1).VTT']) expect(isTranscriptName(n)).toBe(true)
    for (const n of ['회의.vtt', 'voice_20261226.vtt', 'voice_20261226_140003_ab12cd34.m4a', 'voice_20261226_140003_ab12cd34.vtt.txt']) expect(isTranscriptName(n)).toBe(false)
  })
})
