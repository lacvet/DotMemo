import { button, chapter, click, css, look, point, press, rest, role, scene, speech, type, until } from '../script'

const live = role('region', '회의 녹음')
const deck = role('region', '회의 녹음 듣기')
const panel = role('region', '받아쓴 글')

export default chapter('speech', '녹음에서 말 찾기', [
  scene('녹음을 마친 기록에서 ‘받아쓰기’를 누릅니다. 받아쓰기 파일을 설정에서 한 번 넣어 두어야 합니다.',
    click(button('받아쓰기', deck)), until(role('dialog', '녹음에서 말 찾기')), rest(2200)),
  scene('걸리는 시간을 보고 ‘받아쓰기 시작’을 누릅니다. 이 컴퓨터 안에서만 합니다.',
    click(button('받아쓰기 시작')), until(panel), rest(1800)),
  scene('컴퓨터가 받아쓴 글이라 틀린 곳이 있습니다. 중요한 말은 소리로 확인합니다.', look(panel), rest(1500), look()),
  scene('찾는 칸에 말을 치면 그 말이 나온 줄을 보여 줍니다.', click(role('textbox', '녹음에서 찾을 말', panel)), type('단가표'), rest(1200)),
  scene('[[Enter]]를 누르면 그때의 소리를 듣습니다.', press('Enter'), rest(1500), look(deck), rest(900))
], { before: [
  // 6초짜리 녹음이라 줄을 짧게 한다. 1초에 12자를 넘으면 지어낸 글로 친다(job.ts)
  speech('회의를 시작합니다.', '납품은 12일입니다.', '단가표는 수요일까지요.', '상자는 두 가지입니다.'),
  press('Ctrl+Shift+P'), type('새 회의'), rest(300), press('Enter'), until(role('textbox', '제목')), click(role('textbox', '제목')), type('납품 일정 회의'),
  click(css('[data-body] .ProseMirror li p')), type('일정과 단가를 정한다'),
  click(button('녹음하며 쓰기')), until(button('녹음 시작')), click(button('녹음 시작')), until(button('끝내기', live)), rest(6000),
  click(button('끝내기', live)), until(button('받아쓰기', deck)), rest(600)
] })
