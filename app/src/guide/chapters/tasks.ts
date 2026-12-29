import { button, chapter, click, css, dialog, drag, like, off, point, press, rest, role, scene, sidebar, type } from '../script'

const page = role('region', '할 일')

export default chapter('tasks', '할 일 정리', [
  scene('‘할 일’을 누르면 여러 기록에 적은 할 일이 한곳에 모여 있습니다.', click(like(button('할 일', sidebar))), rest(600)),
  scene('네모를 누르면 줄이 그어지고 ‘오늘 끝낸 일’로 내려갑니다. 기록에도 함께 체크됩니다.', click(role('checkbox', '이전 업체 두 곳 비교 완료')), rest(500)),
  scene('기한을 바꾸려면 줄 끝의 날짜를 누르고 고릅니다.', click(button('날짜 바꾸기, 지금 월요일')), rest(500), click(role('menuitem', '내일'))),
  scene('날짜가 지난 일은 ‘모두 오늘로’를 누르면 오늘 할 일이 됩니다.', click(button('모두 오늘로', page))),
  scene('‘기다리는 일’에는 `@정서연`처럼 이름을 적어 맡긴 일이 모입니다.', click(like(role('tab', '기다리는 일'))), rest(700)),
  scene('일지에서는 할 일 끝에 ` >`를 쳐서 기한을 정합니다.',
    off(click(button('오늘', sidebar)), click(button('크게 열기'))), click(css('[data-body] li:last-child p')), press('End'), press('Enter'),
    type('내일 14시 업체 전화'), type(' >'), rest(700)),
  scene('[[Enter]]를 누르면 날짜와 시간이 정리됩니다.', press('Enter'), rest(500)),
  scene('줄에 `#`을 치고 프로젝트를 고르면 그 프로젝트 화면과 보고서에도 모입니다.', press('End'), type(' #포장'), rest(900), press('Tab'), rest(600)),
  scene('지난 일지에 남은 일이 있으면 ‘골라서 가져오기’를 누릅니다.', click(button('골라서 가져오기')), rest(500)),
  scene('옮길 것을 고르고 가져오면 오늘 할 일이 됩니다.', click(like(button('개 가져오기', dialog('못 끝낸 할 일 가져오기')))), rest(500)),
  scene('날짜 옆의 고리는 오늘 할 일을 얼마나 끝냈는지 보입니다. 하나를 끝내면 그만큼 차오릅니다.',
    off(click(button('오늘', sidebar))), point(like(role('heading', '3월 11일'))), click(role('checkbox', '인쇄소에 수량 알리기 완료', role('region', '할 일'))), rest(700)),
  scene('‘계획표’에서는 할 일을 시간표에 끌어 놓아 시간을 정합니다.',
    off(click(button('오늘', sidebar))), click(role('radio', '계획표')),
    drag(css('[data-task]:has-text("주문 문자 문구 고치기")'), css('[data-timetable]'), { spot: { x: 0.6 }, drop: { x: 0.5, dy: 58 * 4 + 2 } }))
])
