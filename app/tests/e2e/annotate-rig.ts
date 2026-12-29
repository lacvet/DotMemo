/** 주석 화면 시험이 함께 쓰는 것: 지어낸 그림을 넣은 기록 하나를 만들고 그 그림을 연다 */
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Locator, type Page } from '@playwright/test'
import { launchApp } from './launch'

export interface Rig {
  app: ElectronApplication
  page: Page
  dir: string
  entry: string
  paper(): Locator
  dialog(): Locator
  /** 레이어 목록에 보이는 이름. 위에서 아래로 */
  names(): Promise<string[]>
  open(): Promise<void>
  save(): Promise<void>
  /** 그림의 점으로 적은 자리를 차례로 지나며 끈다 */
  drag(...points: readonly (readonly [number, number])[]): Promise<void>
  content(): Promise<string>
  files(folder: string): string[]
  pixel(file: string, x: number, y: number): Promise<number[]>
  /** 세로줄 하나의 점. 큰 그림을 여러 번 읽지 않는다 */
  column(file: string, x: number, from: number, to: number): Promise<number[][]>
  close(): Promise<void>
}
export async function annotateRig(width: number, height: number): Promise<Rig> {
  const dir = mkdtempSync(join(tmpdir(), 'snotion-annotate-'))
  const { app, page, errors } = await launchApp(dir)
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  const entry = await page.evaluate(async ([w, h]) => {
    const c = new OffscreenCanvas(w!, h!)
    const g = c.getContext('2d')!
    g.fillStyle = '#f0f4f8'
    g.fillRect(0, 0, w!, h!)
    g.fillStyle = '#5b6577'
    g.font = '16px sans-serif'
    for (let y = 40; y < h!; y += 40) g.fillText(`점검 ${y / 40}번째 줄`, 24, y)
    const png = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer())
    const e = await window.snotion.entries.create({ title: '화면 설명', content: '' })
    const a = await window.snotion.attachments.addBytes(e.id, png, '조회 화면.png', 'image/png')
    await window.snotion.entries.update(e.id, { content: `앞\n\n![조회 화면](<${a.ref}>)\n\n뒤` })
    return e.id
  }, [width, height])
  await app.evaluate(({ BrowserWindow }, arg) => {
    BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg })
  }, entry)
  const paper = (): Locator => page.getByRole('application', { name: '주석을 다는 그림' })
  const dialog = (): Locator => page.getByRole('dialog', { name: '그림에 주석 달기' })
  const rig: Rig = {
    app, page, dir, entry, paper, dialog,
    names: () => page.getByRole('region', { name: '레이어' }).locator('button[data-row]').allTextContents(),
    open: async () => {
      await page.locator('[data-body] .image img').first().click()
      await page.getByRole('toolbar', { name: '이미지' }).getByRole('button', { name: '주석' }).click()
      await expect(paper().locator('canvas').first()).toBeVisible()
    },
    save: async () => {
      await dialog().getByRole('button', { name: '저장' }).click()
      const ask = page.getByRole('button', { name: '지우고 저장' })
      await expect.poll(async () => (await ask.count()) > 0 || (await dialog().count()) === 0).toBe(true)
      if (await ask.count()) await ask.click()
      await expect(dialog()).toHaveCount(0, { timeout: 20_000 })
    },
    drag: async (first, ...rest) => {
      const [box, k] = await paper().locator('canvas').first().evaluate((c, w) => {
        const p = c.closest('[data-plain]')!.getBoundingClientRect()
        return [{ x: p.x, y: p.y }, p.width / w] as const
      }, width)
      await page.mouse.move(box.x + first![0] * k, box.y + first![1] * k)
      await page.mouse.down()
      for (const [x, y] of rest) await page.mouse.move(box.x + x * k, box.y + y * k, { steps: 6 })
      await page.mouse.up()
    },
    content: () => page.evaluate((e) => window.snotion.entries.get(e).then((x) => x!.content), entry),
    files: (folder) => {
      try {
        return readdirSync(join(dir, folder), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name))
      } catch {
        return []
      }
    },
    pixel: async (file, x, y) => (await rig.column(file, x, y, y + 1))[0]!,
    column: (file, x, from, to) => app.evaluate(({ nativeImage }, [f, x, from, to]) => {
      const strip = nativeImage.createFromPath(f).crop({ x, y: from, width: 1, height: to - from }).toBitmap()
      return Array.from({ length: to - from }, (_, i) => [...strip.subarray(i * 4, i * 4 + 3)].reverse())
    }, [file, x, from, to] as const),
    close: async () => {
      await app.close()
      rmSync(dir, { recursive: true, force: true })
      expect(errors).toEqual([])
    }
  }
  await rig.open()
  return rig
}
