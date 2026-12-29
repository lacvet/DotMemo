/** 설명서 화면에 쓰는 자료. 모두 꾸며 낸 것이다. 실제 이름, 회사, 경로를 적지 않는다 */
import type { EntryCreate, ProjectCreate } from '../../shared/types'
import type { Floating } from '../format'

/** 화면 속의 오늘. 날짜를 고정해야 언제 만들어도 같은 화면이 나온다. 2027년 3월 11일은 목요일이다 */
export const NOW = '2027-03-11T09:20:00'
const day = (n: number): string => `2027-03-${String(n).padStart(2, '0')}`

export const PROJECTS: readonly (ProjectCreate & { id: string })[] = [
  { id: 'p-launch', name: '신제품 출시', color: '#4F6BED' },
  { id: 'p-pack', name: '포장 개선', color: '#2E9E6B', parentId: 'p-launch' },
  { id: 'p-move', name: '사무실 이전', color: '#D9822B' },
  { id: 'p-care', name: '고객 지원', color: '#B4549E' }
]

const journal = (n: number, content: string): EntryCreate => ({ title: `2027년 03월 ${String(n).padStart(2, '0')}일`, entryDate: day(n), content })
const list = (...lines: string[]): string => lines.join('\n') + '\n'

export const ENTRIES: readonly EntryCreate[] = [
  {
    title: '포장재 후보 비교', entryDate: day(2), projectId: 'p-pack', tags: ['업무/포장', '비교'], content: list(
      '세 가지 포장재를 같은 조건으로 떨어뜨려 보았다.', '',
      '| 포장재 | 단가 | 파손 |', '| --- | --- | --- |', '| 골판지 A | 420원 | 1개 |', '| 골판지 B | 460원 | 0개 |', '| 완충 상자 | 610원 | 0개 |', '',
      '값과 파손을 함께 보면 골판지 B가 알맞다.')
  },
  journal(3, list('- 포장재 시험 결과를 정리했다.', '- 상담 문의가 평소보다 많았다. 배송 날짜를 묻는 전화가 대부분이다.', '- [x] 시험 결과 공유 ✅ 2027-03-03 >2027-03-03')),
  {
    title: '출시 일정 회의', entryDate: day(4), startTime: '10:00', endTime: '11:00', projectId: 'p-launch', tags: ['회의', '업무/출시'], content: list(
      '참석자: 김민준, 정서연, 박 과장', '', '## 논의', '', '- 포장 시험이 끝나야 인쇄를 맡길 수 있다.', '- 안내문 초안은 다음 주 수요일까지 쓴다.', '',
      '## 결정 사항', '', '- 출시일은 4월 6일로 한다.', '- 포장재는 골판지 B를 쓴다.', '',
      '## 할 일', '', '- [x] 인쇄소 세 곳에 견적 요청 ✅ 2027-03-08 >2027-03-08', '- [ ] 안내문 초안 쓰기 >2027-03-10', '- [ ] 제품 사진 다시 찍기 @정서연 >2027-03-12')
  },
  journal(5, list('- 이전할 사무실의 도면을 받았다. 회의실이 하나 줄어든다.', '- [ ] 책상 치수 재기')),
  {
    title: '사무실 도면 검토', entryDate: day(5), projectId: 'p-move', tags: ['업무/이전'], content: list(
      '## 확인할 것', '', '- 회의실이 하나뿐이다. 예약 방법을 정해야 한다.', '- 창가 쪽 콘센트가 모자란다.', '', '## 할 일', '', '- [ ] 콘센트 추가 비용 묻기 >2027-03-15'
    )
  },
  journal(8, list('- 인쇄소 두 곳에서 견적이 왔다. #포장_개선', '- 상담 답변을 문서로 모으기 시작했다.', '- [x] 상담 답변 모으기 ✅ 2027-03-08 >2027-03-08')),
  {
    title: '인쇄 견적서 검토', entryDate: day(9), projectId: 'p-pack', tags: ['업무/포장', '견적'], content: list(
      '두 곳의 견적서 검토를 마쳤다.', '', '- 가까운 인쇄소: 1,000장에 38만 원, 5일 걸림', '- 온라인 인쇄소: 1,000장에 29만 원, 9일 걸림', '', '출시일을 생각하면 가까운 인쇄소가 낫다.', '',
      '- [x] 견적서 비교표 만들기 ✅ 2027-03-09 >2027-03-09'
    )
  },
  journal(9, list('- 견적을 비교해 가까운 인쇄소로 정했다.', '- 오후에 상담 답변 다섯 가지를 고쳤다.')),
  {
    title: '자주 묻는 질문 정리', entryDate: day(9), projectId: 'p-care', tags: ['상담'], content: list(
      '## 배송', '', '주문한 다음 날 보낸다. 주말에는 보내지 않는다.', '', '## 교환', '', '받은 날부터 14일 안에 바꿀 수 있다.', '', '- [ ] 교환 안내 문장 다듬기 >2027-03-16'
    )
  },
  journal(10, list('- 안내문 초안을 반쯤 썼다. 사진이 들어갈 자리를 비워 두었다.', '- 인쇄소에 시안을 보냈다. #포장_개선', '- [x] 인쇄 시안 보내기 ✅ 2027-03-10 >2027-03-10', '- [ ] 시안 색 확인하기')),
  {
    title: '상담 주간 점검', entryDate: day(10), startTime: '14:00', endTime: '14:30', projectId: 'p-care', tags: ['회의', '상담'], content: list(
      '참석자: 이하은, 박 과장', '', '## 논의', '', '- 배송 날짜를 묻는 전화가 절반이다.', '', '## 결정 사항', '', '- 주문 문자에 배송 예정일을 적는다.', '', '## 할 일', '',
      '- [ ] 주문 문자 문구 고치기 >2027-03-11')
  },
  { title: '안내 책자 차례 짜기', entryDate: day(10), content: list('- 표지', '- 상자 여는 법', '- 자주 묻는 질문') },
  journal(11, list('- [ ] 인쇄소에 수량 알리기 11:00 >2027-03-11', '- [ ] 이전 업체 두 곳 비교 >2027-03-11')),
  {
    title: '이전 업체 비교', entryDate: day(11), projectId: 'p-move', tags: ['업무/이전', '비교'], content: list(
      '- 첫째 업체: 포장까지 해 준다. 하루 걸린다.', '- 둘째 업체: 값이 싸다. 포장은 직접 한다.'
    )
  },
  {
    title: '포장 시안 확인', entryDate: day(12), startTime: '10:00', endTime: '11:00', projectId: 'p-pack', tags: ['회의', '업무/포장'], content: list(
      '참석자: 정서연', '', '## 논의', '', '- '
    )
  },
  {
    title: '출시 준비 점검', entryDate: day(16), startTime: '15:00', endTime: '16:00', projectId: 'p-launch', tags: ['회의', '업무/출시'], content: list(
      '참석자: 김민준, 정서연', '', '## 논의', '', '- '
    )
  }
]

