/** README의 화면 그림을 찍는다. 임시 폴더에 지어낸 자료를 넣고, 언어마다 밝은 화면 일곱과 어두운 화면 하나를 남긴다 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import type { SNotionBridge } from '../../shared/api'
import { LANG_KEY } from '../../shared/i18n/langs'
import { addDays, localDate } from '../../shared/text'
import { hangulIn, sayer } from '../../../tests/e2e/language-walk'
import { launchApp } from '../../../tests/e2e/launch'
import { WORDS } from './words'

declare const window: Window & { snotion: SNotionBridge }
const OUT = resolve(import.meta.dirname, '../../../../Docs/readme')
const today = localDate()
const day = (n: number): string => addDays(today, n)

async function seed(page: Page, lang: keyof typeof WORDS): Promise<void> {
  const w = WORDS[lang]
  const notes = w.notes.map((n) => ({ ...n, date: day(n.at), content: n.body(day) }))
  await page.evaluate(async (x) => {
    const { entries, projects, views } = window.snotion
    const made = []
    for (const [i, name] of x.projects.entries()) made.push(await projects.create({ name, color: ['#4F6BED', '#D9822B', '#B5479E'][i]! }))
    for (const n of x.notes) {
      await entries.create({ title: n.title, content: n.content, entryDate: n.date, projectId: made[n.project]!.id, ...(n.tags && { tags: n.tags }),
        ...(n.time && { startTime: n.time[0], endTime: n.time[1] }), ...(n.status && { status: n.status as never }) })
    }
    const diary = await entries.journal(x.today, true)
    await entries.update(diary!.id, { content: x.journal } as never)
    await views.save({ id: 'readme-span', scope: 'span', type: 'list', sortOrder: 0, name: x.trip, config: { span: { from: x.from, to: x.to, color: '#06B6D4', memo: '' } } } as never)
    await views.save({ id: `v5-leave:${x.off}`, scope: 'leave', type: 'list', sortOrder: 0, name: '', config: { leave: { date: x.off, kind: 'am' } } } as never)
  }, { projects: w.projects, trip: w.trip, today, journal: w.journal(day), from: day(-13), to: day(-11), off: day(-6), notes: notes.map(({ body: _, ...n }) => n) })
}

const LINE = { en: 'Your work log, on your own computer', ko: '내 컴퓨터에만 남는 업무 기록' }
/** 맨 위의 그림: 아이콘과 이름, 밝은 창과 어두운 창 */
async function banner(page: Page, lang: keyof typeof WORDS, picture: (name: string) => string): Promise<void> {
  const icon = readFileSync(resolve(import.meta.dirname, '../../../build/icon.png')).toString('base64')
  const data = await page.evaluate(async ([line, mark, light, dark]) => {
    const load = async (src: string): Promise<HTMLImageElement> => { const i = new Image(); i.src = src; await i.decode(); return i }
    const [a, b, c] = await Promise.all([load(`data:image/png;base64,${mark}`), load(`data:image/webp;base64,${light}`), load(`data:image/webp;base64,${dark}`)])
    const k = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 })
    const g = k.getContext('2d')!
    g.imageSmoothingQuality = 'high'
    g.beginPath(); g.roundRect(0, 0, 1920, 1080, 44); g.clip()
    const sky = g.createLinearGradient(0, 0, 1920, 1080)
    for (const [at, color] of [[0, '#ffe3c2'], [0.35, '#ffc2c4'], [0.7, '#dcb8f6'], [1, '#b7b4ff']] as const) sky.addColorStop(at, color)
    g.fillStyle = sky; g.fillRect(0, 0, 1920, 1080)
    const frame = (img: HTMLImageElement, x: number, y: number, w: number): void => {
      const h = (w * 10) / 16
      g.save(); g.shadowColor = 'rgba(70, 20, 80, .34)'; g.shadowBlur = 70; g.shadowOffsetY = 26; g.fillStyle = '#fff'
      g.beginPath(); g.roundRect(x, y, w, h, 18); g.fill(); g.restore()
      g.save(); g.beginPath(); g.roundRect(x, y, w, h, 18); g.clip(); g.drawImage(img, x, y, w, h); g.restore()
    }
    frame(c, 830, 250, 1240); frame(b, 90, 330, 1300)
    g.drawImage(a, 70, 48, 236, 236)
    g.fillStyle = '#2b1230'; g.textBaseline = 'alphabetic'
    g.font = '700 104px "IBM Plex Sans KR", "IBM Plex Sans", sans-serif'; g.fillText('DotMemo', 312, 172)
    g.font = '500 42px "IBM Plex Sans KR", "IBM Plex Sans", sans-serif'; g.fillStyle = '#5a3560'; g.fillText(line!, 316, 238)
    return k.toDataURL('image/webp', 0.9).split(',')[1]!
  }, [LINE[lang], icon, picture('today'), picture('plan-dark')])
  writeFileSync(join(OUT, `${lang}-hero.webp`), Buffer.from(data, 'base64'))
}

