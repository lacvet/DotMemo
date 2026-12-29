// 도구마다 아이콘이 있다: build/tools/<id>.svg(앱 안). 따로 켜는 도구에는 <id>.ico(윈도우의 바로가기와 작업 표시줄)도 있다
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { TOOLS } from '../../../src/shared/tools/registry'

const read = (name: string): Buffer => readFileSync(new URL(`../../../build/tools/${name}`, import.meta.url))
const ids = [...new Set([...TOOLS.map((t) => t.id), 'capture', 'record', 'paint', 'video'])]

describe.each(ids)('도구 아이콘 %s', (id) => {
  it('SVG는 바깥 파일을 부르지 않고, 이름이 다른 아이콘과 겹치지 않는다', () => {
    const svg = read(`${id}.svg`).toString('utf8')
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 1024 1024">/)
    expect(svg.replace('http://www.w3.org/2000/svg', '')).not.toMatch(/https?:|href=/)
    for (const [, name] of svg.matchAll(/ id="([^"]+)"/g)) expect(name!.startsWith(id)).toBe(true)
  })
  it.runIf(TOOLS.find((t) => t.id === id)?.alone)('ICO에는 윈도우가 쓰는 크기가 모두 있다', () => {
    const ico = read(`${id}.ico`)
    const n = ico.readUInt16LE(4)
    expect(Array.from({ length: n }, (_, i) => ico[6 + 16 * i] || 256)).toEqual([16, 20, 24, 32, 40, 48, 64, 128, 256])
    for (let i = 0; i < n; i++) {
      const [size, at] = [ico.readUInt32LE(6 + 16 * i + 8), ico.readUInt32LE(6 + 16 * i + 12)]
      const png = ico.subarray(at, at + size)
      expect([png.toString('latin1', 1, 4), png.readUInt32BE(16)]).toEqual(['PNG', ico[6 + 16 * i] || 256])
    }
  })
})
