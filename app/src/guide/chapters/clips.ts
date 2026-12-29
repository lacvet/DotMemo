import { button, chapter, click, copy, css, like, point, press, rest, role, scene, sidebar, type, windowOf } from '../script'

const panel = role('dialog', '클립보드 모음')
const row = (text: string): ReturnType<typeof like> => like(role('option', text, panel))
const open = [press('Ctrl+Shift+P'), type('클립보드 모음'), rest(300), press('Enter'), windowOf('클립보드 모음')]

export default chapter('clips', '클립보드 모음', [
  scene('명령 창([[Ctrl+Shift+P]])에서 ‘클립보드 모음’을 엽니다. 처음에는 꺼져 있습니다.', ...open, rest(1500)),
  scene('무엇을 모으고 무엇을 거르는지 읽고 ‘켜기’를 누릅니다.', click(button('켜기', panel)), rest(900)),
  scene('다른 프로그램에서 복사하면 여기에 쌓입니다.',
    copy('거래처 납품 일정: 3월 12일 오전'), rest(500), copy('품목\t수량\t단가\n상자 A\t200\t1,100\n상자 B\t150\t1,350'), rest(500),
    copy('견적 검토 부탁드립니다. 회신은 금요일까지입니다.'), rest(900)),
  scene('적은 말로 바로 찾습니다.', type('납품'), rest(900), press('Esc')),
  scene('기록에 붙일 것을 고르고 [[Ctrl+N]]을 누릅니다. 표는 표로 붙습니다.',
    click(row('품목')), press('Ctrl+N'), rest(1200)),
  scene('‘새 기록’을 고르면 새 기록이 되어 들어갑니다. 창은 닫힙니다.', click(like(role('option', '새 기록'))), windowOf('DotMemo'), rest(1200))
], { before: [click(button('모든 기록', sidebar))] })
