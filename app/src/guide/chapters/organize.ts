import { button, chapter, choose, click, dialog, drag, like, look, off, point, press, rest, role, scene, sidebar, type } from '../script'

const tree = (name: string) => role('treeitem', name, sidebar)

export default chapter('organize', '프로젝트와 태그', [
  scene('프로젝트는 업무의 묶음입니다. 사이드바의 ‘프로젝트 추가’를 누릅니다.', point(tree('프로젝트')), click(button('프로젝트 추가', sidebar))),
  scene('이름을 적고 색을 고른 뒤 ‘만들기’를 누릅니다.', type('안내 책자'), click(role('radio', '초록', dialog('새 프로젝트'))), click(button('만들기', dialog('새 프로젝트')))),
  scene('‘미분류’를 펼치고 기록을 끌어 프로젝트에 놓으면 그 프로젝트로 들어갑니다.', click(button('펼치기', tree('미분류'))), drag(tree('안내 책자 차례 짜기'), tree('안내 책자')), rest(500)),
  scene('기록을 열고 ‘태그’를 눌러 태그를 답니다. 여러 개를 달아도 됩니다.',
    off(click(button('접기', tree('미분류')))), click(button('안내 책자 차례 짜기')), click(like(button('태그', role('group', '속성')))), type('업무/책자'),
    press('Enter'), press('Esc')),
  scene('`업무/책자`처럼 빗금을 쓰면 태그 안에 태그를 둡니다.', rest(400)),
  scene('태그를 누르면 그 태그를 단 기록만 나옵니다.', click(button('업무/포장', sidebar)), rest(700)),
  scene('프로젝트를 누르면 남은 일, 다음 마감, 정한 것이 위에 보입니다.', click(tree('신제품 출시')), look(role('region', '다음 마감'), role('region', '할 일')), rest(1200)),
  scene('다음 마감의 상자를 누르면 기록을 열지 않고 바로 끝냅니다.', click(role('checkbox', '안내문 초안 쓰기 완료', role('region', '다음 마감'))), rest(1200)),
  scene('Excel이나 CSV 표는 [[Ctrl+Shift+I]]로 고르면 줄마다 기록 하나가 됩니다.',
    press('Ctrl+Shift+I'), choose('거래처 목록.csv'), click(like(button('파일 고르기'))), rest(900), click(like(button('개 만들기', dialog('표 가져오기')))), rest(900))
])
