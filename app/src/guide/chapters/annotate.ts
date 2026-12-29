import { button, chapter, click, css, dialog, drag, look, paste, press, rest, role, scene, sidebar } from '../script'

const image = css('[data-body] .image img')
const annotate = dialog('그림에 주석 달기')
const paper = css('canvas', role('application', '주석을 다는 그림'))
const ruler = role('slider', '눈금자')
const tool = (name: string) => button(name, role('toolbar', '주석 도구', annotate))
const layers = role('region', '레이어', annotate)

export default chapter('annotate', '그림 꾸미기와 레이어', [
  scene('그림을 누르고 ‘주석’을 고르면 그림 위에 표시할 수 있습니다.',
    click(image), rest(300), click(button('주석', role('toolbar', '이미지'))), rest(400)),
  scene('‘가리기’로 전화번호를 덮습니다. 저장한 그림에는 남지 않습니다.',
    click(tool('가리기')), drag(paper, paper, { spot: { x: 0.262, y: 0.455 }, drop: { x: 0.4, y: 0.508 } })),
  scene('‘눈금자’를 놓으면 ‘형광펜’이 그 선을 따라 그어집니다.',
    click(tool('눈금자')), drag(ruler, paper, { spot: { x: 0.5, y: 0.5 }, drop: { x: 0.42, y: 0.737 } }),
    click(tool('형광펜')), drag(paper, paper, { spot: { x: 0.17, y: 0.64 }, drop: { x: 0.345, y: 0.648 } })),
  scene('눈금자를 치우고 ‘화살표’와 ‘번호’로 볼 곳을 짚습니다.',
    click(tool('눈금자')), click(tool('화살표')), drag(paper, paper, { spot: { x: 0.62, y: 0.79 }, drop: { x: 0.515, y: 0.69 } }),
    click(tool('번호')), click(paper, { x: 0.645, y: 0.81 }), rest(300)),
  scene('그린 것은 ‘레이어’에 쌓입니다. 숨기거나 끌어서 차례를 바꿉니다.',
    look(layers), click(button('화살표 숨기기', layers)), rest(500), click(button('화살표 숨기기', layers)), rest(200), look()),
  scene('‘테두리와 여백’에서 그림자와 배경색을 더합니다.',
    click(button('테두리와 여백', annotate)), rest(300), click(role('switch', '그림자')), click(button('보통', role('group', '여백'))), rest(500), press('Esc')),
  scene('‘저장’을 누르면 알려 준 뒤 원래 그림을 지우고 바꿉니다.',
    click(button('저장', annotate)), rest(900), click(button('지우고 저장')), rest(300), look(image), rest(500), look())
], {
  before: [
    click(button('모든 기록', sidebar)), click(button('인쇄 견적서 검토')), click(css('[data-body] .ProseMirror > p:last-child')), paste('주문 확인 화면.png')
  ]
})
