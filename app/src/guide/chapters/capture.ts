import { button, chapter, click, css, drag, like, look, point, press, rest, role, scene, screen, sidebar, type, windowOf } from '../script'

const frozen = css('canvas')
const bar = role('toolbar', '화면 캡처')

export default chapter('capture', '화면 캡처', [
  scene('본문에서 `/화면`을 치고 [[Enter]]를 누릅니다. 앱은 잠시 비켜납니다.',
    click(css('[data-body] .ProseMirror > p:last-child')), type('/화면'), rest(600), press('Enter'), windowOf('찍을 곳 고르기')),
  scene('떠 있는 막대에서 찍는 방식을 고릅니다. 숫자 키로도 바꿉니다.',
    look(bar), point(role('radio', '영역', bar)), press('3'), rest(900), press('5'), rest(900), press('1'), rest(400), look()),
  scene('‘영역’은 끌어서 고릅니다. 확대경으로 끝을 맞춥니다.',
    drag(frozen, frozen, { spot: { x: 0.142, y: 0.27 }, drop: { x: 0.565, y: 0.72 } }), windowOf('작은 창'), rest(900)),
  scene('바로 표시하려면 ‘간단’, 레이어까지 쓰려면 ‘전문가’를 누릅니다.',
    point(button('간단')), rest(500), point(button('전문가')), rest(500)),
  scene('글자만 필요하면 ‘글자 복사’를 누릅니다. 읽은 글이 클립보드에 들어갑니다.',
    click(button('글자 복사')), look(role('textbox', '읽은 글')), rest(1200), click(button('그림 보기'))),
  scene('작은 창에서 ‘쓰던 자리에 넣기’를 누르면 본문에 들어갑니다.', rest(500), click(button('쓰던 자리에 넣기')), windowOf('DotMemo'), rest(400)),
  scene('다른 앱을 쓰는 중에도 [[Ctrl+Alt+X]]로 찍습니다. 단축키는 ‘도구’ 화면에서 바꿉니다.',
    click(button('도구', sidebar)), rest(500), look(role('article', '그림')), point(like(button('화면 캡처 단축키'))), rest(900), look())
], { before: [screen('주문 확인 화면.png'), click(button('모든 기록', sidebar)), click(button('인쇄 견적서 검토'))] })
