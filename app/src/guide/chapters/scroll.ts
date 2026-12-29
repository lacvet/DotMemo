import { button, chapter, click, clickInto, css, drag, hotkey, other, press, rest, role, roll, scene, until, windowOf, words } from '../script'

const frozen = css('canvas')

export default chapter('scroll', '스크롤 캡처', [
  scene('한 화면에 다 들어오지 않는 표도 그림 한 장으로 찍습니다.', roll(330, { x: 0.35, y: 0.6 }), roll(-330, { x: 0.35, y: 0.6 })),
  scene('[[Ctrl+Alt+X]]를 누르고 막대에서 ‘스크롤’을 고릅니다.', hotkey('Ctrl+Alt+X'), windowOf('찍을 곳 고르기'), rest(500), press('4'), rest(700)),
  scene('내용이 움직이는 곳만 끌어서 고릅니다.', drag(frozen, frozen, { spot: { dx: 80, dy: 72 }, drop: { dx: 760, dy: 720 } }), windowOf('스크롤 캡처'), until(words('테두리 안에서 천천히 내리세요.'))),
  scene('마우스로 직접 내리면 찍으면서 이어 붙입니다.', rest(300), roll(1460, { x: 0.35, y: 0.6 })),
  scene('이어지는 곳을 놓치면 알려 줍니다. 다 내렸으면 ‘끝내기’를 누릅니다.', clickInto(button('끝내기'), '이은 그림', button('파일로 저장')), rest(700)),
  scene('바로 파일로 저장하거나 복사합니다. ‘기록에 붙이기’에서 오늘 일지에 붙여 봅니다.', rest(1200), click(button('기록에 붙이기')), rest(500), click(role('menuitem', '오늘 일지에')), until(button('기록 열기')), rest(1500))
], { before: [other('단가표.html')] })
