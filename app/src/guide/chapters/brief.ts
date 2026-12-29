import { button, chapter, click, css, off, point, press, rest, role, scene, sidebar, type } from '../script'

/**
 * Claude에게서 받은 것으로 보일 답. 번호는 처음 여는 주간 보고서의 줄이다. 셋째 줄은 보고서에 없는 숫자라 앱이 뺀다.
 * 자료를 바꿔 번호가 어긋나면 앱이 그 줄도 빼므로 근거를 누르는 장면에서 만들기가 멈춘다
 */
const ANSWER = JSON.stringify({
  lines: [
    { text: '인쇄소 세 곳에 견적을 요청하고 견적서 비교표를 만들었습니다.', from: [6, 7] }, { text: '주문 문자에 배송 예정일을 적기로 했습니다.', from: [14] }, { text: '인쇄소 9곳에 견적을 요청했습니다.', from: [6] }
  ]
})

export default chapter('brief', 'AI로 보고서 요약하기', [
  scene('AI 서버가 없어도 Claude나 Codex에게 요약을 시킬 수 있습니다.', rest(600), point(button('다른 형식으로 저장하거나 복사')), rest(400)),
  scene('‘Claude·Codex에 시킬 말 복사’를 누릅니다.', click(button('다른 형식으로 저장하거나 복사')), rest(400), click(role('menuitem', 'Claude·Codex에 시킬 말 복사')), rest(900)),
  scene('지시와 보고서가 함께 복사됩니다. Claude나 Codex에 붙여 넣으세요.', point(button('다시 복사')), rest(900)),
  scene('받은 답은 통째로 복사해 여기에 붙여 넣습니다.', click(role('textbox', '받은 답')), off(type(ANSWER)), rest(900)),
  scene('‘답 확인하기’를 누르면 앱이 줄마다 근거를 확인합니다.', click(button('답 확인하기')), rest(900)),
  scene('보고서에 없는 숫자가 든 줄은 빼고, 몇 줄인지 알립니다.', point(css('[role="dialog"] [role="status"]')), rest(1100)),
  scene('근거가 된 기록을 눌러 보고 ‘요약으로 돌아가기’로 돌아옵니다.',
    click(css('section[aria-label="핵심 요약"] button')), rest(1100), click(button('요약으로 돌아가기')), rest(900)),
  scene('‘새 기록으로’를 누르면 요약과 보고서가 새 기록이 됩니다.', click(button('새 기록으로')), rest(1200)),
  scene('AI 서버를 이었으면 ‘AI로 정리’에서 바로 시킵니다.', off(click(button('보고서', sidebar))), click(button('다른 형식으로 저장하거나 복사')), point(role('menuitem', 'AI로 정리')), rest(700), press('Esc'))
], { before: [click(button('보고서', sidebar)), rest(300)] })
