/** 목록의 미리 보기: 본문의 기호를 지우고 줄 사이를 읽기 쉽게 잇는다 */
import { describe, expect, it } from 'vitest'
import { previewLine } from '../../../src/shared/task-scan'
import { derive } from '../../../src/shared/text'

const see = (...lines: string[]): string => derive(lines.join('\n'), undefined, previewLine).preview

describe('목록의 미리 보기', () => {
  it('줄 사이에 가운뎃점을 두고, 문장이 끝난 뒤에는 빈칸만 둔다', () => {
    expect(see('- 사과', '- 배', '', '모두 샀다.', '내일 또 간다')).toBe('사과 · 배 · 모두 샀다. 내일 또 간다')
  })
  it('제목 줄은 빼고, 제목뿐이면 제목을 보인다', () => {
    expect(see('# 회의', '참석자: 김민준', '## 논의', '- ')).toBe('참석자: 김민준')
    expect(see('# 회의', '## 논의')).toBe('회의 · 논의')
  })
  it('표는 머리 칸의 이름만 적는다', () => {
    expect(see('업체 비용', '', '| 업체 | 비용 | 날짜 |', '| --- | ---: | --- |', '| 가 | 120 | 1월 5일 |', '', '둘째가 싸다')).toBe('업체 비용 · 표(업체, 비용, 날짜) · 둘째가 싸다')
    // 막대가 들어 있을 뿐인 글은 표가 아니다
    expect(see('가 | 나', '다음 줄')).toBe('가 나 · 다음 줄')
  })
  it('할 일은 날짜와 끝낸 날을 빼고, 맡긴 사람은 읽는 이름으로 적는다', () => {
    expect(see('- [ ] 초안 쓰기 📅 2026-12-24', '- [x] 전화 ✅ 2026-12-23 >2026-12-23', '- [ ] 예약 @박_과장 >2026-12-24', '- [ ] ')).toBe('초안 쓰기 · 전화 · 예약 @박 과장')
    // 할 일이 아닌 글의 날짜는 그대로 둔다
    expect(see('📅 2026-12-24에 만나기')).toBe('📅 2026-12-24에 만나기')
  })
  it('기울인 글의 기호는 빼고, 곱하기와 파일 이름은 그대로 둔다', () => {
    expect(see('문단에는 **굵은 글**, *기울인 글*, _이것도_ 있다')).toBe('문단에는 굵은 글, 기울인 글, 이것도 있다')
    expect(see('*급함*은 먼저')).toBe('급함은 먼저')
    for (const x of ['가로 3*4*5', '3 * 4 * 5', '상자 *2 묶음*3', '견적_최종_2차.xlsx', '_임시_파일', '별표 * 하나', '\\*별\\*']) expect(see(x)).toBe(x)
  })
  it('코드 안의 글은 그대로 두고, 할 일의 개수에 넣지 않는다', () => {
    const d = derive('```\n# 주석\n- [ ] 코드\n| a |\n| - |\n```\n- [x] 일', undefined, previewLine)
    expect(d).toMatchObject({ preview: '# 주석 · - [ ] 코드 · | a | · | - | · 일', taskTotal: 1, taskDone: 1 })
  })
})
