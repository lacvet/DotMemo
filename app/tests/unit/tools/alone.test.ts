import { describe, expect, it } from 'vitest'
import { firstFinish, keepFinish } from '../../../src/shared/tools/alone'

describe('다 만든 뒤의 첫 단추', () => {
  it('기록 창에서 켰으면 붙이기, 따로 켰으면 파일로 저장이다', () => {
    expect([firstFinish('', undefined), firstFinish('', 'key'), firstFinish('', 'alone'), firstFinish('', 'file')]).toEqual(['journal', 'file', 'file', 'file'])
  })
  it('마지막에 고른 것을 켠 길마다 따로 기억한다', () => {
    const a = keepFinish('', 'key', 'copy')
    const b = keepFinish(a, undefined, 'file')
    expect([firstFinish(b, 'key'), firstFinish(b, undefined), firstFinish(b, 'alone'), firstFinish(b, 'work')]).toEqual(['copy', 'file', 'file', 'file'])
    expect(firstFinish(keepFinish(b, 'file', 'journal'), 'alone')).toBe('journal')
  })
  it('읽을 수 없는 값이면 처음 값을 쓴다', () => {
    for (const bad of ['{', 'null', '[]', '"x"', '{"key":"delete"}', '{"key":3}']) expect(firstFinish(bad, 'key')).toBe('file')
    expect(JSON.parse(keepFinish('null', 'key', 'copy'))).toEqual({ key: 'copy' })
  })
})
