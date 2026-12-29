import { describe, expect, it } from 'vitest'
import { decisions } from '../../../src/main/services/stats/decisions'
import { issuesOf } from '../../../src/main/services/stats/issues'
import { bodyLines, type Figures, gist, noteBody } from '../../../src/main/services/stats/note-body'
import { journalsWithText, report } from '../../../src/main/services/stats/report'
import type { ReportOptions } from '../../../src/shared/types'
import { openCore } from './helpers'

/** `## 제목` 아래 줄 */
const part = (md: string, title: string): string[] => (md.split(`\n## ${title}\n`)[1] ?? '없음').split('\n## ')[0]!.split('\n').filter(Boolean)

describe('주간 보고서 초안', () => {
  it('실적·진행·계획·이슈를 채우고 저장해도 할 일이 늘지 않는다', async () => {
    const c = await openCore()
    const B = c.projects.create({ name: '나 과제' })
    const A = c.projects.create({ name: '가 과제' })
    c.projects.reorder([{ id: A.id, parentId: null, sortOrder: 1 }, { id: B.id, parentId: null, sortOrder: 2 }])
    const add = (title: string, entryDate: string, content: string, projectId?: string) => c.entries.create({ title, entryDate, content, projectId })
    // 2026-12-21(월) ~ 27(일)
    add('설계', '2026-12-21', '- [x] 도면 검토 >2026-12-22\r\n- [x] 메일\r\n- [ ] 견적 >2026-12-29\r\n- [ ] 정리\r\n```\r\n- [x] 코드\r\n```', A.id)
    add('설계 2', '2026-12-22', '- [x] 메일\n- [x] [ ] 이상한 줄\n\n## 이슈 / 리스크\n- 납기 지연 우려\n- 없음\n### 상세\n1. [x] 자재 부족 >2026-12-23\n## 기타\n- 무관', A.id)
    add('회의록', '2026-12-23', '> [!WARNING] 온도 초과\n> - 3번 장비\n> - 5번 장비\n\n> [!info] 참고\n> 무시', B.id)
    add('2026년 12월 24일', '2026-12-24', '# 2026년 12월 24일\n\n')
    add('', '2026-12-25', '메모')
    // 다른 주의 기록에 있는 할 일
    add('지난주', '2026-12-14', '- [x] 이번 주 완료 >2026-12-24\n- [ ] 이번 주 남음 >2026-12-26\n- [ ] 늦은 일 >2026-12-18\n- [x] 지난주 완료 >2026-12-15\n- [ ] 날짜 없음', B.id)
    add('먼 계획', '2026-12-14', '- [ ] 다다음 주 >2027-01-04\n- [ ] 다음 주 끝 >2027-01-03')
    c.entries.remove([add('버림', '2026-12-22', '- [x] 버린 일').id])

    const w = report(c.db, 'weekly', '2026-12-23', {}, '2026-12-23')
    expect(w.split('\n').filter((l) => l.startsWith('## '))).toEqual(['## 프로젝트 현황', '## 금주 실적', '## 정한 것', '## 진행 중', '## 차주 계획', '## 이슈', '## 통계'])
    expect(part(w, '금주 실적')).toEqual(['### 가 과제', '- 도면 검토', '- 메일', '- 이상한 줄', '- 자재 부족', '### 나 과제', '- 이번 주 완료', '- 회의록', '### 미분류', '- 메모'])
    expect(part(w, '진행 중')).toEqual(['- 견적 (가 과제, 기한 12월 29일(화))', '- 정리 (가 과제)', '- 이번 주 남음 (나 과제, 기한 12월 26일(토))'])
    expect(part(w, '차주 계획')).toEqual(['- 견적 (가 과제, 12월 29일(화))', '- 다음 주 끝 (1월 3일(일))', '- 늦은 일 (나 과제, 12월 18일(금) 기한 지남)'])
    expect(part(w, '이슈')).toEqual(['- 납기 지연 우려 (가 과제)', '- 자재 부족 (가 과제, 완료)', '- 온도 초과: 3번 장비 5번 장비 (나 과제)'])
    expect(part(w, '통계')).toEqual(expect.arrayContaining(['- 총 기록 수: **5**개', '- 이번 주 기한인 할 일: 완료 **3**건 / 남음 **1**건', expect.stringContaining('| 가 과제 | 2 |')]))

    // 저장한 보고서가 할 일이나 다음 보고서의 내용이 되지 않는다
    const before = [c.tasks.list({ includeDone: true }).length, c.tasks.undated().length]
    add('주간 보고서 2026-12-21', '2026-12-23', w)
    expect([c.tasks.list({ includeDone: true }).length, c.tasks.undated().length]).toEqual(before)
    const again = report(c.db, 'weekly', '2026-12-23', {}, '2026-12-23')
    for (const s of ['금주 실적', '진행 중', '차주 계획', '이슈']) expect(part(again, s)).toEqual(part(w, s))

    // 지난 주를 나중에 보면 그 주에 남은 일은 지난 일이다
    expect(part(report(c.db, 'weekly', '2026-12-23', {}, '2027-02-01'), '차주 계획')).toContain('- 이번 주 남음 (나 과제, 12월 26일(토) 기한 지남)')

    const m = report(c.db, 'monthly', '2026-12-01', {}, '2026-12-23')
    expect(part(m, '완료한 일')).toEqual(expect.arrayContaining(['- 지난주 완료', '- 도면 검토']))
    expect(part(m, '이슈')).toHaveLength(3)
    expect(part(m, '기록 목록').length).toBeGreaterThan(4)
  })
  it('제목이 곧 항목인 기록은 링크를 한 번만 적고, 제목이 없으면 본문 첫 줄을 쓴다', async () => {
    const c = await openCore()
    const add = (title: string, content: string) => c.entries.create({ title, entryDate: '2026-12-23', content })
    add('점검 일지 19', '이상 없음')
    add('[비교] 견적', '글')
    add('점검', '- [x] 점검')
    add('', '```\n코드\n```\n\n## **현장** 메모\n둘째 줄')
    add('', `${'긴 글 '.repeat(30)}`)
    add('', '![](사진.png)')
    const done = (links: boolean): string[] => part(report(c.db, 'weekly', '2026-12-23', { links }, '2026-12-23'), '금주 실적').slice(1)
    expect(done(true).slice(0, 2)).toEqual(['- [[점검]]', '- [[점검 일지 19]]'])
    expect(done(true)[2]).toBe('- [비교] 견적')
    expect(done(false).slice(0, 4)).toEqual(['- 점검', '- 점검 일지 19', '- [비교] 견적', '- 현장 메모'])
    expect(done(false)[4]).toMatch(/^- 긴 글 .{50,60}…$/)
    expect(done(false)[5]).toBe('- (제목 없음)')
  })
  it('정한 것, 맡긴 사람, 출처를 적고 고른 프로젝트와 항목만 넣는다', async () => {
    const c = await openCore()
    const A = c.projects.create({ name: '가 과제' })
    const B = c.projects.create({ name: '나 과제' })
    const add = (title: string, content: string, projectId?: string) => c.entries.create({ title, entryDate: '2026-12-23', content, projectId })
    add('주간 회의', '> [!SUCCESS] 결정\n> 1차 공개는 1월 15일로 한다.\n> 로그인까지 공개한다.\n\n- [ ] 일정 묻기 @정서연 14:00 >2026-12-26\n- [x] 문구 다듬기 @박_과장\n- [ ] 다음 일 @정서연 >2026-12-29', A.id)
    add('견적 [비교]', '## 결정 사항\n- 두 업체로 줄인다\n\n- [ ] 전화', B.id)
    add('개인', '- [ ] 정산')
    const at = (o: ReportOptions): string => report(c.db, 'weekly', '2026-12-23', o, '2026-12-23')
    const w = at({ links: true })
    expect(part(w, '정한 것')).toEqual(['- 1차 공개는 1월 15일로 한다. (가 과제) [[주간 회의]]', '- 두 업체로 줄인다 (나 과제)'])
    expect(part(w, '금주 실적')).toEqual(['### 가 과제', '- 문구 다듬기 (박 과장) [[주간 회의]]'])
    expect(part(w, '진행 중')).toEqual(['- 일정 묻기 14:00 (가 과제, 정서연, 기한 12월 26일(토)) [[주간 회의]]', '- 다음 일 (가 과제, 정서연, 기한 12월 29일(화)) [[주간 회의]]', '- 전화 (나 과제)', '- 정산 [[개인]]'])
    expect(part(w, '차주 계획')).toEqual(['- 다음 일 (가 과제, 정서연, 12월 29일(화)) [[주간 회의]]'])

    const some = at({ projects: [B.id, null], sections: ['decisions', 'open'] })
    expect(some.split('\n').filter((l) => l.startsWith('## '))).toEqual(['## 정한 것', '## 진행 중'])
    expect(part(some, '정한 것')).toEqual(['- 두 업체로 줄인다 (나 과제)'])
    expect(part(some, '진행 중')).toEqual(['- 전화 (나 과제)', '- 정산'])
    expect(part(at({ projects: [] }), '통계')).toContain('- 총 기록 수: **0**개')
    const m = report(c.db, 'monthly', '2026-12-01', { sections: ['done', 'open'], projects: [A.id] }, '2026-12-23')
    expect(m.split('\n').filter((l) => l.startsWith('## '))).toEqual(['## 완료한 일', '## 할 일'])
    expect(part(m, '할 일')).toContain('- 남음: 일정 묻기 14:00 (정서연, 기한 12월 26일(토))')

    // 저장한 보고서의 '정한 것'을 다시 모으지 않는다
    add('주간 보고서 2026-12-21', w)
    expect(decisions(c.db).map((d) => d.text)).toHaveLength(2)
  })
  it('끝낸 날을 적은 할 일은 끝낸 주의 실적에만 넣는다', async () => {
    const c = await openCore()
    const add = (title: string, entryDate: string, content: string): string => c.entries.create({ title, entryDate, content }).id
    // 이번 주: 2026-12-21(월) ~ 27(일). 기록은 모두 지난주의 것이다
    const old = add('지난주 업무', '2026-12-16', ['- [x] A 날짜 없음 ✅ 2026-12-22', '- [x] B 지난주 기한 ✅ 2026-12-21 @정서연 14:00 >2026-12-18', '- [x] C 다음 주 기한 ✅ 2026-12-27 >2026-12-31', '- [x] D 지난주에 끝냄 ✅ 2026-12-17 >2026-12-22', '- [x] E 끝낸 날 없음 >2026-12-23', '- [x] F 끝낸 날도 기한도 없음', '- [x] G 다음 주에 끝냄 ✅ 2026-12-28 >2026-12-24', '- [ ] H 남은 표시 ✅ 2026-12-22 >2026-12-26'].join('\r\n'))
    add('이번 주 업무', '2026-12-23', '- [x] I 이번 주 ✅ 2026-12-23\n- [x] J 다음 주에 끝냄 ✅ 2026-12-29\n- [x] K 지난주에 끝냄 ✅ 2026-12-18')
    // 할 일을 끝내면 기록도 그날 고친 것이 된다
    c.db.run("UPDATE entries SET updated_at = '2026-12-29T09:00:00.000Z'")
    const at = (day: string, now = '2027-01-10'): string => report(c.db, 'weekly', day, {}, now)
    const names = (md: string, title: string): string[] => part(md, title).filter((l) => l.startsWith('- ')).map((l) => l[2]!)
    const w = at('2026-12-23')
    expect(names(w, '금주 실적').sort()).toEqual(['A', 'B', 'C', 'E', 'I'])
    expect(part(w, '금주 실적')).toContain('- B 지난주 기한 (정서연)')
    expect(names(at('2026-12-23', '2026-12-23'), '진행 중').sort()).toEqual(['G', 'H', 'J'])
    expect(w).not.toContain('✅')
    // 끝낸 날이 없는 E와 F는 5.9처럼 기록을 쓴 주에도 넣는다
    expect(names(at('2026-12-16'), '금주 실적').sort()).toEqual(['D', 'E', 'F', 'K'])
    expect(names(at('2026-12-30'), '금주 실적').sort()).toEqual(['G', 'J'])
    // 이번 주 기한: D와 E는 끝냈고, G는 이 주에는 남아 있었고, H는 끝나지 않았다
    expect(part(w, '통계')).toContain('- 이번 주 기한인 할 일: 완료 **2**건 / 남음 **2**건')
    // 저장한 보고서에 적힌 끝낸 날은 세지 않는다
    add('주간 보고서 2026-12-21', '2026-12-23', `${w}\n- [x] 옮겨 적은 일 ✅ 2026-12-23`)
    for (const x of ['금주 실적', '진행 중', '차주 계획']) expect(part(at('2026-12-23'), x)).toEqual(part(w, x))
    // 월간에도 같은 규칙을 쓴다
    const m = report(c.db, 'monthly', '2026-12-01', {}, '2027-01-10')
    expect(names(m, '완료한 일').sort()).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'I', 'J', 'K'])
    // 오래전에 고친 기록에는 이번 주에 끝낸 일이 있을 수 없어 읽지 않는다
    c.db.run("UPDATE entries SET updated_at = '2026-12-19T00:00:00.000Z' WHERE id = ?", [old])
    expect(names(at('2026-12-23'), '금주 실적')).not.toContain('A')
  })
  it('빈 주는 항목마다 한 줄로 알린다', async () => {
    const c = await openCore()
    const w = report(c.db, 'weekly', '2026-12-23')
    for (const s of ['금주 실적', '정한 것', '진행 중', '차주 계획', '이슈']) expect(part(w, s)).toEqual([expect.stringContaining('없습니다.')])
    expect(part(w, '통계')).toHaveLength(3)
  })
  it('구버전 콜아웃과 옮긴 자리의 링크', () => {
    expect(issuesOf('> 🚨 **DANGER**\n> 누수 발생\n\n> 인용\n> [!warning] 아님\n\n# 문제점\n- 배선 → [[2026년 12월 22일]]\n- 해당 사항 없음\n- \n\n```\n# 이슈\n- 코드\n```').map((x) => x.text)).toEqual(['누수 발생', '배선'])
  })
})

