import { describe, expect, it } from 'vitest'
import { offTone, readTone } from '../../../src/shared/ai-tone'

const all = '점검했습니다. 다시 재야 해요. 압력이 높다.\n- 점검 완료\n- 확인이 필요함'
describe('말투', () => {
  it('모르는 값은 원래 글을 따른다', () => expect([readTone('x'), readTone(null), readTone('plain')]).toEqual(['keep', 'keep', 'plain']))
  it.each([
    ['keep', []], ['formal', ['다시 재야 해요.', '압력이 높다.']], ['polite', ['점검했습니다.', '압력이 높다.']],
    ['plain', ['점검했습니다.', '다시 재야 해요.']], ['brief', ['점검했습니다.', '다시 재야 해요.', '압력이 높다.']]
  ] as const)('%s과 다르게 끝난 문장만 센다', (tone, off) => expect(offTone(all, tone)).toEqual(off))
  it('제목, 표, 할 일, 옮긴 글, 코드는 보지 않는다', () => {
    const md = '## 무엇을 했다\n| 했다 | 해요 |\n|---|---|\n- [ ] 점검한다\n> 그렇게 말했다\n```\n끝났다\n```\n팀장은 “다시 한다”고 했습니다.\n`한다` 명령을 썼습니다.'
    expect(offTone(md, 'formal')).toEqual([])
  })
  it('이름씨로 끝난 줄과 다른 언어는 틀렸다고 하지 않는다', () => {
    expect(offTone('- 재측정 필요\n- 회의 개요\n- 부품 수요\nIt was inspected.\n点検した。\n확인해 주세요.', 'brief')).toEqual([])
    expect(offTone('확인해 주세요.', 'formal')).toEqual([])
  })
})
