/** 그림 속 글자: 진짜 모델로 읽고, 찾고, 맞은 줄을 본다. 읽는 창이 갇혀 있는지도 본다. 그림의 글은 지어낸 것이다 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { zstdDecompressSync } from 'node:zlib'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { Sqlite } from '../../src/main/db/sqlite'
import { launchApp } from './launch'

let dir: string
let files: string
let app: ElectronApplication
let page: Page
let errors: string[]
/** 앱 창 밖(읽는 창)의 콘솔에 나온 것과 바깥으로 낸 요청 */
let others: string[]
let requests: string[]
const SHOTS = process.env['SNOTION_SHOTS']

test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-ocr-'))
  files = mkdtempSync(join(tmpdir(), 'snotion-pics-'))
  ;({ app, page, errors } = await launchApp(dir))
  page.setDefaultTimeout(10_000)
  others = []
  requests = []
  app.on('window', (w) => w.on('console', (m) => others.push(`${m.type()} ${m.text()}`)))
  app.context().on('request', (r) => { if (/^https?:|^wss?:/.test(r.url())) requests.push(r.url()) })
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  expect(requests).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
  rmSync(files, { recursive: true, force: true })
})

/** 타입에 없는 Electron의 것 */
interface Probe { getLastWebPreferences(): { preload?: string; sandbox?: boolean } | null }
interface Drawing { width: number; height: number; size: number; lines: [string, number, number][] }
/** 앱 화면의 캔버스에 글을 그려 PNG 파일로 */
async function picture(name: string, drawing: Drawing): Promise<string> {
  const base64 = await page.evaluate(async ({ width, height, size, lines }) => {
    const canvas = new OffscreenCanvas(width, height)
    const g = canvas.getContext('2d')!
    g.fillStyle = 'white'
    g.fillRect(0, 0, width, height)
    g.fillStyle = 'black'
    g.font = `${size}px 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`
    for (const [text, x, y] of lines) g.fillText(text, x, y)
    const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())
    let out = ''
    for (const b of bytes) out += String.fromCharCode(b)
    return btoa(out)
  }, drawing)
  const file = join(files, name)
  writeFileSync(file, Buffer.from(base64, 'base64'))
  return file
}

async function attachAndRead(paths: string[]): Promise<void> {
  await page.evaluate(async (list) => {
    const entry = await window.snotion.entries.create({ title: '자재 입고 점검', content: '그림을 확인한다', entryDate: '2026-12-26' })
    await window.snotion.attachments.addFiles(entry.id, list)
    await window.snotion.search.readFiles()
  }, paths)
  await expect.poll(() => page.evaluate(() => window.snotion.search.fileState().then((s) => [s.images.total, s.images.left])), { timeout: 60_000 }).toEqual([paths.length, 0])
}

/** 색인에 적힌 파일마다의 상태와 그림의 글 */
function stored(): Record<string, { state: string; text: string }> {
  const db = new Sqlite(join(dir, 'SearchText', 'files.db'), { readOnly: true })
  try {
    const out: Record<string, { state: string; text: string }> = {}
    for (const f of db.all<{ id: number; ref: string; state: string }>('SELECT id, ref, state FROM files')) {
      const text = db.all<{ body: Uint8Array }>("SELECT body FROM parts WHERE file_id = ? AND place = 'picture' ORDER BY id", [f.id])
        .map((p) => (JSON.parse(zstdDecompressSync(p.body).toString()) as { t: string }).t).join('\n')
      out[f.ref.split('/').at(-1)!] = { state: f.state, text }
    }
    return out
  } finally {
    db.close()
  }
}
const tight = (text: string): string => text.replace(/\s+/g, '')

