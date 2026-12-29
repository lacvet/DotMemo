import { describe, expect, it } from 'vitest'
import { decisions, decisionsOf } from '../../../src/main/services/stats/decisions'
import { openCore } from './helpers'

describe('정한 것 찾기', () => {
  it('결정 상자는 첫 줄이 정한 것이고 나머지는 설명이다', () => {
    expect(decisionsOf('> [!SUCCESS] 결정\r\n> **1차 공개**는 1월 15일로 한다.\r\n> 로그인, 알림까지\r\n> - 결제는 뺀다\r\n\r\n본문')).toEqual([{ text: '1차 공개는 1월 15일로 한다.', detail: '로그인, 알림까지 결제는 뺀다', line: 1 }])
    expect(decisionsOf('> [!success]- 결정: 두 업체로 줄인다\n> 값 차이가 작다')).toEqual([{ text: '두 업체로 줄인다', detail: '값 차이가 작다', line: 0 }])
    expect(decisionsOf('> [!SUCCESS] 정한 것\n> - 하나\n> - 둘\n>   - 둘의 설명').map((d) => [d.text, d.detail])).toEqual([['하나', ''], ['둘', '둘의 설명']])
  })
  it('결정 사항 제목 아래의 목록을 읽고 할 일과 빈 답은 뺀다', () => {
    const md = '## 2. 결정 사항\n- 측면 조명으로 한다\n  - 반사가 적다\n- [ ] 주문하기\n- 없음\n- \n### 세부\n1. 다음 주에 산다\n## 메모\n- 아님\n# ⚖️ 의사결정 기록\n- 아님\n```\n## 결정 사항\n- 코드\n```'
    expect(decisionsOf(md)).toEqual([{ text: '측면 조명으로 한다', detail: '반사가 적다', line: 1 }, { text: '다음 주에 산다', detail: '', line: 7 }])
  })
  it('정한 것 제목 아래의 상자를 두 번 세지 않는다', () => {
    expect(decisionsOf('## 정한 것\n\n> [!SUCCESS] 결정\n> 하나\n\n> [!SUCCESS] 결정\n> 둘\n\n> [!SUCCESS] 다 됨\n> 셋\n\n> 인용\n> [!SUCCESS] 결정').map((d) => d.text)).toEqual(['하나', '둘'])
    expect(decisionsOf('> [!SUCCESS] 결정\n>')).toEqual([])
  })
  it('어느 언어로 적은 제목이든 모으고, 같은 날은 늦게 시작한 것부터, 시각이 없으면 뒤에 둔다', async () => {
    const c = await openCore()
    const add = (startTime: string | null, head: string, text: string) => c.entries.create({ title: 'a', entryDate: '2026-12-01', startTime, content: `## ${head}\n- ${text}` })
    add('09:00', '결정 사항', '아침'); add(null, 'DECISIONS', '시각 없음'); add('14:00', '決定事項', '낮'); add('16:00', 'Quyết định', '저녁')
    add('17:00', '决定事项', '무'); add('18:00', '의결정', '아님'); add('19:00', '메모', '아님')
    expect(decisions(c.db).map((d) => d.text)).toEqual(['무', '저녁', '낮', '아침', '시각 없음'])
  })
  it('하위 프로젝트까지 최근 것부터 모으고 휴지통은 뺀다', async () => {
    const c = await openCore()
    const top = c.projects.create({ name: '개편' })
    const sub = c.projects.create({ name: '로그인', parentId: top.id })
    const add = (title: string, entryDate: string, text: string, projectId?: string) => c.entries.create({ title, entryDate, content: `> [!SUCCESS] 결정\n> ${text}`, projectId })
    add('회의 1', '2026-12-01', '하나', top.id)
    add('회의 2', '2026-12-20', '둘', sub.id)
    add('회의 3', '2026-12-10', '셋')
    c.entries.remove([add('버림', '2026-12-21', '넷', top.id).id])
    expect(decisions(c.db).map((d) => d.text)).toEqual(['둘', '셋', '하나'])
    expect(decisions(c.db, { projectId: top.id }).map((d) => [d.text, d.entryTitle, d.entryDate])).toEqual([['둘', '회의 2', '2026-12-20'], ['하나', '회의 1', '2026-12-01']])
    expect(decisions(c.db, { from: '2026-12-05', to: '2026-12-15' }).map((d) => d.text)).toEqual(['셋'])
  })
})
