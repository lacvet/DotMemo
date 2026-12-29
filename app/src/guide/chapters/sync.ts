import { button, chapter, choose, click, dialog, field, like, look, off, pc, press, rest, role, scene, sidebar, type } from '../script'

const settings = role('navigation', '설정 분류')
const data = [click(button('설정', sidebar)), click(button('데이터', settings))]
const now = [...data, click(button('지금 맞추기')), rest(1200), press('Esc')]

export default chapter('sync', '두 컴퓨터 맞추기', [
  scene('두 컴퓨터가 함께 보는 폴더가 필요합니다. NAS나 공유 폴더, USB면 됩니다.', ...data, rest(500)),
  scene('‘함께 볼 폴더 고르기…’를 누르고 그 폴더를 고릅니다.', choose('shared'), click(button('함께 볼 폴더 고르기…')), rest(700)),
  scene('폴더를 확인하고 ‘맞추기’를 누릅니다.', click(button('맞추기', like(dialog('맞추기')))), rest(900)),
  scene('다른 컴퓨터에서도 같은 폴더를 고르고 ‘맞추기’를 누릅니다.',
    pc('home'), ...data, choose('shared'), click(button('함께 볼 폴더 고르기…')), rest(500), click(button('맞추기', like(dialog('맞추기')))), rest(900)),
  scene('사무실 컴퓨터의 기록이 노트북에도 나옵니다.', press('Esc'), click(button('모든 기록', sidebar)), rest(900)),
  scene('노트북에서 할 일을 적으면', off(click(button('오늘', sidebar))), click(field('할 일 추가')), type('내일 10시 시안 찾아오기'), press('Enter'), rest(500)),
  scene('잠시 뒤 사무실 컴퓨터에도 나옵니다.', off(...now, pc('office'), press('Esc'), click(button('오늘', sidebar)), ...now), look(role('region', '다가오는 일')), rest(1200)),
  scene('기록은 고른 폴더로만 오갑니다. 인터넷 서비스를 거치지 않습니다.', look(), ...data, rest(900))
])
