/** 편집 창의 '?': 단축키 표, 화면 안내를 한 번 권하기, 설정의 단축키 모음 */
import { expect, type Locator, test } from '@playwright/test'
import { app, closeEditor, create, look, openEditor, page, paintTests, w } from './paint-rig'
import { contrasts, THEMES } from './parts/contrast'

paintTests([], true, true)
const offer = (): Locator => w.getByRole('group', { name: '화면 안내', exact: true })
const tour = (): Locator => w.getByRole('dialog', { name: /^화면 안내 / })
const sheet = (): Locator => w.getByRole('dialog', { name: '그림 편집 단축키' })
const help = (): Locator => w.getByRole('button', { name: '단축키와 화면 안내' })
const done = (): Promise<string | undefined> => page.evaluate(() => window.snotion.settings.all().then((x) => x['v5_tours_done']))
const tool = (): Promise<string> => w.evaluate(() => window.paintRig.state.getState().tool)

test('그림을 열면 한 번만 권하고, 보기를 누르면 네 곳을 짚는다', async () => {
  await expect(offer()).toHaveCount(0)
  await create(900, 600)
  await expect(offer().getByRole('status')).toContainText('처음이시면 네 곳만 짚어 드립니다')
  await look('help-offer')
  await offer().getByRole('button', { name: '보기' }).click()
  await expect(offer()).toHaveCount(0)
  await expect.poll(done).toBe('paint')
  const titles = ['할 일이 정해졌으면 여기서', '도구는 왼쪽, 굵기는 위', '레이어는 겹쳐 놓은 종이', '다 되면 여기서 남깁니다']
  for (const [i, title] of titles.entries()) {
    await expect(tour()).toHaveAccessibleName(`화면 안내 ${i + 1}/4: ${title}`)
    // 말풍선은 화면 안에 있고 짚는 것을 가리지 않는다
    const clear = await w.evaluate(() => {
      const e = document.querySelector('[role="dialog"]')!
      const [tip, spot] = [e, e.previousElementSibling!].map((x) => x.getBoundingClientRect())
      const inside = tip!.left >= 0 && tip!.top >= 0 && tip!.right <= innerWidth && tip!.bottom <= innerHeight
      return inside && (tip!.right <= spot!.left || tip!.left >= spot!.right || tip!.bottom <= spot!.top || tip!.top >= spot!.bottom)
    })
    expect(clear, title).toBe(true)
    await look(`help-tour-${i + 1}`)
    await w.keyboard.press(i % 2 ? 'Enter' : 'ArrowRight')
  }
  await expect(tour()).toHaveCount(0)
  // 다시 켜도 권하지 않는다
  await closeEditor()
  await openEditor()
  await create(300, 200)
  await w.waitForTimeout(400)
  await expect(offer()).toHaveCount(0)
})
test('권한 것을 두고 그리기 시작하면 접히고, 누른 것은 그대로 듣는다. 안내 중에는 편집기의 글쇠가 듣지 않는다', async () => {
  await create(900, 600)
  await expect(offer()).toBeVisible()
  await w.keyboard.press('e')
  await expect(offer()).toHaveCount(0)
  expect(await tool()).toBe('eraser')
  await expect.poll(done).toBe('paint')
  await help().click()
  await sheet().getByRole('button', { name: '화면 안내' }).click()
  await expect(tour()).toBeVisible()
  await w.keyboard.press('b')
  await w.keyboard.press('Control+a')
  expect(await tool()).toBe('eraser')
  expect(await w.evaluate(() => window.paintRig.state.getState().doc!.sel)).toBeNull()
  await w.keyboard.press('ArrowRight')
  await w.keyboard.press('ArrowLeft')
  await expect(tour()).toHaveAccessibleName(/^화면 안내 1\/4/)
  await w.keyboard.press('Escape')
  await expect(tour()).toHaveCount(0)
  await w.keyboard.press('b')
  expect(await tool()).toBe('brush')
})
test("'?'로 표를 열고 찾는다. 그림이 없으면 화면 안내는 아직 볼 수 없다", async () => {
  await w.keyboard.press('Shift+Slash')
  await expect(sheet()).toBeVisible()
  await expect(sheet().getByRole('button', { name: '화면 안내' })).toBeDisabled()
  await look('help-keys')
  await expect(sheet().getByRole('region')).toHaveCount(9)
  await w.keyboard.type('레이어 복제')
  await expect(sheet().getByRole('term')).toHaveText(['레이어 복제'])
  await w.keyboard.press('ControlOrMeta+a')
  await w.keyboard.type('없는 말')
  await expect(sheet().getByText('맞는 단축키가 없습니다')).toBeVisible()
  await w.keyboard.press('Escape')
  await expect(sheet()).toHaveCount(0)
})
test('도구 창은 정해진 이름만 적을 수 있다', async () => {
  const said = (code: string): Promise<string> =>
    w.evaluate((c) => (new Function(`return ${c}`)() as Promise<unknown>).then(() => 'ok', (e: Error) => e.message), code)
  expect(await said("window.snotion.settings.toured('a,b')")).toBe('모르는 도구입니다.')
  expect(await said("window.snotion.settings.set('v5_tours_done', 'x')")).toBe('허용되지 않은 호출입니다.')
  expect(await done()).toBeFalsy()
})
test('설정의 단축키 모음에서 그림 편집의 것을 나누어 본다. 편집기의 작업자는 생기지 않는다', async () => {
  await closeEditor()
  await page.keyboard.press('ControlOrMeta+Shift+P')
  await page.getByRole('dialog').getByRole('combobox').fill('>단축키')
  await page.getByRole('option', { name: '단축키' }).first().click()
  const d = page.getByRole('dialog', { name: '단축키 모음' })
  await expect(d.getByRole('radio', { name: '앱' })).toBeChecked()
  await d.getByRole('radio', { name: '그림 편집' }).click()
  await expect(d.getByRole('term').filter({ hasText: '새 레이어' })).toBeVisible()
  await expect(d.getByRole('button', { name: '단축키 바꾸기' })).toHaveCount(0)
  await d.getByRole('textbox', { name: '단축키 찾기' }).fill('지우개')
  await expect(d.getByRole('term')).toHaveText(['지우개'])
  expect(page.workers()).toHaveLength(0)
})
test('마우스 없이 권한 것을 받고, 안내를 마치고, 표를 연다. 끝나면 초점이 창에 남는다', async () => {
  await create(900, 600)
  const yes = offer().getByRole('button', { name: '보기' })
  await expect(yes).toBeVisible()
  // Tab을 눌러 가도 접히지 않는다
  for (let i = 0; i < 60 && !(await yes.evaluate((e) => e === document.activeElement)); i++) await w.keyboard.press('Tab')
  await expect(yes).toBeFocused()
  await w.keyboard.press('Enter')
  for (let i = 1; i <= 4; i++) {
    await expect(tour()).toHaveAccessibleName(new RegExp(`${i}/4`))
    await expect(tour().getByRole('button', { name: i < 4 ? '다음' : '마치기' })).toBeFocused()
    // 말풍선 밖으로는 나가지 않는다
    await w.keyboard.press('Tab')
    expect(await tour().evaluate((e) => e.contains(document.activeElement) || document.activeElement === document.body)).toBe(true)
    await tour().getByRole('button', { name: i < 4 ? '다음' : '마치기' }).press('Enter')
  }
  await expect(tour()).toHaveCount(0)
  await w.keyboard.press('Shift+Slash')
  await expect(sheet().getByRole('textbox', { name: '동작이나 키로 찾기' })).toBeFocused()
  await expect(sheet().getByRole('textbox')).toHaveValue('')
})
test('머리줄의 전문가를 누르면 간단한 표시를 어디서 하는지 알려 준다', async () => {
  const chip = w.getByRole('button', { name: '전문가 모드' })
  await chip.click()
  await expect(w.getByText(/화면을 캡처한 뒤 ‘간단’을 누르면/)).toBeVisible()
  await look('help-expert')
  await w.keyboard.press('Escape')
  await expect(chip).toBeFocused()
})
test('720px에서도 말풍선이 창 안에 있고, 접힌 레이어는 여는 단추를 짚는다', async () => {
  await app.evaluate(({ BrowserWindow }) => { for (const b of BrowserWindow.getAllWindows()) if (b.getMinimumSize()[0] === 720) b.setSize(720, 480) })
  await create(900, 600)
  await expect.poll(() => w.evaluate(() => innerWidth)).toBeLessThanOrEqual(720)
  await expect(offer()).toBeVisible()
  const inside = (x: Locator): Promise<boolean> => x.evaluate((e) => {
    const b = e.getBoundingClientRect()
    return b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight
  })
  expect(await inside(offer())).toBe(true)
  await look('help-720-offer')
  await offer().getByRole('button', { name: '보기' }).click()
  for (let i = 1; i <= 4; i++) {
    await expect(tour()).toHaveAccessibleName(new RegExp(`${i}/4`))
    expect(await inside(tour()), String(i)).toBe(true)
    await look(`help-720-tour-${i}`)
    await w.keyboard.press('ArrowRight')
  }
  await w.keyboard.press('Shift+Slash')
  await expect(sheet()).toBeVisible()
  expect(await inside(sheet())).toBe(true)
  await look('help-720-keys')
})
test('움직임을 켜면 미끄러지고, 줄이거나 끄면 바로 옮겨 간다', async () => {
  await create(900, 600)
  await offer().getByRole('button', { name: '보기' }).click()
  const slides = (): Promise<string> => tour().evaluate((e) => getComputedStyle(e).transitionDuration)
  for (const [level, moves] of [['normal', true], ['less', false], ['off', false]] as const) {
    // 시험하는 앱은 설정과 상관없이 끄고 돌므로 화면에 바로 적는다
    await w.evaluate((v) => { document.documentElement.dataset['motion'] = v }, level)
    expect(Number.parseFloat(await slides()) > 0, level).toBe(moves)
  }
})
for (const theme of THEMES) {
  test(`${theme}: 말풍선과 단축키 표, 머리줄의 글자가 4.5:1 이상이다`, async () => {
    await w.evaluate((v) => { document.documentElement.dataset['theme'] = v }, theme)
    await create(900, 600)
    const low = async (what: string, within: string): Promise<void> => {
      const read = await contrasts(w, within)
      expect(read.length, what).toBeGreaterThan(1)
      if (process.env['SNOTION_NUMBERS']) console.log(theme, what, read.slice(0, 3).map((x) => `${x.text} ${x.ratio}`).join(' | '))
      expect(read.filter((x) => x.ratio < 4.5), what).toEqual([])
    }
    await expect(offer()).toBeVisible()
    await low('권하기', '[role="group"][aria-label="화면 안내"]')
    await offer().getByRole('button', { name: '보기' }).click()
    await w.keyboard.press('ArrowRight')
    await expect(tour()).toHaveAccessibleName(/2\/4/)
    await low('안내', '[role="dialog"]')
    await w.keyboard.press('Escape')
    await w.getByRole('button', { name: '전문가 모드' }).click()
    await low('전문가', '[data-radix-popper-content-wrapper]')
    await w.keyboard.press('Escape')
    await w.keyboard.press('Shift+Slash')
    await expect(sheet()).toBeVisible()
    await low('표', '[role="dialog"] section, [role="dialog"] header')
    if (theme === 'dark') await look('help-keys-dark')
  })
}
