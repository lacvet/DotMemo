import { button, chapter, click, css, drag, like, look, point, press, rest, role, scene, screen, sidebar, windowOf } from '../script'

const frozen = css('canvas')
const strip = role('region', '도구')
const picture = role('article', '그림')
const film = role('article', '영상')
const goOn = like(button('이어서 고치기: '))

export default chapter('tools', '도구 켜기', [
  scene('오늘 화면의 띠에서 캡처와 녹화, 편집을 바로 켭니다.',
    look(strip), point(button('화면 캡처', strip)), point(button('동영상 편집', strip))),
  scene('찍어 둔 것은 ‘이어서 고치기’에 모입니다.', point(goOn), rest(700), look()),
  scene('왼쪽 ‘도구’ 옆의 화살표로는 어느 화면에서나 켭니다.', click(button('도구 바로 켜기', sidebar)), rest(1100), press('Esc')),
  scene('‘도구’ 화면에는 찍고, 고치고, 남기는 차례로 놓여 있습니다.', click(button('도구', sidebar)), rest(500), look(picture), rest(900)),
  scene('‘간단’은 찍은 자리에서, ‘전문가’는 따로 뜨는 창에서 고칩니다.',
    point(like(button('간단', picture))), rest(500), point(like(button('전문가', picture))), rest(500)),
  scene('자주 하는 일은 ‘바로 하기’에서 한 번에 시작합니다.',
    look(film), point(button('녹화에 자막 넣기', film)), point(button('화면 속 이름 가리기', film)), rest(300), look()),
  scene('띠에서 ‘이어서 고치기’를 누르면 편집 창이 열립니다.',
    click(button('오늘', sidebar)), rest(300), click(goOn), windowOf('그림 편집'), rest(700)),
  scene('편집 창에서 [[?]]를 누르면 단축키를 찾을 수 있습니다.', press('?'), rest(1400))
], {
  // 찍는 것은 '화면 캡처' 장에서 보인다. 여기서는 한 장을 붙여 두고 시작한다
  before: [
    screen('주문 확인 화면.png'), click(button('화면 캡처', strip)), windowOf('찍을 곳 고르기'),
    drag(frozen, frozen, { spot: { x: 0.142, y: 0.27 }, drop: { x: 0.565, y: 0.72 } }), windowOf('작은 창'), rest(600),
    click(button('오늘 일지에 붙이기')), windowOf('DotMemo'), rest(900)
  ]
})
