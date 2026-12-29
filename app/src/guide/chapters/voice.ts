import { button, chapter, click, css, like, point, press, rest, role, scene, type Target, type, until, watch } from '../script'

const live = role('region', '회의 녹음')
const deck = role('region', '회의 녹음 듣기')
const timeOf = (line: string): Target => like(button(`부터 듣기: ${line}`))

export default chapter('voice', '회의 녹음', [
  scene('회의 기록의 오른쪽 위에 있는 ‘녹음’을 누릅니다. 처음 한 번은 녹음할 때 지킬 것을 알립니다.',
    click(like(button('녹음하며 쓰기'))), until(button('녹음 시작')), rest(1500)),
  scene('마이크에 소리가 들어오는지 보고 ‘녹음 시작’을 누릅니다.',
    point(like(button('마이크: '))), rest(700), click(button('녹음 시작')), until(button('끝내기', live)), rest(500)),
  scene('평소처럼 적으면 줄 옆에 적은 시각이 붙습니다.',
    click(css('[data-body] .ProseMirror li p')), type('출시일은 3월 20일로 한다'), rest(900), press('Enter'), type('안내 메일은 정서연이 쓴다'), rest(900)),
  scene('다시 들을 대목에는 ‘표시’를 남기고, 쉬는 동안은 ‘멈춤’을 누릅니다.',
    click(button('표시', live)), rest(900), click(button('멈춤', live)), rest(500)),
  scene('‘끝내기’를 누르면 소리가 기록에 붙고 그 자리에서 듣습니다.',
    click(button('끝내기', live)), until(button('듣기', deck)), rest(700)),
  scene('줄 옆의 시각을 누르면 그 줄을 적던 때의 말이 들립니다.',
    point(timeOf('출시일')), rest(500), watch(timeOf('안내 메일'), button('듣기', deck), 2), rest(500)),
  scene('물결과 빠르기로 골라 듣습니다. 받아쓰기 파일을 넣으면 녹음 속 말도 찾습니다.',
    click(role('slider', '듣는 자리', deck), { x: 0.3, y: 0.5 }), rest(500), point(like(button('빠르기 ', deck))), rest(900))
], { before: [press('Ctrl+Shift+P'), type('새 회의'), rest(300), press('Enter'), until(role('textbox', '제목')), click(role('textbox', '제목')), type('출시 점검 회의'), rest(900)] })
