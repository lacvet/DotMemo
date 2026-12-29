import { button, chapter, choose, click, css, drag, like, look, off, paste, press, rest, role, scene, sidebar, until, windowOf } from '../script'

const image = css('[data-body] .image img')
const paper = css('[data-ring]')
const tools = role('toolbar', '도구')
const tone = role('dialog', '문서 또렷하게')
const cut = role('slider', '앞뒤를 가르는 자리')
/** 사진에서 납품 확인서의 모서리가 있는 자리(px) */
const corner = (name: string, dx: number, dy: number) => drag(button(`${name} 점`), paper, { drop: { dx, dy } })

export default chapter('paint', '그림 편집', [
  scene('그림을 누르고 ‘그림 편집’을 고르면 따로 뜨는 창에서 엽니다.',
    click(image), rest(300), click(button('그림 편집', role('toolbar', '이미지'))), windowOf('그림 편집'), rest(400)),
  scene('‘원근 바로잡기’를 누르고 네 점을 종이의 모서리에 맞춥니다.',
    click(button('원근 바로잡기')), rest(300),
    corner('왼쪽 위', 199, 83), corner('오른쪽 위', 565, 127),
    off(corner('오른쪽 아래', 510, 401), corner('왼쪽 아래', 144, 357)), rest(500)),
  scene('‘바로잡기’로 펴고, 그늘진 종이는 ‘문서 또렷하게’로 희게 합니다.',
    click(button('바로잡기')), until(button('문서 또렷하게')), rest(200), click(button('문서 또렷하게')), rest(200)),
  scene('가운데 선을 끌어 앞뒤를 견주어 보고 ‘적용’을 누릅니다.',
    drag(cut, paper, { drop: { x: 0.3, y: 0.5 } }), rest(400), click(button('적용', tone)), rest(400)),
  scene('‘도형’으로 볼 곳을 두릅니다. 저장한 뒤에도 다시 고칠 수 있습니다.',
    click(button('도형', tools)), drag(paper, paper, { spot: { x: 0.15, y: 0.312 }, drop: { x: 0.62, y: 0.392 } })),
  scene('저장하면 본문의 그림이 바뀝니다. 원래 그림은 첨부에 남습니다.',
    press('Ctrl+S'), until(button('기록 열기')), rest(300), windowOf('DotMemo'), look(image), rest(400), look(), windowOf('그림 편집')),
  scene('다른 그림을 열고 ‘배경 지우기’를 누르면 지울 곳이 먼저 보입니다.',
    choose('포장 상자 시안.png'), click(button('그림 열기')), click(like(role('menuitem', '파일 열기…'))), rest(500),
    click(button('배경 지우기')), rest(600)),
  scene('‘지우기’를 누르고, 기록에 붙이거나 파일로 저장합니다.',
    click(button('지우기')), rest(500), click(button('다른 저장 방법')), look(like(role('menuitem', '파일로 저장'))), rest(500), press('Esc'))
], {
  before: [
    click(button('모든 기록', sidebar)), click(button('인쇄 견적서 검토')), click(css('[data-body] .ProseMirror > p:last-child')), paste('납품 확인서.png'), rest(500)
  ]
})
