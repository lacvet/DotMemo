import { button, chapter, choose, click, css, drag, paste, press, rest, role, scene, sidebar, type } from '../script'

const image = css('[data-body] img')

export default chapter('files', '첨부와 그림', [
  scene('본문에서 `/이미지`를 고르고 그림 파일을 고릅니다.',
    click(css('[data-body] .ProseMirror > p:last-child')), type('/이미지'), choose('포장 상자 시안.png'), rest(400), press('Enter'), rest(500)),
  scene('그림의 오른쪽 손잡이를 끌면 크기가 바뀝니다.', drag(css('[data-body] .grip'), image, { drop: { x: 0.6 } })),
  scene('그림을 누르면 막대가 나옵니다. ‘가운데’를 눌러 가운데에 둡니다.', click(image), rest(300), click(button('가운데', role('toolbar', '이미지'))), rest(400)),
  scene('화면을 캡처했다면 [[Ctrl+V]]로 바로 붙입니다.', press('↓'), press('Enter'), paste('견적 비교.png'), rest(500)),
  scene('`/파일`은 엑셀이나 PDF 같은 파일을 붙입니다.', press('↓'), press('Enter'), type('/파일'), choose('인쇄 견적서.csv'), rest(400), press('Enter'), rest(500)),
  scene('‘정보 패널’의 ‘첨부 파일’에서 붙인 파일을 모아 봅니다.', click(button('정보 패널')), click(button('첨부 파일')), rest(600)),
  scene('탐색기의 파일을 여기나 본문에 끌어 놓아도 붙습니다.', rest(500)),
  scene('사이드바 아래의 ‘파일’에는 모든 기록의 파일이 모입니다.', click(button('정한 것, 파일, 통계', sidebar)), click(role('menuitem', '파일')), rest(700)),
  scene('누르면 앱 안에서 바로 봅니다. ‘다음 파일’이나 [[→]]로 넘깁니다.', click(button('인쇄 견적서.csv 미리보기')), rest(1200), click(button('다음 파일')), rest(1200))
], { before: [click(button('모든 기록', sidebar)), click(button('인쇄 견적서 검토'))] })