test('한국어 그림, 16px 한 줄, 긴 캡처를 읽고, 깨진 그림이 있어도 이어 간다. 일본어와 중국어도 읽는다', async () => {
  const korean = await picture('입고_화면.png', { width: 720, height: 300, size: 24, lines: [['하반기 자재 입고 점검표', 32, 56], ['육각 볼트 M8 수량 1,250개 확인', 32, 120], ['다음 점검은 12월 28일 오전 10시', 32, 184]] })
  const small = await picture('한_줄.png', { width: 320, height: 24, size: 16, lines: [['창고 위치는 삼층 오른쪽', 8, 18]] })
  const tall = await picture('긴_캡처.png', { width: 1000, height: 4000, size: 26, lines: [['처음 줄 납품 일정', 40, 60], ['가운데 줄 검수 결과', 40, 2000], ['마지막 줄 결재 요청', 40, 3960]] })
  const japanese = await picture('회의.png', { width: 640, height: 200, size: 28, lines: [['来週の打ち合わせは三階で行います', 24, 60], ['ご確認をお願いいたします', 24, 130]] })
  // 한국어 모델은 한자를 말없이 빼고 '118'만 자신 있게 읽는다. 그런 줄도 다시 읽어야 한다
  const mixed = await picture('섞임.png', { width: 640, height: 260, size: 26, lines: [['중국 지사 회신', 24, 50], ['请在下周之前提交报价单', 24, 120], ['库存数量 118', 24, 190]] })
  const broken = join(files, '깨진.png')
  writeFileSync(broken, 'this is not a picture')
  await attachAndRead([korean, small, tall, japanese, mixed, broken])

  const read = stored()
  expect(read['깨진.png']).toEqual({ state: 'broken', text: '' })
  for (const words of ['하반기자재입고점검표', '육각볼트M8수량1,250개확인', '다음점검은12월28일오전10시']) expect(tight(read['입고_화면.png']!.text)).toContain(words)
  expect(tight(read['한_줄.png']!.text)).toContain('창고위치는삼층오른쪽')
  for (const words of ['처음줄납품일정', '가운데줄검수결과', '마지막줄결재요청']) expect(tight(read['긴_캡처.png']!.text)).toContain(words)
  // 띠가 겹치는 곳의 줄을 두 번 세지 않는다
  expect(read['긴_캡처.png']!.text.split('\n')).toHaveLength(3)
  for (const words of ['来週の打ち合わせは三階で行います', 'ご確認をお願いいたします']) expect(tight(read['회의.png']!.text)).toContain(words)
  for (const words of ['중국지사회신', '请在下周之前提交报价单', '库存数量118']) expect(tight(read['섞임.png']!.text)).toContain(words)

  // 읽는 창: preload가 없고, 그 창만 교차 출처 격리이고, 주소는 그 창의 세션에만 있다
  const reading = app.windows().find((w) => w.url().startsWith('snotion-ocr:'))!
  expect(await reading.evaluate(() => [typeof (window as { snotion?: unknown }).snotion, typeof (globalThis as { require?: unknown }).require, crossOriginIsolated])).toEqual(['undefined', 'undefined', true])
  expect(await reading.evaluate(() => fetch('file:///etc/hosts').then(() => 'read', () => 'blocked'))).toBe('blocked')
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(false)
  const host = await app.evaluate(({ BrowserWindow, session }) => {
    const win = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().startsWith('snotion-ocr:'))!
    return {
      preload: (win.webContents as unknown as Probe).getLastWebPreferences()?.preload ?? null,
      sandbox: (win.webContents as unknown as Probe).getLastWebPreferences()?.sandbox,
      visible: win.isVisible(),
      inApp: session.defaultSession.protocol.isProtocolHandled('snotion-ocr'),
      inOwn: session.fromPartition('snotion-ocr').protocol.isProtocolHandled('snotion-ocr')
    }
  })
  expect(host).toEqual({ preload: null, sandbox: true, visible: false, inApp: false, inOwn: true })
  // 읽는 창의 콘솔에는 아무것도 없다. 일부러 막은 fetch와, 앱이 언어 때문에 켠 Blink 기능을 설치 전에만 알리는 Electron의 경고는 뺀다
  expect(others.filter((line) => !line.includes('file:///etc/hosts') && !line.includes('Electron Security Warning (enableBlinkFeatures)'))).toEqual([])
  const opened = await app.evaluate(async ({ BrowserWindow }) => {
    const win = new BrowserWindow({ show: false })
    try {
      await win.loadURL('snotion-ocr://app/ocr.html')
      return await win.webContents.executeJavaScript('typeof window.ocr')
    } catch {
      return 'failed'
    } finally {
      win.destroy()
    }
  })
  expect(opened).not.toBe('object')
})

test('그림에서 찾은 줄을 원본에 테두리로 보인다', async () => {
  const shotOf = await picture('재고_화면.png', { width: 640, height: 260, size: 22, lines: [['품목 11 재고 118', 40, 60], ['품목 12 단가 확인 필요', 40, 130], ['품목 13 재고 7', 40, 200]] })
  await attachAndRead([shotOf])
  await page.keyboard.press('ControlOrMeta+Shift+F')
  await page.keyboard.insertText('단가')
  const hit = page.getByRole('option').filter({ hasText: '재고_화면.png' })
  await expect(hit).toContainText('그림 속 글자')
  await hit.click()
  const peek = page.getByRole('dialog', { name: '재고_화면.png' })
  const img = peek.getByRole('img', { name: '재고_화면.png' })
  const mark = img.locator('xpath=following-sibling::i')
  await expect(mark).toHaveCount(1)
  // 테두리가 둘째 줄(세로 가운데)에 있고 그림 안에 있다
  const [outer, inner] = await Promise.all([img.boundingBox(), mark.boundingBox()])
  const middle = (inner!.y + inner!.height / 2 - outer!.y) / outer!.height
  expect(middle).toBeGreaterThan(0.35)
  expect(middle).toBeLessThan(0.6)
  expect(inner!.x).toBeGreaterThanOrEqual(outer!.x - 6)
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true })
    await page.screenshot({ path: join(SHOTS, '10-peek-picture.png') })
  }
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await page.keyboard.press('ControlOrMeta+,')
  const settings = page.getByRole('dialog', { name: '설정' })
  await settings.getByRole('button', { name: '데이터', exact: true }).click()
  await expect(settings.getByRole('radio', { name: '문서와 그림' })).toBeChecked()
  await expect(settings.getByText(/다 살펴봤습니다/)).toBeVisible()
  await settings.getByRole('radio', { name: '문서만' }).click()
  await expect(settings.getByRole('radio', { name: '문서만' })).toBeChecked()
  // 그림만 붙였으므로 읽을 문서가 없다고 한다. 다 살펴봤다고 하지 않는다
  await expect(settings.getByText('읽을 문서가 없습니다. 기록에 첨부하면 저절로 읽습니다.')).toBeVisible()
  await expect(settings.getByText(/다 살펴봤습니다/)).toHaveCount(0)
  if (SHOTS) await page.screenshot({ path: join(SHOTS, '11-settings-pictures.png') })
})
