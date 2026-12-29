import { button, chapter, choose, click, dialog, like, off, press, rest, role, scene, sidebar, trash, until, words } from '../script'

const settings = role('navigation', '설정 분류')
const list = dialog('백업 및 복원')
const pick = dialog('기록 골라 되살리기')

export default chapter('backup', '백업과 되살리기', [
  scene('‘설정’을 열고 ‘백업’을 누릅니다.', click(button('설정', sidebar)), click(button('백업', settings))),
  scene('‘자동 백업’을 켜면 기록과 첨부를 하루에 한 번 저장합니다.', click(role('switch', '자동 백업')), rest(500)),
  scene('‘폴더 고르기…’로 외장 디스크를 골라 두면 백업을 그곳에도 복사합니다.', choose('backup'), click(button('폴더 고르기…')), rest(500)),
  scene('‘지금 백업…’은 백업 파일 하나를 바로 만듭니다.', choose('backup'), click(button('지금 백업…')), until(like(words('백업했습니다'))), rest(700)),
  scene('지운 기록은 먼저 ‘휴지통’에서 찾습니다. ‘복원’을 누르면 돌아옵니다.',
    off(trash('인쇄 견적서 검토'), trash('이전 업체 비교', true), press('Esc')), click(button('휴지통', sidebar)), rest(500), click(button('복원')), rest(500)),
  scene('휴지통에 없으면 백업에서 찾습니다. ‘백업 목록과 복원…’을 엽니다.',
    off(click(button('모든 기록', sidebar)), click(button('설정', sidebar)), click(button('백업', settings))), click(button('백업 목록과 복원…')), rest(500)),
  scene('백업의 ‘더 보기’에서 ‘기록 골라 되살리기’를 고릅니다.', click(button('더 보기', list)), rest(300), click(role('menuitem', '기록 골라 되살리기')), rest(500)),
  scene('필요한 기록만 고르고 ‘되살리기’를 누릅니다. 다른 기록은 그대로입니다.', click(like(role('checkbox', '고르기', pick))), click(button('되살리기', pick)), rest(700))
])
