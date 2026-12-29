/** 받아쓴 글의 판이 쓰는 계산: 띠의 단추, 줄 목록, 듣는 줄, 찾은 자리 */
import { describe, expect, it } from 'vitest'
import { findIn, heardRow, percent, pieces, rowsOf, sayOf } from '../../../../src/renderer/src/features/tools/voice/transcript/model'
import { matcher, spanOf } from '../../../../src/shared/tools/near'
import type { SpeechJob } from '../../../../src/shared/tools/speech'

const job = (o: Partial<SpeechJob> = {}): SpeechJob => ({
  voice: 'v',
  entry: 'e',
  state: 'running',
  wait: null,
  fail: null,
  checking: false,
  at: 100,
  total: 200,
  left: null,
  rush: false,
  detail: '',
  ...o
})
const base = { job: null, text: false, sound: true, ready: true, off: false, unsupported: false }

describe('띠의 단추', () => {
  it('파일이 없거나 정책이 끄거나 못 쓰는 컴퓨터면 글이 없을 때 단추가 없다', () => {
    for (const x of [{ ready: false }, { off: true }, { unsupported: true }, { sound: false }]) expect(sayOf({ ...base, ...x })).toBeNull()
    for (const x of [{ ready: false }, { off: true }, { unsupported: true }, { sound: false }]) expect(sayOf({ ...base, ...x, text: true })).toBe('done')
  })
  it('받아쓰기 전, 하는 중, 기다림, 멈춤, 실패, 다 됨', () => {
    expect(sayOf(base)).toBe('before')
    expect(sayOf({ ...base, job: job() })).toBe('run')
    expect(sayOf({ ...base, job: job({ state: 'waiting', wait: 'battery' }) })).toBe('wait')
    expect(sayOf({ ...base, job: job({ state: 'paused' }) })).toBe('stop')
    expect(sayOf({ ...base, job: job({ state: 'failed', fail: 'engine' }) })).toBe('bad')
    expect(sayOf({ ...base, text: true })).toBe('done')
    // 다시 받아쓰는 동안에는 앞의 글이 있어도 하는 일을 보인다
    expect(sayOf({ ...base, text: true, job: job() })).toBe('run')
  })
  it('퍼센트는 99에서 멎고 길이를 모르면 0이다', () => {
    expect(percent(job())).toBe(50)
    expect(percent(job({ at: 200 }))).toBe(99)
    expect(percent(job({ total: 0 }))).toBe(0)
  })
})

describe('줄 목록', () => {
  const t = {
    lines: [
      { from: 1000, to: 2000, text: '첫 줄' },
      { from: 400_000, to: 401_000, text: '둘째 줄' }
    ],
    gaps: [
      { kind: 'quiet' as const, from: 2000, to: 400_000 },
      { kind: 'unheard' as const, from: 401_000, to: 430_000 }
    ]
  }
  it('줄과 빈 곳을 시각 차례로 섞는다', () => {
    expect(rowsOf(t).map((r) => r.kind)).toEqual(['line', 'quiet', 'line', 'unheard'])
  })
  it('듣는 줄은 지난 것 가운데 마지막이고 조용한 구간은 건너뛴다', () => {
    const rows = rowsOf(t)
    expect(heardRow(rows, 0)).toBe(-1)
    expect(heardRow(rows, 1500)).toBe(0)
    expect(heardRow(rows, 300_000)).toBe(0)
    expect(heardRow(rows, 400_500)).toBe(2)
    expect(heardRow(rows, 500_000)).toBe(3)
  })
})

describe('찾은 자리', () => {
  const rows = rowsOf({
    lines: [
      { from: 0, to: 1, text: '다음 회의는 금요일입니다.' },
      { from: 2, to: 3, text: '회이는 취소합니다' },
      { from: 4, to: 5, text: '설비 점검' }
    ],
    gaps: []
  })
  it('그대로 맞은 줄이 먼저고 비슷한 말이 뒤다', () => {
    const hits = findIn(rows, '회의는')
    expect(hits.map((h) => [h.at, h.near])).toEqual([
      [0, false],
      [1, true]
    ])
    const [a, b] = hits
    expect([...rows[a!.at]!.text].slice(...a!.span).join('')).toBe('회의는')
    expect([...rows[b!.at]!.text].slice(...b!.span).join('')).toContain('회이')
  })
  it('띄어쓰기와 부호는 보지 않고, 두 글자까지는 적은 그대로만이다', () => {
    expect(findIn(rows, '다음회의')).toHaveLength(1)
    expect(findIn(rows, '회이').map((h) => h.at)).toEqual([1])
    expect(findIn(rows, '  ?')).toEqual([])
  })
  it('표시할 자리는 찾기가 맞다고 한 줄에서만, 그 줄의 글자로 준다', () => {
    for (const q of ['회의는', '금요일', '점겸중', '취소함니다']) {
      for (const r of rows) {
        const m = matcher(q)!
        expect(spanOf(q)!(r.text) !== null).toBe(m.exact(r.text) || m.near(r.text))
      }
    }
  })
})

describe('글을 토막으로', () => {
  it('숫자와 붙은 단위에 점선, 찾은 말에 표시가 겹쳐도 글은 그대로다', () => {
    const text = '수율은 93%, 12월 4일입니다.'
    const out = pieces(text)
    expect(out.filter((p) => p.num).map((p) => p.text)).toEqual(['93%', '12월', '4일'])
    expect(out.map((p) => p.text).join('')).toBe(text)
    const hit = pieces(text, { span: [2, 8], near: true })
    expect(
      hit
        .filter((p) => p.hit)
        .map((p) => p.text)
        .join('')
    ).toBe([...text].slice(2, 8).join(''))
    expect(hit.map((p) => p.text).join('')).toBe(text)
  })
})