/** 처음 켠 앱처럼 보이게 하는 안내를 끄고, 저절로 사라지거나 나타나는 것을 줄인다. v5_tours_done: 처음 쓰는 사람에게 권하는 말풍선을 끈다 */
export const SETTINGS: Readonly<Record<string, string>> = { onboarding_completed: 'true', theme: 'DiamondLight', v5_places: '', v5_tours_done: 'paint,video,steps' }

/** 화면에 보이는 폴더. 실제로는 임시 폴더를 쓴다 */
export const SHOWN = {
  data: 'C:\\Users\\사용자\\AppData\\Roaming\\SNotion',
  shared: 'D:\\함께 보는 폴더',
  backup: 'E:\\백업'
} as const
/** 함께 맞추는 두 컴퓨터의 이름 */
export const COMPUTERS = { office: '사무실 PC', home: '노트북' } as const
/** 앱의 창. 다른 창이 나오는 장에서 이 이름으로 돌아온다 */
export const HOME = 'DotMemo'
/** 앱의 창이 아닌 다른 프로그램의 창 */
export const OTHER = '단가표'
/** 다른 창: 주소의 해시와 놓이는 자리. over는 그 아래에 보일 창이고, 없으면 앱의 창이다. drawn은 그림(canvas)이 그려질 때까지 기다린다는 뜻이다 */
export const WINDOWS: Readonly<Record<string, Floating & { page: string; drawn?: true }>> = {
  '찍을 곳 고르기': { page: 'capture/cover', at: [0, 0, 1200, 750], drawn: true },
  '작은 창': { page: 'capture/panel', at: [724, 314, 460, 420], drawn: true },
  [OTHER]: { page: 'other', at: [0, 0, 1200, 750] },
  '읽는 자리': { page: 'capture/edge/1111', at: [75, 67, 690, 658], clear: true },
  '스크롤 캡처': { page: 'capture/panel', at: [776, 72, 320, 560], over: [OTHER, '읽는 자리'], drawn: true },
  '그림 편집': { page: 'paint/editor', at: [60, 24, 1080, 702], drawn: true },
  '동영상 편집': { page: 'video/editor', at: [60, 24, 1080, 702], drawn: true },
  '이은 그림': { page: 'capture/panel', at: [724, 314, 460, 420], over: [OTHER], drawn: true },
  // 절차 막대는 찍기 전에는 안내 한 줄이 더 있어 높다
  '절차 막대': { page: 'steps/bar', at: [254, 590, 692, 146], over: [OTHER], clear: true },
  '찍는 막대': { page: 'steps/bar', at: [254, 628, 692, 108], over: [OTHER], clear: true },
  '절차 다듬기': { page: 'steps/editor', at: [60, 24, 1080, 702], drawn: true },
  // 투명한 창에 카드 하나를 가운데에 그린다
  '클립보드 모음': { page: 'clips/panel', at: [240, 0, 720, 750], clear: true },
  // 녹화 막대는 창 하나가 단계마다 크기를 바꾼다. 단계마다 이름을 달리해 놓인다
  '녹화할 곳': { page: 'record/area', at: [0, 0, 1200, 750], over: [OTHER, '녹화 막대'], clear: true },
  '녹화 막대': { page: 'record/bar', at: [249, 600, 702, 146], over: [OTHER, '녹화할 곳'], clear: true },
  '세는 중': { page: 'record/bar', at: [421, 638, 358, 108], over: [OTHER, '녹화할 곳'], clear: true },
  '찍는 곳': { page: 'record/edge', at: [54, 60, 732, 506], clear: true },
  '찍는 중': { page: 'record/bar', at: [379, 600, 442, 146], over: [OTHER, '찍는 곳'], clear: true },
  '찍은 영상': { page: 'record/bar', at: [296, 468, 608, 278], clear: true },
  '다듬는 영상': { page: 'record/bar', at: [296, 183, 608, 563], clear: true },
  '다듬은 영상': { page: 'record/bar', at: [296, 468, 608, 278], clear: true }
}
