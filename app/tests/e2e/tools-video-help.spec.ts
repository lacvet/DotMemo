/** 동영상 편집의 '?'와 화면 안내, 도구 화면의 '간단/전문가'와 '바로 하기'에서 이어지는 길 */
import { basename } from 'node:path'
import { expect, type Locator, test } from '@playwright/test'
import { contrasts, THEMES } from './parts/contrast'
import { app, choose, editor, head, lay, look, openClip, page, S, start, state, videoTests, win } from './video-rig'

videoTests(true)
const offer = (): Locator => win.getByRole('group', { name: '화면 안내', exact: true })
const tour = (): Locator => win.getByRole('dialog', { name: /^화면 안내 / })
const sheet = (): Locator => win.getByRole('dialog', { name: '동영상 편집 단축키' })
const mode = (name: '간단' | '전문가'): Locator => win.getByRole('radio', { name, exact: true })
const done = (): Promise<string | undefined> => page.evaluate(() => window.snotion.settings.all().then((x) => x['v5_tours_done']))
const json = (): Promise<string> => state((x) => JSON.stringify(x.history!.now.project))
/** '바로 하기'로 열었을 때 다음에 할 일을 적은 띠 */
const next = (): Locator => win.getByRole('toolbar', { name: '바로 하기' })
const film = (): Locator => page.getByRole('article', { name: '영상', exact: true })
const openTools = (): Promise<void> => page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '도구', exact: true }).click()
const inside = (x: Locator): Promise<boolean> => x.evaluate((e) => {
  const b = e.getBoundingClientRect()
  return b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight
})
const size = (w: number, h: number): Promise<void> => app.evaluate(({ BrowserWindow }, [a, b]) => {
  BrowserWindow.getAllWindows().find((q) => q.webContents.getURL().includes('video/editor'))!.setSize(a!, b!)
}, [w, h])
/** '영상' 카드의 '바로 하기'에서 파일을 고른다 */
async function quick(name: string, path: string): Promise<void> {
  await choose(path)
  await film().getByRole('button', { name }).click()
  await page.getByRole('menuitem', { name: '파일 고르기…' }).click()
  await editor()
  await expect.poll(() => state((x) => x.history?.now.project.name), { timeout: 15_000 }).toBe(basename(path, '.mp4'))
  await expect(win.locator('canvas[data-drawn]')).toBeVisible({ timeout: 15_000 })
}

