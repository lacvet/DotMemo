/** 담아 둔 장을 그림 한 장으로 편다. 이어지지 않은 곳에는 띠를 넣어, 줄이 빠졌을 수 있음을 그림에서도 알게 한다 */
import { type Piece, ROWS } from './sheet'
import { tr } from '../../../../../../shared/i18n'

/** 띠의 높이와 색. 그림에 찍히는 것이라 앱의 테마를 따르지 않는다 */
const BAND = 32
const [PAPER, INK] = ['#fff4ce', '#6b4e00']

/** scale: 찍은 모니터의 배율. 띠의 글자가 그림의 글자와 비슷한 크기가 되게 한다 */
export async function join(pieces: readonly Piece[], width: number, scale: number): Promise<HTMLCanvasElement> {
  const band = Math.round(BAND * scale)
  const picture = document.createElement('canvas')
  picture.width = width
  picture.height = pieces.reduce((n, p) => n + p.height, 0) + band * (pieces.length - 1)
  const c = picture.getContext('2d', { alpha: false })!
  let y = 0
  for (const [i, { height, sheets }] of pieces.entries()) {
    if (i) {
      c.fillStyle = PAPER
      c.fillRect(0, y, width, band)
      c.fillStyle = INK
      c.font = `600 ${Math.round(13 * scale)}px ${getComputedStyle(document.documentElement).getPropertyValue('--font-ui') || 'sans-serif'}`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(tr('여기서 이어지지 않았습니다'), width / 2, y + band / 2, width - 8)
      y += band
    }
    for (const [n, blob] of sheets.entries()) {
      // 한 장씩 풀어 그리고 바로 놓아, 다 푼 그림이 두 벌 있지 않게 한다
      const image = await createImageBitmap(blob)
      const rows = Math.min(ROWS, height - n * ROWS)
      c.drawImage(image, 0, 0, width, rows, 0, y + n * ROWS, width, rows)
      image.close()
    }
    y += height
  }
  return picture
}
