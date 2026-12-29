import { button, chapter, click, css, like, look, point, press, rest, role, scene, sidebar, type, until, words } from '../script'

const body = css('[data-body] .ProseMirror')

export default chapter('write', '기록 쓰기', [
  scene('‘새 기록’을 누르면 빈 기록이 열립니다. [[Ctrl+N]]도 됩니다.', click(button('새 기록', sidebar))),
  scene('제목을 적고 [[Enter]]를 누르면 본문으로 갑니다.', type('포장 상자 인쇄 회의'), press('Enter')),
  scene('빈 줄에서 `/`를 누르면 넣을 수 있는 것이 모두 나옵니다.', look(body), type('/'), rest(900)),
  scene('`/제목`처럼 이어 쓰면 바로 찾습니다. [[Enter]]로 넣습니다.', type('제목'), rest(500), press('Enter'), type('정할 것')),
  scene('`-`와 빈칸을 치면 목록이 됩니다.', press('Enter'), type('- 상자 색은 두 가지로 줄인다'), press('Enter'), type('인쇄는 이번 달에 맡긴다')),
  scene('`[]`와 빈칸을 치면 할 일이 됩니다. 할 일 화면에도 모입니다.', press('Enter'), press('Enter'), type('[] 인쇄소에 시안 보내기')),
  scene('`[[`를 치고 제목을 고르면 다른 기록과 이어집니다. 마우스를 올리면 미리 봅니다.',
    press('Enter'), press('Enter'), type('[[출시 일정'), rest(500), press('Enter'), rest(300), point(css('[data-body] .prose .wiki')),
    until(like(role('group', '미리 보기'))), rest(1800)),
  scene('`/표`를 고르면 표가 들어갑니다. [[Tab]]으로 다음 칸에 갑니다.',
    press('Enter'), press('Enter'), type('/표'), rest(400), press('Enter'), type('색'), press('Tab'), type('수량'), press('Tab'), type('값')),
  scene('여러 줄을 고르고 ‘굵게’를 누르면 한 번에 바뀝니다. 종류, 크기, 색도 같습니다.',
    click(words('인쇄소에 시안 보내기')), press('Shift+ArrowUp'), rest(300), click(button('굵게')), rest(600))
])
