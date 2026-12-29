/** 꾸며 낸 그림(data/files.ts의 SVG)을 그림 파일로 만든다. 앱에 든 Chromium이 그린다 */
import type { ElectronApplication } from '@playwright/test'

export async function draw(app: ElectronApplication, svg: string, [width, height]: readonly [number, number], type = 'image/png'): Promise<Buffer> {
  const base64 = await app.evaluate(async ({ BrowserWindow }, o) => {
    const w = new BrowserWindow({ show: false })
    try {
      await w.loadURL('about:blank')
      return await w.webContents.executeJavaScript(`(async () => {
        const img = new Image()
        img.src = ${JSON.stringify(`data:image/svg+xml,${encodeURIComponent(o.svg)}`)}
        await img.decode()
        const canvas = Object.assign(document.createElement('canvas'), { width: ${o.width}, height: ${o.height} })
        canvas.getContext('2d').drawImage(img, 0, 0, ${o.width}, ${o.height})
        return canvas.toDataURL('${o.type}', 0.7).split(',')[1]
      })()`) as string
    } finally { w.destroy() }
  }, { svg, width, height, type })
  return Buffer.from(base64, 'base64')
}
