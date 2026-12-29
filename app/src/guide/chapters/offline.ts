import { button, chapter, click, dialog, field, like, point, rest, role, scene, sidebar, type, words } from '../script'

const settings = role('navigation', '설정 분류')
const seal = dialog('암호 걸고 백업')

export default chapter('offline', '네트워크가 막힌 회사에서 쓰기', [
  scene('이름에 `portable`이 있는 파일은 설치하지 않고 두 번 눌러 바로 씁니다.', click(button('설정', sidebar)), click(button('정보', settings)), point(like(words('· 무설치'))), rest(500)),
  scene('DotMemo는 스스로 인터넷에 연결하지 않습니다. 계정도 만들지 않습니다.', point(words('인터넷 연결')), rest(900)),
  scene('‘사내 모드’를 켜면 바깥 주소를 눌러도 브라우저가 열리지 않습니다.', click(button('사내 모드', settings)), click(role('switch', '사내 모드')), rest(900)),
  scene('회사의 AI 서버는 설정의 ‘AI’에서 이을 때만, 시키는 동안에만 연결합니다.', click(button('AI', settings)), point(like(field('주소'))), rest(700)),
  scene('기록은 이 컴퓨터의 ‘데이터 폴더’에만 저장됩니다.', click(button('데이터', settings)), point(like(words('AppData'))), rest(700)),
  scene('자리를 비울 때가 걱정되면 ‘보안’에서 앱을 잠급니다.', click(button('보안', settings)), point(button('잠금 켜기')), rest(500)),
  scene('다른 컴퓨터로 옮길 때는 ‘암호 걸고 백업…’으로 파일 하나를 만듭니다.',
    click(button('백업', settings)), click(button('백업 목록과 복원…')), click(button('암호 걸고 백업…')), type('봄에 옮길 자료'), rest(500)),
  scene('이 설명서도 인터넷 없이 열립니다. ‘파일로 저장…’으로 동료에게 보내세요.',
    click(button('닫기', seal)), click(button('설정', sidebar)), click(button('정보', settings)), point(button('파일로 저장…')), rest(700))
])
