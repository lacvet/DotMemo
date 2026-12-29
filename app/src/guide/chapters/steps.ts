import { button, chapter, click, css, drag, other, point, press, rest, role, scene, shoot, sidebar, type, windowOf } from '../script'

const paper = role('application', '주석을 다는 그림')

export default chapter('steps', '절차 기록', [
  scene('본문에서 `/단계`를 치고 [[Enter]]를 누르면 막대가 뜹니다.',
    click(css('[data-body] .ProseMirror > p:last-child')), type('/단계'), rest(600), press('Enter'), windowOf('절차 막대'), rest(400)),
  scene('누를 곳에 커서를 두고 [[Ctrl+Shift+X]]로 한 장씩 찍습니다.',
    shoot('Ctrl+Shift+X', { x: 0.42, y: 0.36 }), windowOf('찍는 막대'), rest(500), shoot('Ctrl+Shift+X', { x: 0.55, y: 0.52 }), rest(500)),
  scene('‘끝내기’를 누르면 다듬기 창이 열립니다.',
    click(button('끝내기')), windowOf('절차 다듬기'), rest(600)),
  scene('단계마다 할 일을 적습니다.',
    type('단가표에서 품목을 고릅니다'), rest(400), press('Ctrl+Enter'), type('수량을 넣고 금액을 확인합니다'), rest(400)),
  scene('‘모든 단계 가리기’로 같은 자리를 한 번에 덮습니다.',
    click(button('모든 단계 가리기')), rest(400), drag(paper, paper, { spot: { x: 0.05, y: 0.04 }, drop: { x: 0.4, y: 0.11 } }), rest(700)),
  scene('‘가깝게’를 고르면 누른 자리 둘레만 남습니다.',
    click(role('radio', '가깝게')), rest(600), point(button('모든 단계에')), click(button('모든 단계에')), rest(400)),
  scene('‘기록 만들기’에서 ‘끝에 붙이기’를 누르면 본문에 들어갑니다.',
    click(button('기록 만들기')), rest(500), click(button('끝에 붙이기', role('dialog', '기록 만들기'))), windowOf('DotMemo'), rest(1200))
], { before: [click(button('모든 기록', sidebar)), click(button('인쇄 견적서 검토')), other('단가표.html'), windowOf('DotMemo')] })
