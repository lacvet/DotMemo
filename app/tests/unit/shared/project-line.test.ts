import { describe, expect, it } from 'vitest'
import { findMarks, NO_MARKS, projectMarks, scanMarks, stripMarks } from '../../../src/shared/project-line'
import { lineProjects } from '../../../src/shared/project-scope'
import { PROJECTS } from './project-names'

const marks = projectMarks(PROJECTS)
const found = (line: string): string[] => findMarks(line, marks).map((m) => m.id)

describe('이름으로 프로젝트 찾기', () => {
  it('빈칸, _, 대소문자, 자모를 풀어 쓴 한글은 같은 이름이다', () => {
    for (const t of ['프레스_교체', '프레스교체', '프레스__교체', '프레스_교체'.normalize('NFD')]) expect(marks.resolve(t), t).toBe('press')
    expect(marks.resolve('design_review')).toBe('design')
    expect(marks.resolve('프레스_교체는')).toBeNull()
    expect(marks.resolve('프레스')).toBeNull()
  })
  it('같은 이름이 둘이면 상위 이름을 붙여야 한다', () => {
    expect(marks.resolve('점검')).toBeNull()
    expect(marks.resolve('3라인_설비/점검')).toBe('check3')
    expect(marks.resolve('4라인/점검')).toBe('check4')
    expect(marks.resolve('공장/3라인_설비/점검')).toBe('check3')
    expect(marks.resolve('3라인_설비/프레스_교체')).toBe('press')
    expect(marks.resolve('4라인/프레스_교체')).toBeNull()
    // 상위까지 같으면 가를 수 없다
    expect(marks.resolve('회의실')).toBeNull()
  })
  it('같은 이름 가운데 최상위가 하나뿐이면 맨이름은 최상위다', () => {
    expect(marks.resolve('감사')).toBe('audit')
    expect(marks.resolve('4라인/감사')).toBe('audit4')
    expect(marks.candidates('감사')).toEqual(['audit'])
    expect(marks.markFor('audit')).toBe('#감사')
    expect(marks.markFor('audit3')).toBe('#3라인_설비/감사')
    // 최상위가 둘이면 가를 수 없다
    const two = projectMarks([...PROJECTS, { id: 'audit0', name: '감사', parentId: null }])
    expect(two.resolve('감사')).toBeNull()
    expect([...two.candidates('감사')].sort()).toEqual(['audit', 'audit0', 'audit3', 'audit4'])
  })
  it('가를 수 없는 이름은 몇 개인지 알려 준다', () => {
    expect([...marks.candidates('점검')].sort()).toEqual(['check3', 'check4'])
    expect(marks.candidates('프레스_교체')).toEqual(['press'])
    expect(marks.candidates('회의')).toEqual([])
  })
  it('편집기가 붙인 \\는 이름이 아니다', () => {
    expect(found('- [ ] 전화 #A사\\_납품\\(2차)')).toEqual(['paren'])
    expect(found('\\#프레스_교체')).toEqual([])
  })
  it('숫자나 그림 글자뿐인 이름은 상위를 붙였을 때만 읽는다', () => {
    expect(marks.resolve('2027')).toBeNull()
    expect(marks.resolve('3라인_설비/2027')).toBe('y2027')
    expect(marks.resolve('2028')).toBeNull()
  })
  it('앱이 적을 모양은 다시 읽으면 그 프로젝트다', () => {
    expect(marks.markFor('press')).toBe('#프레스_교체')
    expect(marks.markFor('check3')).toBe('#3라인_설비/점검')
    expect(marks.markFor('y2027')).toBe('#3라인_설비/2027')
    expect(marks.markFor('paren')).toBe('#A사_납품(2차)')
    expect(marks.markFor('y2028')).toBeNull()
    expect(marks.markFor('room1')).toBeNull()
    expect(marks.markFor('sharp')).toBeNull()
    expect(marks.markFor('없는것')).toBeNull()
    for (const p of PROJECTS) {
      const m = marks.markFor(p.id)
      if (m) expect(found(`업체 ${m} 전화`), p.name).toEqual([p.id])
    }
  })
})

describe('줄에서 표시 찾기', () => {
  it('뒤의 문장 부호와 괄호는 이름이 아니다', () => {
    for (const line of ['#프레스_교체', '(#프레스_교체)', '통화 #프레스_교체.', '#프레스_교체, 확인', '#프레스_교체: 견적', '#프레스_교체(2)'])
      expect(found(line), line).toEqual(['press'])
    expect(found('#A사_납품(2차) 확인.')).toEqual(['paren'])
    expect(found('#V5.2_개발.')).toEqual(['v52'])
    expect(found('#V5.')).toEqual(['v5'])
    expect(found('#1234 #회의 #프레스_교체는 이#프레스_교체')).toEqual([])
    expect(found('#회의 #프레스_교체 #3라인_설비')).toEqual(['press', 'line3'])
  })
  it('코드, 주소, 링크, 주석, 제목 글머리의 #은 읽지 않는다', () => {
    const not = [
      '`#프레스_교체`', '``a ` #프레스_교체``', '`a` `b #프레스_교체`', 'https://a.co/x#프레스_교체', 'https://a.co/(#프레스_교체)', 'www.a.co/(#프레스_교체)',
      '[[기록 #프레스_교체]]', '[[기록#프레스_교체]]', '![[그림 #프레스_교체]]', '[보기 #프레스_교체](a.md)', '[보기](#프레스_교체)', '![그림 (#프레스_교체)](a.png)',
      '[보기 #프레스_교체][1]', '<!-- #프레스_교체 -->', '<span title="a #프레스_교체">', '# 프레스_교체', '\\#프레스_교체'
    ]
    for (const line of not) expect(found(line), line).toEqual([])
    // 짝 없는 백틱과 홑낫표는 코드도 태그도 아니다
    expect(found('` #프레스_교체')).toEqual(['press'])
    expect(found('a < b #프레스_교체 > c')).toEqual(['press'])
    expect(found('`코드` 뒤 #프레스_교체')).toEqual(['press'])
  })
  it('표시를 떼면 앞의 빈칸도 함께 뗀다', () => {
    expect(stripMarks('업체 전화 #프레스_교체', marks)).toBe('업체 전화')
    expect(stripMarks('#프레스_교체 업체 전화', marks)).toBe('업체 전화')
    expect(stripMarks('업체 #프레스_교체 전화 #회의', marks)).toBe('업체 전화 #회의')
    expect(stripMarks('업체 `#프레스_교체` #프레스_교체.', marks)).toBe('업체 `#프레스_교체`.')
    expect(stripMarks('업체 #프레스_교체', NO_MARKS)).toBe('업체 #프레스_교체')
  })
})

