/** 한 언어로 켠 앱의 화면을 차례로 연다. 언어 시험과 화면 찍기가 함께 쓴다 */
import type { ElectronApplication, Page } from '@playwright/test'
import { allTexts } from '../../build/texts'
import type { Lang } from '../../src/shared/i18n/langs'

const texts = allTexts()
/** 화면에서 찾을 글. 키는 한국어 원문이다 */
export const sayer = (lang: Lang) => (key: string): string => (lang === 'ko' ? key.split('@@')[0]! : (texts[key]?.[lang] ?? `옮기지 않은 글: ${key}`))

/** 쓴 글이 모두 영어인 자료. 화면에 한글이 보이면 옮기지 않은 것이다. heads: 정한 것과 이슈를 적은 제목 */
export async function fill(page: Page, heads: readonly [string, string] = ['Decisions', 'Issues']): Promise<void> {
  await page.evaluate(async ([decided, issues]) => {
    const { entries, projects } = window.snotion
    const launch = await projects.create({ name: 'Product launch', color: '#4F6BED' })
    await projects.create({ name: 'Packaging', color: '#2E9E6B', parentId: launch.id })
    const day = (n: number): string => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
    await entries.create({ title: 'Launch schedule', entryDate: day(-1), startTime: '10:00', endTime: '11:00', projectId: launch.id, tags: ['work/launch'], content: `- The print shop needs five days.\n- [ ] Write the notice @Minh >${day(1)}\n- [x] Ask for quotes ✅ ${day(-1)} >${day(-1)}\n- [ ] Book photos 14:00 >${day(0)}\n- [ ] Weekly check >${day(-2)}\n` })
    await entries.create({ title: 'Box comparison', entryDate: day(0), projectId: launch.id, tags: ['compare'], content: '| Box | Price |\n| --- | --- |\n| A | 420 |\n| B | 460 |\n\nSee [[Launch schedule]].\n' })
    await entries.create({ title: 'Office move', entryDate: day(-9), tags: ['work/move'], content: '## To check\n\n- One meeting room only.\n' })
    await entries.create({ title: 'Price review', entryDate: day(0), startTime: '15:00', projectId: launch.id, tags: ['work/launch'], content: `## ${decided}\n\n- Three bundles instead of five.\n- Move the date to the 28th.\n\n## ${issues}\n\n- The old boxes are still in stock.\n\nPay with 4242-4242-4242-4242, call 010-0000-1234.\n` })
  }, heads)
}

/** 화면에 있는 글 전부: 보이는 글, 도움말, 접근성 이름, 칸의 값. skip은 뺄 자리다 */
export const textsIn = async (page: Page, skip = ''): Promise<string[]> =>
  (await page.evaluate((not) => {
    const out: string[] = [document.title]
    for (const el of document.querySelectorAll('*')) {
      if (el.closest(`style,script${not}`)) continue
      // 이어진 글 조각은 한 글로 본다
      let line = ''
      for (const c of [...el.childNodes, null]) {
        if (c instanceof Text) line += c.data
        else { out.push(line); line = '' }
      }
      for (const a of el.attributes) if (/^(aria-(label|description|roledescription|valuetext|placeholder)|title|placeholder|alt|label|data-(tip|placeholder|label|empty))$/.test(a.name)) out.push(a.value)
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) out.push(el.value)
    }
    return out
  }, skip)).map((t) => t.trim()).filter(Boolean)

const HANGUL = /[ㄱ-ㅎㅏ-ㅣ가-힣]/
/** 화면, 도움말, 접근성 이름에 남은 한글. 언어의 이름 '한국어'와, 한국어로만 적는 말을 보여 주는 설명서의 code는 뺀다 */
export const hangulIn = async (page: Page): Promise<string[]> => [...new Set(await textsIn(page, ',[role=dialog] code'))].filter((t) => HANGUL.test(t.replaceAll('한국어', '')))

