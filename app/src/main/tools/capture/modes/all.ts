/** 모든 모니터를 놓인 자리대로 한 장에 담는다. 모니터 사이의 빈 곳은 비친다 */
import { nativeImage } from 'electron'
import type { RawPicture } from '../../../../shared/tools/capture'
import { layout, paste } from '../geometry'
import type { Mode } from './types'

const resize = (p: RawPicture, width: number, height: number): RawPicture => {
  if (p.width === width && p.height === height) return p
  const image = nativeImage.createFromBitmap(Buffer.from(p.data.buffer, p.data.byteOffset, p.data.byteLength), { width: p.width, height: p.height })
  return { data: new Uint8Array(image.resize({ width, height, quality: 'best' }).toBitmap()), width, height }
}
export const all: Mode<'all'> = {
  async take(_, { here, monitors, picture }) {
    const { width, height, parts } = layout(monitors)
    const out: RawPicture = { data: new Uint8Array(width * height * 4), width, height }
    for (const { monitor, x, y, w, h } of parts) {
      paste(out, resize(await picture(monitor), w, h), x, y)
      // 큰 모니터가 여럿이면 한 번에 오래 멈춘다. 한 장마다 다른 일에 차례를 준다
      await new Promise((r) => setImmediate(r))
    }
    return {
      picture: out, monitor: here, clear: true,
      mark(m, p) {
        const at = parts.find((x) => x.monitor.id === m.id)
        return at ? { x: at.x + (p.x * at.w) / m.width, y: at.y + (p.y * at.h) / m.height, scale: at.w / m.bounds.width } : null
      }
    }
  }
}
