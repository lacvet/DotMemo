import { button, chapter, click, clickInto, css, drag, like, other, rest, role, roll, scene, sidebar, type Target, type, until, watch, windowOf } from '../script'

const film = role('group', '영상')
const paper = css('[data-paper]')
const box = css('[data-hold]')
const put = role('toolbar', '넣기')
const looks = role('group', '자막 모양 견본')
const words = role('region', '말하는 낱말')
const parts = role('toolbar', '넣을 것')
/** 판의 작은 그림이 그려졌다 */
const painted = (panel: string): Target => css('canvas[data-ready]', role('region', panel))
const table = { x: 0.35, y: 0.5 }

export default chapter('video', '동영상 편집', [
  scene('녹화를 끝낸 카드에서 ‘간단’을 누르면 따로 뜨는 창에서 엽니다.',
    rest(500), click(button('간단')), windowOf('동영상 편집'), until(css('canvas[data-drawn]')), rest(400)),
  scene('시간 줄에서 필요 없는 곳을 죽 끌고 ‘들어내기’를 누르면 뒤가 당겨집니다.',
    drag(film, film, { spot: { x: 0.42, y: 0.4 }, drop: { x: 0.62, y: 0.4 } }), rest(300), click(like(button('들어내기'))), rest(500)),
  scene('‘가리기’를 누르고 숨길 곳으로 상자를 옮깁니다. 만든 영상에는 덮은 것이 남지 않습니다.',
    click(like(button('가리기', put))), rest(400), drag(box, paper, { drop: { x: 0.5, y: 0.42 } }), rest(500)),
  scene('‘자막’을 누르고 글을 씁니다. 자막 파일(SRT, VTT)을 끌어다 놓아도 됩니다.',
    click(like(button('자막', put))), rest(300), type('보낼 때 단가를 가립니다'), rest(500)),
  scene('오른쪽에서 모양을 고르면 모든 자막이 함께 바뀝니다.', click(like(button('강조색 띠', looks))), rest(500)),
  scene('‘말하는 낱말’에서 고르면 말하는 때에 맞춰 낱말이 드러납니다.', click(button('말하는 낱말')), rest(300), click(role('button', '색', words)), rest(700)),
  scene('왼쪽 위에서 ‘전문가’를 고르면 판과 줄이 늘어납니다.', click(role('radio', '전문가')), until(painted('재료')), rest(500)),
  scene('‘전환’을 열고 하나를 고르면 자른 자리에 들어갑니다.', click(button('전환', parts)), until(painted('전환')), rest(500), watch(like(button('밀어내기')), button('재생')), rest(500)),
  scene('‘간단’으로 돌아가도 넣은 것은 그대로입니다.', click(role('radio', '간단')), rest(500)),
  scene('‘내보내기’에서 파일로 만들거나 오늘 일지에 붙입니다. 원본은 그대로입니다.',
    click(button('내보내기')), rest(500), click(button('만들어 오늘 일지에 붙이기')), until(button('기록 열기')), rest(600))
], {
  // 찍는 것은 '화면 녹화' 장에서 보인다. 여기서는 짧은 녹화를 하나 만들어 두고 시작한다
  before: [
    other('단가표.html'), windowOf('DotMemo'), click(button('도구', sidebar)), click(button('화면 녹화')), windowOf('녹화 막대'),
    clickInto(button('녹화'), '세는 중', role('timer', '')), until(button('멈춤')), windowOf('찍는 중'),
    roll(500, table), rest(700), roll(700, table), rest(700), roll(-400, table), rest(700),
    clickInto(button('끝내기'), '찍은 영상', button('간단')), rest(600)
  ]
})