/** 글이 칸 밖으로 넘치거나 잘린 단추와 이름표. 줄임표로 줄이는 칸은 뺀다 */
export const cutIn = (page: Page): Promise<string[]> =>
  page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, label, h1, h2, h3, [role=tab], [role=menuitem], [role=radio], [role=option], th')].flatMap((el) => {
    const css = getComputedStyle(el)
    if (!el.offsetWidth || css.textOverflow === 'ellipsis' || !(el.textContent ?? '').trim() || el.querySelector('svg:only-child')) return []
    const box = el.getBoundingClientRect()
    // 안에 든 단추의 여백은 빼고 글자의 자리만 본다
    const range = document.createRange()
    const inner = { left: Infinity, right: -Infinity }
    const split: string[] = []
    const words = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    while (words.nextNode()) {
      // 말줄임표로 줄여 보이는 글은 일부러 자른 것이다
      let up = words.currentNode.parentElement
      while (up && up !== el && getComputedStyle(up).textOverflow !== 'ellipsis') up = up.parentElement
      if (up !== el) continue
      // 띄어 쓰는 말의 낱말 가운데서 줄이 바뀌면 자리가 모자란 것이다
      for (const m of words.currentNode.textContent!.matchAll(/\p{Script=Latin}+/gu)) {
        range.setStart(words.currentNode, m.index); range.setEnd(words.currentNode, m.index + m[0].length)
        const at = [...range.getClientRects()].filter((r) => r.width)
        if (at.length > 1 && at.at(-1)!.top - at[0]!.top > 4) split.push(m[0])
      }
      range.selectNodeContents(words.currentNode)
      for (const r of range.getClientRects()) if (r.width) Object.assign(inner, { left: Math.min(inner.left, r.left), right: Math.max(inner.right, r.right) })
    }
    const wide = inner.right - box.right > 1.5 || box.left - inner.left > 1.5
    const out = box.right > innerWidth + 1 && !el.closest('[data-scroll], [style*=overflow]')
    // 창의 단추 줄이 길어지면 창 밖으로 밀려 잘린다
    const frame = el.closest('[role=dialog]')?.getBoundingClientRect()
    const lost = frame && (frame.left - box.left > 1 || box.right - frame.right > 1)
    return split.length ? [`${split.join(' ')} (split)`] : wide || out || lost ? [`${(el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 60)} (${Math.round(inner.right - inner.left)}/${Math.round(box.width)})`] : []
  }))

/** 그림 안의 글이 뒤에 그린 칸에 가리는 곳. 통계 지도의 요일처럼 자리가 정해진 글이다 */
export const coveredIn = (page: Page): Promise<string[]> =>
  page.evaluate(() => [...document.querySelectorAll<SVGTextElement>('svg text')].flatMap((el) => {
    const a = el.getBoundingClientRect()
    const over = [...el.parentElement!.querySelectorAll('rect')].some((r) => {
      const b = r.getBoundingClientRect()
      return el.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING && a.right - b.left > 1 && b.right > a.left && a.bottom - b.top > 4 && b.bottom - a.top > 4
    })
    return a.width && over ? [`${el.textContent} (covered)`] : []
  }))

/** 제목의 글자와 겹치거나 위아래로 2px 안에 맞닿은 단추. 좁은 카드에서 이름이 길어지면 옆에 놓은 단추에 가린다 */
export const bumpIn = (page: Page): Promise<string[]> =>
  page.evaluate(() => [...document.querySelectorAll<HTMLElement>('h1, h2, h3')].flatMap((el) => {
    if (!el.offsetWidth) return []
    const range = document.createRange()
    range.selectNodeContents(el)
    const rects = [...range.getClientRects()].filter((r) => r.width)
    // 줄 높이가 아니라 글자의 크기로 견준다
    const tall = Number.parseFloat(getComputedStyle(el).fontSize) / 2
    const hit = [...el.parentElement!.querySelectorAll('button')].find((b) => {
      const box = b.getBoundingClientRect()
      return !el.contains(b) && box.width && rects.some((r) => {
        const mid = (r.top + r.bottom) / 2
        return Math.min(r.right, box.right) - Math.max(r.left, box.left) > 1 && Math.min(mid + tall, box.bottom) - Math.max(mid - tall, box.top) > -2
      })
    })
    return hit ? [`${el.textContent} (under ${hit.textContent})`] : []
  }))