for (const lang of ['en', 'ko'] as const) {
  test(lang, async () => {
    mkdirSync(OUT, { recursive: true })
    const dir = mkdtempSync(join(tmpdir(), 'dotmemo-readme-'))
    test.setTimeout(60_000)
    const { app, page } = await launchApp(dir, ['--force-device-scale-factor=2'])
    const say = sayer(lang)
    page.setDefaultTimeout(6000)
    try {
      await page.waitForLoadState('domcontentloaded')
      await page.evaluate((s) => window.snotion.settings.setMany(s), { [LANG_KEY]: lang, theme: 'DiamondLight' })
      await seed(page, lang)
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1280, 800))
      await page.reload()
      const side = page.getByRole('navigation', { name: say('사이드바') })
      const go = async (name: string): Promise<void> => { await side.getByRole('button', { name: new RegExp(`^${say(name)}( \\d+)?$`) }).first().click() }
      const shot = async (name: string): Promise<void> => {
        await page.mouse.move(640, 799)
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(700)
        if (lang === 'en') expect(await hangulIn(page), name).toEqual([])
        const png = (await page.screenshot()).toString('base64')
        const webp = await page.evaluate(async (b) => {
          const img = new Image()
          img.src = `data:image/png;base64,${b}`
          await img.decode()
          const c = Object.assign(document.createElement('canvas'), { width: 1600, height: 1000 })
          const g = c.getContext('2d')!
          g.imageSmoothingQuality = 'high'
          g.drawImage(img, 0, 0, 1600, 1000)
          // 창 단추는 운영체제가 그려 화면 그림에 없다. 그 자리에 덧그린다
          for (const [i, color] of ['#ff5f57', '#febc2e', '#28c840'].entries()) {
            g.fillStyle = color
            g.beginPath()
            g.arc(27 + i * 25, 25, 7.5, 0, Math.PI * 2)
            g.fill()
          }
          return c.toDataURL('image/webp', 0.9).split(',')[1]!
        }, png)
        writeFileSync(join(OUT, `${lang}-${name}.webp`), Buffer.from(webp, 'base64'))
      }
      await go('오늘')
      await shot('today')
      await go('달력')
      await shot('calendar')
      await go('보고서')
      await shot('report')
      await go('도구')
      await shot('tools')
      await go('모든 기록')
      await page.getByText(WORDS[lang].notes[0]!.title, { exact: true }).last().click()
      await page.locator('.prose').first().waitFor()
      await shot('write')
      await go('모든 기록')
      await page.getByRole('main').getByRole('button', { name: say('보기 설정') }).click()
      await page.getByRole('group', { name: say('보기 종류') }).getByRole('button', { name: say('보드') }).click()
      await page.keyboard.press('Escape')
      // 닫힌 칸이 단추로 초점을 돌려준 뒤에 지워야 테두리가 남지 않는다
      await page.waitForTimeout(400)
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
      await shot('board')
      await page.evaluate(() => window.snotion.settings.set('theme', 'DiamondDark'))
      await go('오늘')
      await page.getByText(say('계획표'), { exact: true }).first().click()
      await shot('plan-dark')
      await banner(page, lang, (n) => readFileSync(join(OUT, `${lang}-${n}.webp`)).toString('base64'))
    } finally {
      await app.close()
      rmSync(dir, { recursive: true, force: true })
    }
  })
}
