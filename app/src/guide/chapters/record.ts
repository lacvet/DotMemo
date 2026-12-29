import { button, chapter, click, clickInto, css, drag, other, point, press, rest, role, roll, scene, sidebar, type, until, windowOf } from '../script'

const area = css('body')
const film = css('section canvas')
const table = { x: 0.35, y: 0.5 }

export default chapter('record', '화면 녹화', [
  scene('본문에서 `/녹화`를 치고 [[Enter]]를 누르면 녹화 막대가 뜹니다.',
    click(css('[data-body] .ProseMirror > p:last-child')), type('/녹화'), rest(600), press('Enter'), windowOf('녹화 막대'), rest(300)),
  scene('‘영역’은 끌어서 고릅니다. ‘창’이나 ‘전체’로도 찍습니다.',
    windowOf('녹화할 곳'), drag(area, area, { spot: { dx: 60, dy: 66 }, drop: { dx: 780, dy: 560 } }), windowOf('녹화 막대'), point(button('창')), point(button('전체'))),
  scene('말소리도 담으려면 ‘마이크’를 켭니다. ‘녹화’를 누르면 셋을 세고 시작합니다.',
    point(button('마이크')), rest(300), clickInto(button('녹화'), '세는 중', role('timer', '')), rest(700), until(button('멈춤')), windowOf('찍는 중')),
  scene('찍는 동안 중요한 곳에 ‘표시’를 남깁니다. ‘멈춤’으로 쉬어 갑니다.',
    roll(700, table), click(button('표시')), roll(700, table), click(button('멈춤'))),
  scene('‘끝내기’를 누르면 바로 볼 수 있습니다. 파일은 이미 남아 있습니다.',
    clickInto(button('끝내기'), '찍은 영상', css('button:enabled:has-text("다듬기")')), rest(700)),
  scene('‘다듬기’에서 양 끝을 끌어 필요한 곳만 남깁니다.',
    clickInto(button('다듬기'), '다듬는 영상', film), rest(300), drag(role('slider', '끝'), film, { drop: { x: 0.72 } }),
    clickInto(button('잘라서 새로 저장'), '다듬은 영상', css('button:enabled:has-text("다듬기")'))),
  scene('‘쓰던 자리에 넣기’를 누르면 영상이 본문에 들어갑니다.', click(button('쓰던 자리에 넣기')), windowOf('DotMemo'), rest(900))
], { before: [click(button('모든 기록', sidebar)), click(button('인쇄 견적서 검토')), other('단가표.html'), windowOf('DotMemo')] })