/** 화면을 여는 명령. 이름은 시험이 어디에서 멈췄는지 알리는 데 쓴다 */
export const PAGES = {
  home: 'go_home', calendar: 'go_calendar', tasks: 'go_tasks', decisions: 'go_decisions', report: 'report', recent: 'recent_access', trash: 'trash', graph: 'graph_view', tools: 'tools_page', stats: 'stats_dashboard'
} as const
/** 창으로 뜨는 것 */
const DIALOGS = ['new_project', 'new_from_template', 'templates', 'reminders', 'snapshots', 'backup', 'focus_timer', 'export', 'merge_entries', 'replace_all', 'carry_over', 'cheatsheet', 'shortcut_guide', 'whats_new'] as const
export const run = (app: ElectronApplication, id: string, arg?: string): Promise<void> =>
  app.evaluate(({ BrowserWindow }, c) => { BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.webContents.send('snotion:event', 'command', c) }, { id, arg })

/** 설정의 단추로 여는 창: 갈래와 단추의 이름 */
const INSIDE = [['company', '요약 보기'], ['about', '라이선스 보기'], ['editor', '스니펫 관리…']] as const

/** 앱 창의 화면, 기록, 설정의 갈래, 명령 팔레트를 차례로 열고 그때마다 seen을 부른다 */
export async function walk(app: ElectronApplication, page: Page, seen: (name: string) => Promise<void>): Promise<void> {
  for (const [name, id] of Object.entries(PAGES)) {
    await run(app, id)
    await page.waitForTimeout(350)
    await seen(name)
    // '최근 기록'은 찾는 창으로 뜬다. 닫지 않으면 뒤의 화면을 가린다
    if (name === 'recent') await page.keyboard.press('Escape')
    // 보고서와 정리는 종류마다 화면이 다르다
    if (name === 'report') {
      const kinds = page.getByRole('main').getByRole('radio')
      for (let i = 0; i < await kinds.count(); i++) {
        await kinds.nth(i).click()
        await page.waitForTimeout(450)
        await seen(`report-${i}`)
      }
    }
  }
  await run(app, 'command_palette')
  await page.getByRole('dialog').waitFor()
  await seen('palette')
  await page.keyboard.press('Escape')
  await run(app, 'open_entry', await page.evaluate(async () => (await window.snotion.entries.list()).find((x) => x.title === 'Launch schedule')!.id))
  await page.waitForTimeout(400)
  await seen('entry')
  await run(app, 'settings')
  const sections = page.getByRole('dialog').getByRole('navigation').getByRole('button')
  await sections.first().waitFor()
  for (let i = 0; i < await sections.count(); i++) {
    await sections.nth(i).click()
    await page.waitForTimeout(250)
    // 접어 둔 '자세한 설정'도 편다
    const more = page.getByRole('dialog').locator('button[aria-expanded="false"]:not([aria-haspopup])')
    for (let n = await more.count(); n > 0; n--) await more.first().click()
    await seen(`settings-${i}`)
  }
  await page.keyboard.press('Escape')
  const say = sayer((await page.evaluate(() => document.documentElement.lang)) as Lang)
  for (const [section, name] of INSIDE) {
    await run(app, 'settings', section)
    await page.getByRole('button', { name: say(name), exact: true }).click()
    await page.waitForTimeout(500)
    // 사내 요약은 앱의 파일을 점검한 뒤에 나온다
    if (name === '요약 보기') await page.getByRole('dialog').locator('[role=status]').waitFor({ state: 'detached', timeout: 15_000 })
    await seen(name)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(150)
    await page.keyboard.press('Escape')
  }
  for (const id of DIALOGS) {
    await run(app, id)
    // 집중 타이머처럼 창이 아닌 것도 있다
    await page.getByRole('dialog').first().waitFor({ timeout: 1000 }).catch(() => null)
    await page.waitForTimeout(250)
    await seen(id)
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').first().waitFor({ state: 'detached', timeout: 1000 }).catch(() => page.keyboard.press('Escape'))
  }
}
