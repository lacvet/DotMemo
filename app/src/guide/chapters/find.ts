import { button, chapter, click, dialog, look, press, rest, role, scene, type } from '../script'

const quick = dialog('기록, 본문, 프로젝트, 태그 찾기')
const full = dialog('본문까지 검색')

export default chapter('find', '찾기와 명령 창', [
  scene('어디서나 [[Ctrl+O]]를 누르고 찾을 말을 적습니다.', press('Ctrl+O'), type('견적'), look(quick)),
  scene('제목이 맞는 기록이 먼저 나오고, 본문에 있는 기록이 아래에 나옵니다.', rest(1500)),
  scene('[[↓]]로 고르고 [[Enter]]를 누르면 찾은 자리로 바로 갑니다.', press('↓'), press('↓'), press('Enter'), look(), rest(900)),
  scene('[[Ctrl+Shift+F]]는 조건을 정해 찾습니다.', press('Esc'), press('Ctrl+Shift+F'), type('배송'), look(full), rest(500)),
  scene('‘프로젝트’를 눌러 고르면 그 프로젝트에서만 찾습니다.', click(button('프로젝트', full)), rest(300), click(role('menuitem', '고객 지원')), rest(700)),
  scene('`달력`처럼 화면 이름을 적고 [[Enter]]를 누르면 그 화면으로 갑니다.',
    look(), press('Esc'), press('Ctrl+O'), type('달력'), look(quick), rest(700), press('Enter'), look(), rest(700)),
  scene('[[Ctrl+Shift+P]]는 명령 창입니다. 모든 기능을 이름으로 찾습니다.', press('Ctrl+Shift+P'), look(dialog('명령 실행')), rest(900)),
  scene('`보고서`라고 적고 [[Enter]]를 누르면 바로 실행합니다.', type('보고서'), rest(500), look(), press('Enter'), rest(700))
])
