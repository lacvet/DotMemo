/** 녹화한 것을 재생기로 되살려 실제 화면과 견준다. rrweb가 담지 못한 것이 있으면 찍을 때 알 수 있다 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, type ElectronApplication, type Page, type TestInfo } from '@playwright/test'
import type { Clip } from '../format'
import { bind } from './book'
import type { End } from './recorder'
import { SIZE } from './stage'

/**
 * color: 글자 가장자리의 농도 차이는 넘기고, 없는 글자나 다른 색은 잡는다.
 * pixels: 이보다 많이 다르면 멈춘다. 빈 화면도 2%쯤만 다르므로 비율로 정하지 않는다. 짧은 낱말 하나가 200 px쯤이다
 */
const LIMIT = { color: 0.45, pixels: 150 } as const
/** 녹음하는 동안의 물결은 쉬지 않고 흐른다. 담은 때와 찍은 때가 달라 견주지 않고 덮는다. 되살린 화면에서는 그림이다(wash.ts) */
const FLOWS = 'section[data-phase="live"] :is(canvas, img[data-guide-canvas])'

export class Verifier {
  private readonly ends: End[] = []
  constructor(private readonly info: TestInfo, private readonly id: string) {}
  private name(i: number): string { return `${this.id}-${String(i + 1).padStart(2, '0')}.png` }

  /** 장면이 끝난 때의 실제 화면을 남긴다 */
  async keep(scene: number, page: Page, end: End): Promise<void> {
    const file = this.info.snapshotPath(this.name(scene), { kind: 'screenshot' })
    mkdirSync(join(file, '..'), { recursive: true })
    writeFileSync(file, await page.screenshot({ scale: 'css', animations: 'disabled', mask: [page.locator(FLOWS)] }))
    // 진행 막대는 10 ms씩 움직인다. 다음 장면으로 넘어가지 않게 내린다
    this.ends[scene] = { ...end, at: Math.floor(end.at / 10) * 10 }
  }

  async compare(app: ElectronApplication, clip: Clip, shell: string, dir: string): Promise<void> {
    const file = join(dir, 'guide.html')
    writeFileSync(file, await bind([clip], shell))
    const opened = app.waitForEvent('window')
    await app.evaluate(({ BrowserWindow }, f) => void new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } }).loadFile(f), file)
    const page = await opened
    await page.setViewportSize({ width: SIZE[0], height: SIZE[1] })
    // 얹은 것과 확대를 빼고 녹화한 화면만 본다
    await page.addStyleTag({ content: `
      .stage { position: fixed !important; inset: 0; width: ${SIZE[0]}px !important; height: ${SIZE[1]}px; z-index: 9; border-radius: 0 !important }
      .stage > :not(.glass), .caret, .carry { display: none !important }
      .glass { transform: none !important }
      .stage.bare { background: #fff !important } .stage.bare .monitor:not(.alone) { visibility: hidden }` })
    for (const [i, { at, clip, alone }] of this.ends.entries()) {
      await page.getByRole('slider').evaluate((x: HTMLInputElement, v) => {
        x.value = String(v)
        x.dispatchEvent(new Event('input', { bubbles: true }))
      }, at)
      await page.evaluate((name) => {
        document.querySelector('.stage')!.classList.toggle('bare', !!name)
        for (const m of document.querySelectorAll<HTMLElement>('.monitor')) m.classList.toggle('alone', m.dataset['name'] === name)
      }, alone)
      await expect.soft(page, `장면 ${i + 1}이 실제 화면과 다릅니다`).toHaveScreenshot(this.name(i), {
        threshold: LIMIT.color, maxDiffPixels: LIMIT.pixels, timeout: 2000, mask: page.frames().map((f) => f.locator(FLOWS)), ...(clip && { clip: { x: clip[0], y: clip[1], width: clip[2], height: clip[3] } })
      })
    }
  }
}
