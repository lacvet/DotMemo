import { button, chapter, click, field, like, look, point, press, rest, role, scene, sidebar, type } from '../script'

const week = role('group', '이번 주')

export default chapter('start', '처음 켜기와 오늘 화면', [
  scene('처음 켜면 이 창이 나옵니다. ‘새로 시작’을 누릅니다.', click(like(button('새로 시작')))),
  scene('기록을 하루에 한 번 저절로 백업합니다. 그대로 두고 ‘시작하기’를 누릅니다.', point(role('switch', '자동 백업')), click(button('시작하기'))),
  scene('‘오늘 일지 쓰기’를 누르면 오늘 날짜의 일지가 생깁니다.', click(like(button('오늘 일지 쓰기')))),
  scene('한 일을 그때그때 적습니다. 저장은 저절로 됩니다.', look(role('region', '오늘 일지')), type('상자 인쇄 견적을 두 곳에 부탁했다.')),
  scene('‘할 일 추가’에 `내일 14시 인쇄소 전화`라고 적고 [[Enter]]를 누릅니다.', look(role('region', '할 일')), click(field('할 일 추가')), type('내일 14시 인쇄소 전화'), press('Enter')),
  scene('날짜와 시간을 알아듣고 ‘다가오는 일’에 넣습니다.', point(button('인쇄소 전화')), rest(600)),
  scene('위쪽의 날짜를 누르면 그날의 일지와 할 일이 나옵니다.', look(), click(like(button('내일', week))), click(like(button('오늘', week)))),
  scene('왼쪽에서 ‘할 일’, ‘달력’, ‘모든 기록’, ‘보고서’로 갑니다.',
    point(like(button('할 일', sidebar))), point(button('달력', sidebar)), point(button('모든 기록', sidebar)), point(button('보고서', sidebar)))
], { start: 'empty' })