describe('일지에 적은 글을 주간 보고서에 넣기', () => {
  it('글로 적은 줄만 고르고, 보고서의 다른 곳에 나오는 것과 글이 아닌 것은 뺀다', () => {
    const md = [
      '# 2026년 12월 21일', '', '가나상사 견적서 받아 **단가 비교표**에 넣음', '- 품질 회의 자료 준비', '  - [[도면]] 두 장 고침', '1. 순서 있는 줄', '- ',
      '- [x] 업체 전화 ✅ 2026-12-21', '  - 1월 17일로 밀림', '- [ ] 견적 >2026-12-28', '- [ ] ',
      '- 자료 정리 >2026-12-20 → [[2026년 12월 22일]]', '- 메일 회신 → [[2026-12-22]]', '- 발주 → [[나 과제]]', '',
      '> ⚡ 09:00', '', '이대리 전화 옴', '', '> [!note] 참고', '> 상자 안의 글', '', '> [!warning] 온도 초과', '> - 3번 장비', '', '> [!success] 결정', '> 상자의 결정', '', '> 📝 **NOTE**', '> 구버전 상자', '',
      '| 품목 | 값 |', '|---|---|', '| 볼트 | 3 |', '', '이름 | 값', '--- | ---', '너트 | 4', '', '```', '코드', '```', '![그림](a/b.png)', '[견적서.pdf](x/견적서.pdf)', '[누리집](https://example.com) 봄', '---',
      '## 결정 사항', '- 가나상사로 한다', '설명', '## 이슈', '- 납기 지연', '### 자세히', '- 자재', '## 오후', '- 현장 방문'
    ]
    const lines = (content: string, figures: Figures = 'none'): string[] => bodyLines(noteBody(content, { title: '2026년 12월 21일', figures }))
    const want = [
      '- 가나상사 견적서 받아 **단가 비교표**에 넣음', '- 품질 회의 자료 준비', '  - 도면 두 장 고침', '1. 순서 있는 줄', '- 1월 17일로 밀림', '- 발주 → 나 과제', '- 이대리 전화 옴', '', '> [!note] 참고', '> 상자 안의 글', '',
      '> 📝 **NOTE**', '> 구버전 상자', '', '- [누리집](https://example.com) 봄', '- **결정 사항**', '  - 설명', '- **오후**', '  - 현장 방문'
    ]
    expect(lines(md.join('\n'))).toEqual(want)
    expect(lines(md.join('\r\n'))).toEqual(want)
    expect(lines('# 2026년 12월 21일\n\n')).toEqual([])
    // 표와 코드와 그림은 적은 그대로다
    const all = lines(md.join('\n'), 'all').join('\n')
    for (const x of ['\n\n| 품목 | 값 |\n|---|---|\n| 볼트 | 3 |\n\n이름 | 값\n--- | ---\n너트 | 4\n\n```\n코드\n```\n\n![그림](a/b.png)\n\n']) expect(all).toContain(x)
  })
  const week = async () => {
    const c = await openCore()
    const A = c.projects.create({ name: '가 과제' })
    const add = (title: string, entryDate: string, content: string, projectId?: string) => c.entries.create({ title, entryDate, content, projectId })
    add('2026년 12월 21일', '2026-12-21', '# 2026년 12월 21일\n\n- 견적서 받음\n- 회의 자료 준비\n')
    add('2026-12-22 (화)', '2026-12-22', '- [x] 품질 회의 10:00\n- [ ] 도면 검토 13:00 >2026-12-29\n납기가 밀림\n\n## 결정 사항\n- 1월에 계약\n\n## 이슈\n- 자재 부족')
    add('2026년 12월 23일', '2026-12-23', '# 2026년 12월 23일\n\n## 결정 사항\n- 볼트는 가나상사')
    add('2026년 12월 24일', '2026-12-24', '# 2026년 12월 24일\n\n현장 방문', A.id)
    add('현장 메모', '2026-12-24', '회의록이라 제목만 나온다')
    add('2026-12-01', '2026-12-25', '다른 날짜를 제목으로 쓴 기록')
    return { c, A }
  }
  it('켜면 날짜 아래에 넣고, 할 일·정한 것·이슈는 한 번만 나온다', async () => {
    const { c, A } = await week()
    const at = (o: ReportOptions = {}) => report(c.db, 'weekly', '2026-12-24', o, '2026-12-24')
    const on = at({ journal: true })
    expect(part(on, '금주 실적')).toEqual(['### 가 과제', '- 2026년 12월 24일', '  - 현장 방문', '### 미분류', '- 품질 회의',
      '- 2026년 12월 21일', '  - 견적서 받음', '  - 회의 자료 준비', '- 2026-12-22 (화)', '  - 납기가 밀림', '- 현장 메모', '- 2026-12-01'])
    for (const once of ['품질 회의', '1월에 계약', '자재 부족', '볼트는 가나상사']) expect(on.split(once).length, once).toBe(2)
    expect(part(on, '차주 계획')).toEqual(['- 도면 검토 13:00 (12월 29일(화))'])
    expect(part(at({ journal: true, links: true }), '금주 실적')).toEqual(expect.arrayContaining(['- [[2026년 12월 21일]]', '  - 견적서 받음', '- 2026-12-22 (화) [[2026-12-22 (화)]]'].slice(0, 2)))
    // 켜고 끄는 것은 금주 실적만 바꾼다
    const off = at()
    expect(part(off, '금주 실적')).toEqual(['### 가 과제', '- 2026년 12월 24일', '### 미분류', '- 품질 회의', '- 2026년 12월 21일', '- 2026년 12월 23일', '- 현장 메모', '- 2026-12-01'])
    expect(on.split('\n## 정한 것')[1]).toBe(off.split('\n## 정한 것')[1])
    expect(at({ sections: ['next'], journal: true })).toBe(at({ sections: ['next'] }))
    // 월간도 고르면 넣고, 고르지 않으면 끝낸 할 일만 나온다
    expect(part(report(c.db, 'monthly', '2026-12-24', {}, '2026-12-24'), '완료한 일')).toEqual(['### 미분류', '- 품질 회의 10:00'])
    expect(part(report(c.db, 'monthly', '2026-12-24', { journal: true }, '2026-12-24'), '완료한 일')).toEqual(expect.arrayContaining(['- 2026년 12월 24일', '  - 현장 방문', '- 현장 메모']))
    // 글이 있는 일지의 수
    expect([journalsWithText(c.db, '2026-12-24'), journalsWithText(c.db, '2026-12-27', [A.id]), journalsWithText(c.db, '2026-12-24', [null]), journalsWithText(c.db, '2026-12-14')]).toEqual([3, 1, 2, 0])
    // 기록으로 남겨도 할 일이 늘지 않고, 다음 보고서에 되풀이되지 않는다
    const tasks = c.tasks.undated().length + c.tasks.list({ includeDone: true }).length
    c.entries.create({ title: '주간 보고서', entryDate: '2026-12-24', content: on })
    expect(c.tasks.undated().length + c.tasks.list({ includeDone: true }).length).toBe(tasks)
    expect(part(at({ journal: true }), '금주 실적')).toEqual(part(on, '금주 실적'))
  })
  it('다른 기록에 적은 글도 켜면 제목 아래에 넣는다. 할 일이 든 기록도 빠지지 않는다', async () => {
    const { c } = await week()
    c.entries.create({ title: '2호기 압력 점검', entryDate: '2026-12-25', content: '압력이 기준을 넘음\n\n- [ ] 온도 재기\n\n참고: [[현장 메모]]\n\n이어진 기록: [[현장 메모]] · [[2026-12-01]]\n\n相关笔记：[[현장 메모]]' })
    c.entries.create({ title: '', entryDate: '2026-12-26', content: '제목 없는 글\n둘째 줄' })
    const at = (o: ReportOptions = {}): string[] => part(report(c.db, 'weekly', '2026-12-24', o, '2026-12-24'), '금주 실적')
    // 일지만 켜면 다른 기록은 제목만 나온다
    expect(at({ journal: true })).toEqual(expect.arrayContaining(['  - 견적서 받음', '- 현장 메모']))
    expect(at({ journal: true }).join()).not.toMatch(/제목만 나온다|압력이|둘째 줄/)
    const both = at({ journal: true, notes: true }).join('\n')
    expect(both).toContain('  - 견적서 받음')
    expect(both).toContain('- 현장 메모\n  - 회의록이라 제목만 나온다')
    expect(both).toContain('- 2호기 압력 점검\n  - 압력이 기준을 넘음\n  - 참고: 현장 메모\n- 제목 없는 글\n  - 둘째 줄')
    expect(both).not.toMatch(/이어진 기록|相关笔记/)
    // 이것만 켜면 일지의 글은 넣지 않는다
    expect(at({ notes: true }).join()).toContain('회의록이라 제목만 나온다')
    expect(at({ notes: true }).join()).not.toContain('견적서 받음')
  })
  it('같은 날짜의 일지가 둘이어도 글이 빠지지 않고, 제목을 바꾼 일지는 제목으로 적는다', async () => {
    const c = await openCore()
    const j = c.entries.journal('2026-12-22', true)!
    c.entries.update(j.id, { title: '현장 가는 날', content: '하나' })
    for (const x of ['둘', '셋']) c.entries.create({ title: '2026-12-23', entryDate: '2026-12-23', content: x })
    c.entries.update(c.entries.journal('2026-12-24', true)!.id, { title: '글 없는 날' })
    expect(part(report(c.db, 'weekly', '2026-12-24', { journal: true }), '금주 실적')).toEqual(['### 미분류', '- 현장 가는 날', '  - 하나', '- 2026-12-23', '  - 둘', '- 2026-12-23', '  - 셋', '- 글 없는 날'])
  })
})
