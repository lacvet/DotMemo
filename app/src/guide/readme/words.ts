/** README 그림에 보이는 자료. 모두 지어낸 것이다. 날짜는 오늘에서 며칠 떨어졌는지로 적는다 */
export interface Words {
  projects: [string, string, string]
  journal: (day: (n: number) => string) => string
  notes: { title: string; project: number; at: number; time?: [string, string]; status?: string; tags?: string[]; body: (day: (n: number) => string) => string }[]
  trip: string
}
const en: Words = {
  projects: ['Website refresh', 'Office move', 'Customer support'],
  journal: (d) => `- Called both movers. Either can do the first week of January.\n- [x] Send the revised estimate >${d(0)}\n- [x] Book the demo room >${d(0)}\n- [ ] Confirm the print quantity 11:00 >${d(0)}\n- [ ] Pick the product photos >${d(0)}\n- [ ] Ask about parking @Alex >${d(0)}\n`,
  notes: [
    { title: 'Launch schedule', project: 0, at: 0, time: ['10:00', '10:30'], tags: ['meeting'], body: (d) => `Attendees: Alex, Sam\n\n> [!NOTE]\n> The new home page goes live in the second week of January.\n\n## Decisions\n\n- Keep the old address working for three months\n- Photos come from [[Photo shortlist]]\n\n## To do\n\n- [x] Share the draft with support >${d(-1)}\n- [ ] Write the announcement >${d(1)}\n- [ ] Check the page on a phone >${d(2)}\n\n| Page | Owner | Ready |\n|---|---|---|\n| Home | Sam | Yes |\n| Prices | Alex | Jan 8 |\n| Help | Mina | Jan 11 |\n` },
    { title: 'Photo shortlist', project: 0, at: 0, time: ['15:00', '16:00'], status: 'Active', body: () => 'Six photos are left. We choose three with [[Launch schedule]] in mind.\n' },
    { title: 'Mover comparison', project: 1, at: 0, status: 'Waiting', tags: ['estimate'], body: (d) => `The first one packs for us and costs a day more.\n\n- [ ] Choose the mover >${d(3)}\n` },
    { title: 'Announcement draft', project: 0, at: -1, status: 'Waiting', body: (d) => `Short, with one picture. See [[Launch schedule]].\n\n- [ ] Ask for a review >${d(2)}\n` },
    { title: 'Floor plan', project: 1, at: -2, status: 'Done', body: () => 'Desks by the window, printer near the door.\n' },
    { title: 'Phone script', project: 2, at: -3, status: 'Hold', tags: ['support'], body: (d) => `- [ ] Rewrite the first question >${d(4)}\n` },
    { title: 'Weekly support review', project: 2, at: 1, time: ['14:00', '15:00'], tags: ['meeting'], body: () => 'Three questions came up twice.\n' },
    { title: 'Print shop visit', project: 0, at: 2, time: ['11:00', '12:00'], body: () => 'Bring the paper samples.\n' },
    { title: 'Return policy', project: 2, at: -4, status: 'Done', body: () => 'Fourteen days, no form needed.\n' }
  ],
  trip: 'Training'
}
const ko: Words = {
  projects: ['홈페이지 개편', '사무실 이전', '고객 지원'],
  journal: (d) => `- 이전 업체 두 곳에 전화했다. 둘 다 1월 첫 주에 된다.\n- [x] 고친 견적서 보내기 >${d(0)}\n- [x] 시연할 회의실 잡기 >${d(0)}\n- [ ] 인쇄 수량 확인하기 11:00 >${d(0)}\n- [ ] 제품 사진 고르기 >${d(0)}\n- [ ] 주차 자리 묻기 @박_과장 >${d(0)}\n`,
  notes: [
    { title: '공개 일정', project: 0, at: 0, time: ['10:00', '10:30'], tags: ['회의'], body: (d) => `참석자: 박 과장, 정서연\n\n> [!NOTE]\n> 새 첫 화면은 1월 둘째 주에 연다.\n\n## 정한 것\n\n- 예전 주소도 석 달 동안 열리게 둔다\n- 사진은 [[사진 후보]]에서 고른다\n\n## 할 일\n\n- [x] 고객 지원팀에 초안 보내기 >${d(-1)}\n- [ ] 안내문 쓰기 >${d(1)}\n- [ ] 휴대전화에서 확인하기 >${d(2)}\n\n| 화면 | 맡은 사람 | 준비 |\n|---|---|---|\n| 첫 화면 | 정서연 | 끝 |\n| 가격 | 박 과장 | 1월 8일 |\n| 도움말 | 이하늘 | 1월 11일 |\n` },
    { title: '사진 후보', project: 0, at: 0, time: ['15:00', '16:00'], status: 'Active', body: () => '여섯 장이 남았다. [[공개 일정]]에 맞춰 세 장을 고른다.\n' },
    { title: '이전 업체 비교', project: 1, at: 0, status: 'Waiting', tags: ['견적'], body: (d) => `첫째 업체는 포장까지 해 준다. 대신 하루가 더 걸린다.\n\n- [ ] 업체 정하기 >${d(3)}\n` },
    { title: '안내문 초안', project: 0, at: -1, status: 'Waiting', body: (d) => `짧게, 그림은 한 장. [[공개 일정]]을 본다.\n\n- [ ] 검토 부탁하기 >${d(2)}\n` },
    { title: '자리 배치', project: 1, at: -2, status: 'Done', body: () => '책상은 창가에, 프린터는 문 옆에 둔다.\n' },
    { title: '전화 응대 문구', project: 2, at: -3, status: 'Hold', tags: ['상담'], body: (d) => `- [ ] 첫 질문 고쳐 쓰기 >${d(4)}\n` },
    { title: '상담 주간 점검', project: 2, at: 1, time: ['14:00', '15:00'], tags: ['회의'], body: () => '같은 질문 셋이 두 번씩 나왔다.\n' },
    { title: '인쇄소 방문', project: 0, at: 2, time: ['11:00', '12:00'], body: () => '종이 견본을 가져간다.\n' },
    { title: '반품 안내', project: 2, at: -4, status: 'Done', body: () => '열나흘 안에, 신청서 없이.\n' }
  ],
  trip: '교육'
}
export const WORDS = { en, ko }