describe('긴 이름이 먼저다', () => {
  it('긴 이름을 가를 수 없으면 그 안의 짧은 이름으로 읽지 않는다', () => {
    const two = projectMarks([{ id: 'a', name: 'V5.2 개발', parentId: 'x' }, { id: 'b', name: 'V5.2 개발', parentId: 'x' }, { id: 'v', name: 'V5', parentId: null }])
    expect(findMarks('#V5.2_개발', two)).toEqual([])
    expect(scanMarks('#V5.2_개발', two).map((m) => m.ids.length)).toEqual([2])
  })
})

describe('줄의 프로젝트', () => {
  const body = [
    '# 12월 27일',
    '- 업체와 통화 #프레스_교체',
    '  - 1월 9일로 확정',
    '',
    '    다음 주 다시',
    '- 다른 일',
    '## 오후 점검 #3라인_설비',
    '- 소음 측정',
    '- [ ] 견적 #프레스_교체 >2026-12-28',
    '\t- 받기',
    '  - 둘째 #3라인_설비/점검',
    '### 세부',
    '- x',
    '```',
    '- #프레스_교체',
    '## #프레스_교체',
    '```',
    '- y',
    '## 기타',
    '- z'
  ]
  const want: Record<number, string> = {
    1: 'press', 2: 'press', 4: 'press',
    6: 'line3', 7: 'line3', 8: 'press', 9: 'press', 10: 'check3',
    11: 'line3', 12: 'line3', 17: 'line3'
  }
  it('줄의 표시, 들여 쓴 윗줄, 제목의 차례로 본다', () => {
    expect(Object.fromEntries(lineProjects(body.join('\n'), marks))).toEqual(want)
    expect(Object.fromEntries(lineProjects(body.join('\r\n'), marks))).toEqual(want)
  })
  it('#이 없거나 프로젝트가 없으면 아무 줄도 없다', () => {
    expect(lineProjects('- 업체와 통화', marks).size).toBe(0)
    expect(lineProjects(body.join('\n'), NO_MARKS).size).toBe(0)
  })
  it('같은 단계의 제목이 오면 앞 제목의 표시는 끝난다', () => {
    const m = lineProjects('## 가 #프레스_교체\n## 나\n- x\n# 다 #3라인_설비\n## 라\n- y', marks)
    expect([m.get(2), m.get(4), m.get(5)]).toEqual([undefined, 'line3', 'line3'])
  })
})

describe('적을 수 없는 이름', () => {
  const only = (name: string): string | null => projectMarks([{ id: 'x', name, parentId: null }]).markFor('x')
  it('이름의 글자가 줄의 다른 것과 섞여 읽히지 않으면 적지 않는다', () => {
    for (const name of ['a`b', '`x`', 'x[', '[1]', 'a<b', '<urgent>', '&amp;', '**굵게**', 'a*b*c', '__밑줄__', '~~줄~~', '==칠==', 'a|b', 'http://a.co', 'www.a.co', 'C#', '끝\\', '[보기](a.md)', '[[기록]]'])
      expect(only(name), name).toBeNull()
  })
  it('5.28.0이 다르게 읽지 않는 글자는 그대로 적는다', () => {
    expect(only('담당 @김')).toBe('#담당_@김')
    expect(only('주간 (매주)')).toBe('#주간_(매주)')
    expect(only('점검 (매주 금)')).toBe('#점검_(매주_금)')
    expect(only('완료 ✅ 2026-12-01')).toBe('#완료_✅_2026-12-01')
    expect(only('마감 >2026-12-28')).toBe('#마감_>2026-12-28')
    expect(only('부품, 자재')).toBe('#부품,_자재')
    expect(only('5>3')).toBe(null)
    expect(only('값 > 기준')).toBe('#값_>_기준')
    expect(only('<긴급>')).toBe('#<긴급>')
    for (const name of ['담당 @김', '주간 (매주)', '점검 (매주 금)', '마감 >2026-12-28', '부품, 자재']) {
      const marks = projectMarks([{ id: 'x', name, parentId: null }])
      const mark = marks.markFor('x')!
      expect(findMarks(`업체 ${mark}.`, marks), name).toEqual([{ from: 3, to: 3 + mark.length, id: 'x' }])
    }
  })
})