test('영상을 열면 한 번만 권하고, 두 모드에서 저마다 네 곳을 짚는다', async () => {
  await start()
  await expect(offer()).toHaveCount(0)
  await openClip(lay('clip'))
  await expect(offer().getByRole('status')).toContainText('처음이시면 네 곳만 짚어 드립니다')
  await look('video-help-offer')
  await offer().getByRole('button', { name: '보기' }).click()
  await expect.poll(done).toBe('video')
  const walk = async (name: string, second: string): Promise<void> => {
    for (const [i, title] of ['자르는 일은 모두 이 줄에서', second, '간단하게, 더 자세하게', '다 되면 여기서 만듭니다'].entries()) {
      await expect(tour()).toHaveAccessibleName(`화면 안내 ${i + 1}/4: ${title}`)
      // 말풍선은 화면 안에 있고 짚는 것을 가리지 않는다
      const clear = await win.evaluate(() => {
        const e = document.querySelector('[role="dialog"]')!
        const [tip, spot] = [e, e.previousElementSibling!].map((x) => x.getBoundingClientRect())
        const all = tip!.left >= 0 && tip!.top >= 0 && tip!.right <= innerWidth && tip!.bottom <= innerHeight
        return all && (tip!.right <= spot!.left || tip!.left >= spot!.right || tip!.bottom <= spot!.top || tip!.top >= spot!.bottom)
      })
      expect(clear, title).toBe(true)
      await look(`video-help-${name}-${i + 1}`)
      await win.keyboard.press('ArrowRight')
    }
    await expect(tour()).toHaveCount(0)
  }
  await walk('simple', '보고 있는 장면에 넣기')
  await mode('전문가').click()
  await expect(win.locator('[data-shelf]')).toBeVisible()
  await win.keyboard.press('Shift+Slash')
  await sheet().getByRole('button', { name: '화면 안내' }).click()
  await walk('expert', '넣을 것은 왼쪽에')
})
test("'?'로 표를 열면 재생이 멈추고, 전문가 모드에서만 듣는 글쇠에 그렇다고 적는다", async () => {
  await start()
  // 영상을 열기 전에도 표는 본다
  await win.keyboard.press('Shift+Slash')
  await expect(sheet().getByRole('button', { name: '화면 안내' })).toBeDisabled()
  await win.keyboard.press('Escape')
  await openClip(lay('clip'))
  await win.keyboard.press('Space')
  await expect.poll(() => state((x) => x.playing)).toBe(true)
  await win.keyboard.press('Shift+Slash')
  await expect(sheet()).toBeVisible()
  expect(await state((x) => x.playing)).toBe(false)
  await expect(sheet().getByRole('region')).toHaveCount(6)
  await expect(sheet().getByRole('textbox')).toHaveValue('')
  await look('video-help-keys')
  const expert = sheet().getByRole('term').filter({ hasText: '전문가' })
  await expect(expert).toHaveText([/구간 고르기/, /전환 넣기/, /효과와 모양만 붙이기/, /자막에서 찾아 바꾸기/, /줄 숨기기와 보이기/, /끝에 붙기/])
  await win.keyboard.type('나누기')
  await expect(sheet().getByRole('term')).toHaveText(['나누기'])
  // 표를 보는 동안 적은 글이 편집에 닿지 않는다
  const before = await json()
  await win.keyboard.press('Escape')
  await expect(sheet()).toHaveCount(0)
  expect(await json()).toBe(before)
})
test('권한 것을 두고 자르기 시작하면 접히고, 누른 것은 그대로 듣는다', async () => {
  await start()
  await openClip(lay('clip'))
  await expect(offer()).toBeVisible()
  await win.evaluate((t) => window.videoRig.screen.seek(t), S)
  await win.keyboard.press('s')
  await expect(offer()).toHaveCount(0)
  await expect.poll(() => state((x) => x.history!.now.project.tracks.find((t) => t.kind === 'main')!.clips.length)).toBe(2)
  await expect.poll(done).toBe('video')
})
test('떠 있는 편집 창은 도구 화면에서 고른 모드로 바뀌고, 만들던 것과 고른 것과 보던 자리는 그대로다', async () => {
  await start()
  await openClip(lay('clip'))
  await win.evaluate((t) => window.videoRig.screen.seek(t), S)
  await win.keyboard.press('2')
  const was = [await json(), await state((x) => x.sel), await head(), await state((x) => x.history!.past.length)]
  await openTools()
  const same = async (): Promise<void> => expect([await json(), await state((x) => x.sel), await head(), await state((x) => x.history!.past.length)]).toEqual(was)
  await film().getByRole('button', { name: /^전문가/ }).click()
  await expect(mode('전문가')).toBeChecked()
  await expect(win.getByRole('toolbar', { name: '넣을 것' })).toBeVisible()
  await same()
  await film().getByRole('button', { name: /^간단/ }).click()
  await expect(mode('간단')).toBeChecked()
  await expect(win.getByRole('toolbar', { name: '넣기' })).toBeVisible()
  await same()
  // 창은 하나뿐이고, 편집 창에서 고른 것도 다음에 그대로 쓴다
  expect(app.windows().filter((w) => w.url().includes('video/editor'))).toHaveLength(1)
  await mode('전문가').click()
  expect(await page.evaluate(() => localStorage.getItem('video-expert'))).toBe('1')
  // 되돌리기도 이어진다
  await win.keyboard.press('ControlOrMeta+z')
  expect(await state((x) => x.history!.past.length)).toBe(0)
})
test('바로 하기: 자막은 쓸 칸까지, 가리기는 처음부터 끝까지, 자르기는 고른 조각까지 켜진다', async () => {
  await openTools()
  const clips = (kind: string): Promise<{ at: number; long: number }[]> =>
    win.evaluate((k) => window.videoRig.state.getState().history!.now.project.tracks.flatMap((t) => t.clips).filter((c) => c.kind === k).map(({ at, long }) => ({ at, long })), kind)
  const long = (): Promise<number> => win.evaluate(() => window.videoRig.state.getState().history!.now.project.tracks.find((t) => t.kind === 'main')!.clips.reduce((n, c) => n + c.long, 0))
  await quick('녹화에 자막 넣기', lay('clip'))
  await expect(win.getByRole('textbox', { name: '글', exact: true })).toBeFocused()
  await win.keyboard.type('첫 자막')
  await win.keyboard.press('Enter')
  expect(await state((x) => x.history!.now.project.tracks.find((t) => t.kind === 'caption')!.clips.map((c) => ('text' in c ? c.text : '')))).toEqual(['첫 자막'])
  await look('video-quick-caption')
  // 하던 일이 있으면 안내를 권하지 않는다
  await expect(offer()).toHaveCount(0)

  // 떠 있는 창에 다른 영상이 와도 앞의 것은 저장되고 그 일이 켜진다
  await quick('화면 속 이름 가리기', lay('uneven'))
  await expect.poll(() => clips('hide')).toEqual([{ at: 0, long: await long() }])
  await expect(win.locator('[data-hold]').first()).toBeVisible()
  await expect(next()).toContainText('상자를 이름이 있는 자리로 끌어다 놓으세요')
  await look('video-quick-hide')
  // 옮기면 안내가 접히고, 되돌리기 두 번이면 넣은 것도 없어진다
  const mark = (await win.locator('[data-hold]').first().boundingBox())!
  await win.mouse.move(mark.x + mark.width / 2, mark.y + mark.height / 2)
  await win.mouse.down()
  await win.mouse.move(mark.x + mark.width / 2, mark.y + 20, { steps: 5 })
  await expect(next()).toHaveCount(0)
  await win.mouse.up()
  await expect.poll(() => state((x) => x.history!.past.length)).toBe(2)
  await expect(next()).toHaveCount(0)
  await win.keyboard.press('ControlOrMeta+z')
  await win.keyboard.press('ControlOrMeta+z')
  expect(await clips('hide')).toEqual([])

  await quick('앞뒤 잘라 내기', lay('clip', '다른 녹화.mp4'))
  await expect.poll(() => state((x) => x.sel === x.history!.now.project.tracks.find((t) => t.kind === 'main')!.clips[0]!.id)).toBe(true)
  await expect(next()).toContainText('양 끝을 끌어 앞뒤를 자르세요')
  // 막 끌어야 할 시간 줄을 덮는 것이 없다
  expect(await win.evaluate(() => {
    const b = document.querySelector('[data-clip]')!.getBoundingClientRect()
    return [b.left + 3, b.right - 3].map((x) => !!document.elementFromPoint(x, b.top + b.height / 2)?.closest('[data-clip]'))
  })).toEqual([true, true])
  await look('video-quick-trim')
  const whole = await long()
  // 고른 조각의 앞쪽 끝을 끌면 바로 잘린다
  const box = (await win.locator('[data-lane="main"] [data-clip], [data-clip]').first().boundingBox())!
  await win.mouse.move(box.x + 3, box.y + box.height / 2)
  await win.mouse.down()
  await win.mouse.move(box.x + box.width / 4, box.y + box.height / 2, { steps: 6 })
  await win.mouse.up()
  await expect.poll(long).toBeLessThan(whole)
  await expect(next()).toHaveCount(0)
})
test('바로 하기로 전문가 모드의 창을 열면 자막 판도 함께 열린다. 모르는 일이 오면 영상만 연다', async () => {
  await openTools()
  await page.evaluate(() => localStorage.setItem('video-expert', '1'))
  await quick('녹화에 자막 넣기', lay('clip'))
  await expect(win.locator('[data-shelf]').getByRole('region', { name: '자막' })).toBeVisible()
  await expect(win.getByRole('textbox', { name: '글', exact: true })).toBeFocused()
  await look('video-quick-caption-expert')
  await choose(lay('uneven'))
  await page.evaluate(() => window.snotion.works.pick('video', 'toString'))
  await expect.poll(() => state((x) => x.history?.now.project.name)).toBe('uneven')
  await expect.poll(() => state((x) => x.busy)).toBeNull()
  expect(await state((x) => [x.sel, x.history!.past.length])).toEqual([null, 0])
})
test('설정의 단축키 모음에서 동영상 편집의 것을 나누어 본다. 편집기의 작업자는 생기지 않는다', async () => {
  await page.keyboard.press('ControlOrMeta+Shift+P')
  await page.getByRole('dialog').getByRole('combobox').fill('>단축키')
  await page.getByRole('option', { name: '단축키' }).first().click()
  const d = page.getByRole('dialog', { name: '단축키 모음' })
  await d.getByRole('radio', { name: '동영상 편집' }).click()
  await expect(d.getByRole('term').filter({ hasText: '여기까지 앞을 잘라내기' })).toBeVisible()
  await expect(d.getByRole('term').filter({ hasText: '전문가' })).toHaveCount(6)
  await look('video-help-settings', page)
  await d.getByRole('textbox', { name: '단축키 찾기' }).fill('전환')
  await expect(d.getByRole('term')).toHaveText(['전환 넣기전문가'])
  expect(page.workers()).toHaveLength(0)
  await d.getByRole('radio', { name: '그림 편집' }).click()
  await d.getByRole('textbox', { name: '단축키 찾기' }).fill('')
  await expect(d.getByRole('term').filter({ hasText: '새 레이어' })).toBeVisible()
})
test('720px에서도 머리줄이 넘치지 않고, 말풍선과 표가 창 안에 있다', async () => {
  await start()
  await size(720, 560)
  await openClip(lay('clip', '아주 긴 이름을 가진 창고 안전 교육 영상 최종 확인본.mp4'))
  await expect.poll(() => win.evaluate(() => innerWidth)).toBeLessThanOrEqual(720)
  await expect(offer()).toBeVisible()
  expect(await inside(offer())).toBe(true)
  await look('video-help-720-offer')
  const fits = async (): Promise<void> => {
    const bar = await win.evaluate(() => {
      const h = document.querySelector('header')!
      const boxes = [...h.querySelectorAll('button, [role="radiogroup"]')].filter((e) => !e.closest('[role="group"]')).map((e) => e.getBoundingClientRect()).filter((b) => b.width)
      return { over: h.scrollWidth - h.clientWidth, right: Math.max(...boxes.map((b) => b.right)), left: Math.min(...boxes.map((b) => b.left)), wide: innerWidth }
    })
    expect(bar.over).toBe(0)
    expect(bar.right).toBeLessThanOrEqual(bar.wide)
    // 이름이 옆의 것과 겹치지 않는다
    const [m, n, e] = await win.evaluate(() => {
      const h = document.querySelector('header')!
      const at = (x: Element): [number, number] => { const b = x.getBoundingClientRect(); return [b.left, b.right] }
      return [at(h.querySelector('[role="radiogroup"]')!), at(h.querySelector('[role="status"]')!), at(h.lastElementChild!)]
    })
    expect(m![1]).toBeLessThanOrEqual(n![0])
    expect(n![1]).toBeLessThanOrEqual(e![0])
  }
  await fits()
  await offer().getByRole('button', { name: '보기' }).click()
  for (let i = 1; i <= 4; i++) {
    await expect(tour()).toHaveAccessibleName(new RegExp(`${i}/4`))
    expect(await inside(tour()), String(i)).toBe(true)
    await look(`video-help-720-${i}`)
    await win.keyboard.press('ArrowRight')
  }
  await mode('전문가').click()
  await expect(win.getByRole('toolbar', { name: '넣을 것' })).toBeVisible()
  await fits()
  await win.keyboard.press('Shift+Slash')
  await expect(sheet()).toBeVisible()
  expect(await inside(sheet())).toBe(true)
  await sheet().getByRole('button', { name: '화면 안내' }).click()
  for (let i = 1; i <= 4; i++) {
    await expect(tour()).toHaveAccessibleName(new RegExp(`${i}/4`))
    expect(await inside(tour()), `전문가 ${i}`).toBe(true)
    await look(`video-help-720-expert-${i}`)
    await win.keyboard.press('ArrowRight')
  }
  // '바로 하기'로 열었을 때의 띠도 두 모드에서 창 안에 있다
  await choose(lay('uneven'))
  await page.evaluate(() => window.snotion.works.pick('video', 'hide'))
  await expect(next()).toBeVisible()
  expect(await inside(next())).toBe(true)
  // 가릴 상자를 덮지 않는다. 속성 판도 접혀 있다
  const clear = async (): Promise<void> => {
    const [bar, box] = [(await next().boundingBox())!, (await win.locator('[data-hold]').first().boundingBox())!]
    expect(bar.y + bar.height).toBeLessThanOrEqual(box.y)
  }
  await clear()
  await expect(win.getByRole('button', { name: '고른 것의 속성' })).toHaveAttribute('aria-pressed', 'false')
  await look('video-quick-720-expert')
  await mode('간단').click()
  await expect(win.getByRole('toolbar', { name: '넣기' })).toBeVisible()
  expect(await inside(next())).toBe(true)
  await clear()
  await look('video-quick-720')
  await next().getByRole('button', { name: '알겠습니다' }).click()
  await expect(next()).toHaveCount(0)
})
test('마우스 없이 권한 것을 받고, 안내를 마치고, 모드를 바꾼다', async () => {
  await start()
  await openClip(lay('clip'))
  const yes = offer().getByRole('button', { name: '보기' })
  await expect(yes).toBeVisible()
  for (let i = 0; i < 60 && !(await yes.evaluate((e) => e === document.activeElement)); i++) await win.keyboard.press('Tab')
  await expect(yes).toBeFocused()
  await win.keyboard.press('Enter')
  for (let i = 1; i <= 4; i++) {
    await expect(tour()).toHaveAccessibleName(new RegExp(`${i}/4`))
    await tour().getByRole('button', { name: i < 4 ? '다음' : '마치기' }).press('Enter')
  }
  await expect(tour()).toHaveCount(0)
  for (let i = 0; i < 60 && !(await mode('간단').evaluate((e) => e === document.activeElement)); i++) await win.keyboard.press('Tab')
  await win.keyboard.press('ArrowRight')
  await expect(mode('전문가')).toBeFocused()
  await expect(win.getByRole('toolbar', { name: '넣을 것' })).toBeVisible()
})
test('모든 테마에서 말풍선, 단축키 표, 머리줄의 글자가 4.5:1 이상이다', async () => {
  test.setTimeout(120_000)
  await start()
  await openClip(lay('clip'))
  await expect(offer()).toBeVisible()
  const low = async (theme: string, what: string, within: string): Promise<void> => {
    const read = await contrasts(win, within)
    expect(read.length, `${theme} ${what}`).toBeGreaterThan(1)
    if (process.env['SNOTION_NUMBERS']) console.log(theme, what, read.slice(0, 2).map((x) => `${x.text} ${x.ratio}`).join(' | '))
    expect(read.filter((x) => x.ratio < 4.5), `${theme} ${what}`).toEqual([])
  }
  const paint = (theme: string): Promise<void> => win.evaluate((v) => { document.documentElement.dataset['theme'] = v }, theme)
  for (const theme of THEMES) {
    await paint(theme)
    await low(theme, '권하기', '[role="group"][aria-label="화면 안내"]')
    await low(theme, '모드', '[role="radiogroup"][aria-label="편집하는 방법"]')
  }
  await offer().getByRole('button', { name: '보기' }).click()
  for (const theme of THEMES) {
    await paint(theme)
    await low(theme, '안내', '[role="dialog"]')
    if (theme === 'dark') await look('video-help-dark-tour')
  }
  await win.keyboard.press('Escape')
  await win.keyboard.press('Shift+Slash')
  await expect(sheet()).toBeVisible()
  for (const theme of THEMES) {
    await paint(theme)
    await low(theme, '표', '[role="dialog"] section, [role="dialog"] header')
    if (theme === 'dark') await look('video-help-dark-keys')
  }
})
