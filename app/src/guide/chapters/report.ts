import { button, chapter, click, css, like, off, point, press, rest, role, scene, scroll, sidebar } from '../script'

const side = role('complementary', '보고서에 넣을 것')
const paper = role('article', '주간 보고서 2027-03-08')

export default chapter('report', '보고서 만들기', [
  scene('‘보고서’를 누르면 이번 주 보고서 초안이 이미 있습니다.', click(button('보고서', sidebar)), rest(700)),
  scene('끝낸 일, 정한 것, 진행 중인 일, 다음 주 계획이 모여 있습니다.', scroll(paper, 700), rest(600), scroll(paper, -700)),
  scene('일지의 글은 ‘보고서에 넣기’로 넣습니다. `#포장_개선`을 적은 줄은 그 프로젝트로 갑니다.',
    click(button('보고서에 넣기')), rest(600), scroll(paper, 320), rest(900), scroll(paper, -320)),
  scene('오른쪽에서 넣을 내용과 프로젝트를 고릅니다. 빼면 바로 사라집니다.', click(role('checkbox', '사무실 이전', side)), rest(400), click(role('checkbox', '미분류', side)), rest(300)),
  scene('‘Word로 저장’은 파일로, ‘복사’는 메일에 붙일 때 씁니다.', point(button('Word로 저장')), click(button('복사')), rest(600)),
  scene('회사의 Word 양식이 있으면 ‘다른 형식으로 저장하거나 복사’의 ‘회사 양식에 채우기’로 채웁니다.',
    click(button('다른 형식으로 저장하거나 복사')), rest(300), click(role('menuitem', '회사 양식에 채우기…')), rest(1500)),
  scene('‘월간’을 누르면 한 달 보고서가 됩니다.', off(press('Esc')), click(role('radio', '월간')), rest(700)),
  scene('‘분기’나 ‘연간’은 끝낸 일, 정한 것, 회의를 프로젝트마다 묶습니다.', click(role('radio', '분기')), rest(700), click(like(button('포장 개선', css('article')))), rest(700)),
  scene('중요한 줄은 앞의 마름모를 눌러 꼽습니다. 맨 앞으로 올라옵니다.', click(button('‘포장재는 골판지 B를 쓴다.’ 꼽기')), rest(800)),
  scene('고쳐서 쓰려면 ‘기록으로 남기기’를 누릅니다. 보통 기록처럼 고칩니다.', click(button('기록으로 남기기')), rest(500), point(css('[data-body] h2')), rest(600))
])
