import { button, chapter, click, drag, like, point, press, rest, rightClick, role, scene, sidebar, type } from '../script'

const HOUR = 52
const event = like(button('기록: 포장 시안 확인'))

export default chapter('calendar', '달력과 일정', [
  scene('‘달력’에는 기록, 할 일, 회의가 날짜마다 모입니다.', click(button('달력', sidebar)), rest(300)),
  scene('‘주차 보이기’를 고르면 줄마다 몇 주차인지 나옵니다. 숫자를 누르면 그 주로 갑니다.',
    click(button('달력에 보일 것')), rest(300), click(role('menuitemcheckbox', '주차 보이기')), rest(300), point(like(button('10주차', role('grid', '2027년 3월')))), rest(300)),
  scene('회사 쉬는 날은 날짜 옆의 단추로 정합니다. ‘영업일마다’ 하는 일이 이날을 피합니다.',
    click(like(role('gridcell', '내일')), { x: 0.7, dy: 10 }), rest(300), click(button('쉬는 날로 정하기')), type('창립기념일'), press('Enter'), rest(300)),
  scene('날짜를 우클릭하면 연차, 반차, 반반차를 넣습니다.', rightClick(like(role('gridcell', '3월 23일', role('grid', '2027년 3월')))), rest(300), click(like(role('menuitemradio', '오전 반차'))), rest(300)),
  scene('위의 ‘연차’를 누르고 받은 연차를 적으면 남은 개수가 나옵니다.', click(button('연차')), rest(300), click(role('spinbutton', '받은 연차')), type('15'), press('Enter'), rest(300), press('Esc')),
  scene('출장처럼 이어지는 일정은 ‘여러 날 일정 넣기…’로 넣습니다. 띠 하나로 보입니다.',
    rightClick(like(role('gridcell', '3월 24일', role('grid', '2027년 3월')))), rest(300), click(role('menuitem', '여러 날 일정 넣기…')), type('부산 전시장 출장'), press('Enter'), rest(300)),
  scene('‘주’를 누르면 한 주의 시간표가 나옵니다.', click(role('radio', '주')), rest(300)),
  scene('회의를 끌어 놓으면 시간이 바뀝니다. 다른 요일에도 놓을 수 있습니다.', drag(event, event, { spot: { x: 0.5, dy: 6 }, drop: { x: 0.5, dy: HOUR * 3 + 6 } }), rest(300)),
  scene('빈 칸을 누르고 할 일을 적으면 그 시간에 들어갑니다. [[Enter]]를 누르면 끝납니다.', click(event, { x: 0.5, dy: -HOUR * 3 + 10 }), type('사진 자리 정하기'), press('Enter'), rest(300)),
  scene('회의라면 제목을 적고 ‘회의 기록 만들기’를 누릅니다.', click(event, { x: 0.5, dy: -HOUR + 10 }), type('책자 회의'), click(button('회의 기록 만들기')), rest(300))
])
