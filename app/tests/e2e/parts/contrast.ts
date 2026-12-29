/** 글자마다 뒤에 실제로 깔린 색을 찍어 명암비를 잰다. 번진 바탕이나 겹친 색도 그대로 본다 */
import type { Page } from '@playwright/test'

export const THEMES = ['light', 'dark', 'colorful', 'dracula', 'github', 'nord', 'solarized-dark', 'notion-white', 'diamond-light', 'diamond-dark'] as const
export interface Read { text: string; ratio: number }
/** within 안의 보이는 글자를 모두 재어 낮은 것부터 준다 */
export async function contrasts(page: Page, within: string): Promise<Read[]> {
  const found = await page.evaluate((sel) => {
    const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!
    const rgb = (c: string): number[] => { g.clearRect(0, 0, 1, 1); g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data] }
    /** 굴리는 칸에서 잘려 보이지 않는 글자는 뺀다 */
    const seen = (e: Element, b: DOMRect): boolean => {
      for (let p = e.parentElement; p; p = p.parentElement) {
        if (getComputedStyle(p).overflowY === 'visible') continue
        const c = p.getBoundingClientRect()
        if (b.top < c.top || b.bottom > c.bottom) return false
      }
      return true
    }
    const out: { text: string; color: number[]; box: [number, number, number, number] }[] = []
    for (const root of document.querySelectorAll(sel)) {
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const e = n.parentElement!
        const text = n.textContent!.trim()
        if (!text || !e.checkVisibility()) continue
        const r = document.createRange()
        r.selectNodeContents(n)
        const b = r.getBoundingClientRect()
        if (b.width && b.top >= 0 && b.bottom <= innerHeight && seen(e, b)) out.push({ text, color: rgb(getComputedStyle(e).color), box: [b.left, b.top, b.width, b.height] })
      }
    }
    return out
  }, within)
  const style = await page.addStyleTag({ content: '* { color: transparent !important; caret-color: transparent !important } svg, img { visibility: hidden !important }' })
  const shot = (await page.screenshot({ animations: 'disabled' })).toString('base64')
  await style.evaluate((e) => (e as Element).remove())
  return page.evaluate(async ([list, png]) => {
    const image = Object.assign(new Image(), { src: `data:image/png;base64,${png}` })
    await image.decode()
    const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height })
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.drawImage(image, 0, 0)
    const k = image.width / innerWidth
    const lum = (p: ArrayLike<number>): number => {
      const [r, a, b] = [0, 1, 2].map((i) => { const v = p[i]! / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }) as [number, number, number]
      return 0.2126 * r + 0.7152 * a + 0.0722 * b
    }
    return list.map(({ text, color, box: [x, y, w, h] }) => {
      const { data } = g.getImageData(Math.round(x * k), Math.round(y * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)))
      const own = lum(color)
      let ratio = 21
      for (let i = 0; i < data.length; i += 4) {
        const back = lum(data.subarray(i, i + 3))
        ratio = Math.min(ratio, (Math.max(own, back) + 0.05) / (Math.min(own, back) + 0.05))
      }
      return { text, ratio: Math.round(ratio * 100) / 100 }
    }).toSorted((a, b) => a.ratio - b.ratio)
  }, [found, shot] as const)
}
