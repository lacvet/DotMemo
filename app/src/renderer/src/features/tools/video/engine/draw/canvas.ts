/** 그래픽 카드가 없을 때의 합성기. 영상 장을 바로 그리면 장마다 그림이 메모리에 쌓이므로, 버퍼 하나에 옮겨 담아 돌려 쓴다 */
import type { Rect } from '../scene'
import { finish } from './finish'
import { haze, Scratch, shrink } from './haze'
import { type Pad, type Pen, penOf, pour } from './pad'
import type { Painter, Picture } from './painter'
import type { Shade } from './shade'
import { TURNS } from './turns'

/** 바꾸지 않는 것은 적지 않는다. 적은 수만큼 장마다 화면 크기의 버퍼가 더 든다 */
const filterOf = (c: Shade): string => [
  c.light !== 1 && `brightness(${c.light})`, c.contrast !== 1 && `contrast(${c.contrast})`, c.color !== 1 && `saturate(${c.color})`,
  c.gray > 0 && `grayscale(${c.gray})`, c.sepia > 0 && `sepia(${c.sepia})`
].filter(Boolean).join(' ') || 'none'
/** 줄이기만 하는 세 수를 곱할 색으로 */
const tintOf = (c: Shade): string | null => (c.warm.every((x) => x === 1) ? null : `rgb(${c.warm.map((x) => Math.round(x * 255)).join(' ')})`)

export function canvasPainter(canvas: OffscreenCanvas): Painter {
  const main = penOf(canvas, { alpha: false })
  const layers = [new OffscreenCanvas(1, 1), new OffscreenCanvas(1, 1)]
  const pens = layers.map((c) => penOf(c, { alpha: false }))
  const pads: Pad[] = []
  const scratch = new Scratch()
  /** 가리는 자리의 버퍼. 화면 전체를 다루는 것과 크기가 달라 따로 둔다 */
  const masks = new Scratch()
  let g = main

  return {
    name: '2d', canvas,
    async load(all) {
      for (const [i, p] of all.filter((x) => x.image instanceof VideoFrame).entries()) {
        pads[i] = await pour(p.image as VideoFrame, pads[i])
        p.image = pads[i].canvas
      }
    },
    into(layer) {
      if (layer === null) g = main
      else {
        const c = layers[layer]!
        if (c.width !== canvas.width) c.width = canvas.width
        if (c.height !== canvas.height) c.height = canvas.height
        g = pens[layer]!
      }
      g.fillStyle = '#000'
      g.fillRect(0, 0, canvas.width, canvas.height)
    },
    picture(p: Picture, at: Rect, shade: Shade | null, alpha: number, round = 0) {
      const tint = shade && tintOf(shade)
      let from: CanvasImageSource = p.image
      if (tint) {
        // 옅거나 투명한 데가 있는 그림도 그 그림에만 색이 입혀지게, 따로 입힌 뒤에 놓는다
        const [w, h] = [Math.max(1, Math.round(Math.min(at.w, p.w))), Math.max(1, Math.round(Math.min(at.h, p.h)))]
        const t = scratch.get(4, w, h)
        t.imageSmoothingQuality = 'medium'
        t.globalCompositeOperation = 'copy'
        t.filter = filterOf(shade)
        t.drawImage(from, 0, 0, w, h)
        t.filter = 'none'
        t.globalCompositeOperation = 'multiply'
        t.fillStyle = tint
        t.fillRect(0, 0, w, h)
        if (p.still) {
          t.globalCompositeOperation = 'destination-in'
          t.drawImage(p.image, 0, 0, w, h)
        }
        from = t.canvas
      }
      g.save()
      if (round) {
        g.beginPath()
        g.roundRect(at.x, at.y, at.w, at.h, round)
        g.clip()
      }
      g.globalAlpha = alpha
      if (shade && !tint) g.filter = filterOf(shade)
      g.imageSmoothingQuality = 'medium'
      g.drawImage(from, at.x, at.y, at.w, at.h)
      g.restore()
    },
    shadow(at, round, sigma, alpha) {
      // 상자는 화면 밖에 두고 그림자만 들어오게 한다. 옅게 나타나는 그림 아래로 검은 상자가 비치지 않는다
      const away = canvas.width * 2
      g.save()
      g.shadowColor = `rgb(0 0 0 / ${alpha})`
      g.shadowBlur = sigma * 2
      g.shadowOffsetX = away
      g.beginPath()
      g.roundRect(at.x - away, at.y, at.w, at.h, round)
      g.fillStyle = '#000'
      g.fill()
      g.restore()
    },
    finish: (f) => finish(g, f, scratch),
    fill(at, color, alpha = 1) {
      g.globalAlpha = alpha
      g.fillStyle = color
      g.fillRect(at.x, at.y, at.w, at.h)
      g.globalAlpha = 1
    },
    blur: (at, sigma) => haze(g, g.canvas, sigma, masks, '', at),
    mosaic(at, cell) {
      // 칸의 색은 그 안의 평균이다. 몇 점만 읽으면 글자의 획에 걸린 칸만 짙어져 모양이 남는다
      const cells = shrink(g.canvas, at, Math.max(1, Math.round(at.w / cell)), Math.max(1, Math.round(at.h / cell)), masks)
      g.save()
      g.imageSmoothingEnabled = false
      g.drawImage(cells, at.x, at.y, at.w, at.h)
      g.restore()
    },
    spot(at, radius, alpha) {
      g.save()
      g.beginPath()
      g.rect(0, 0, canvas.width, canvas.height)
      g.roundRect(at.x, at.y, at.w, at.h, radius)
      g.fillStyle = `rgb(12 12 24 / ${0.62 * alpha})`
      g.fill('evenodd')
      g.restore()
    },
    art(a, x, y, alpha, grow = 1) {
      g.globalAlpha = alpha
      if (grow === 1) g.drawImage(a, x, y)
      else g.drawImage(a, x + (a.width * (1 - grow)) / 2, y + (a.height * (1 - grow)) / 2, a.width * grow, a.height * grow)
      g.globalAlpha = 1
    },
    turn(kind, k) {
      g.save()
      TURNS[kind].draw(g, k, layers[0]!, layers[1]!)
      g.restore()
    },
    show() {},
    close() {
      pads.length = 0
      scratch.drop()
      masks.drop()
    }
  }
}
