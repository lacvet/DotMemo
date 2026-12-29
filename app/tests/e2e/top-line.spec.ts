/** 본문의 첫 줄이 비어 있을 때 ↑로 올라가 쓰기. Chromium이 옮기지 않아 앱이 옮긴다 */
import { expect, test } from '@playwright/test'
import { body, content, show } from './voice-note-rig'
import { note, page, voiceTests } from './voice-rig'

voiceTests()
/** 첫 줄 앞에 빈 줄을 넣고, 화면이 다 바뀐 뒤에 ↑를 누른다. 바로 누르면 옮겨지던 오류다 */
async function newTop(id: string, first: string): Promise<void> {
  await show(id)
  await body().getByText(first, { exact: true }).click({ position: { x: 1, y: 8 } })
  await page.keyboard.press('Home')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(150)
}
for (const [name, before, after] of [
  ['목록', '- 하나\n- 둘\n', '- 새 줄\n- 하나\n- 둘\n'],
  ['할 일', '- [ ] 하나\n- [ ] 둘\n', '- [ ] 새 줄\n- [ ] 하나\n- [ ] 둘\n'],
  ['문단', '하나\n\n둘\n', '새 줄\n\n하나\n\n둘\n']
] as const) test(`${name}의 맨 위에 넣은 빈 줄로 올라가 쓴다`, async () => {
  const id = await note('줄', before)
  await newTop(id, '하나')
  await page.keyboard.press('ArrowUp')
  await page.waitForTimeout(150)
  await page.keyboard.type('새 줄')
  await expect.poll(() => content(id)).toBe(after)
})
test('Shift+↑는 빈 첫 줄까지 고르고, 여러 줄로 접힌 글에서는 한 줄씩만 올라간다', async () => {
  const id = await note('줄', '- 하나\n- 둘\n')
  await newTop(id, '하나')
  await page.keyboard.press('End')
  await page.keyboard.press('Shift+ArrowUp')
  await page.keyboard.press('Delete')
  await expect.poll(() => content(id)).toBe('- \n- 둘\n')
  const long = '긴글'.repeat(150)
  const other = await note('접힌 줄', `- ${long}\n`)
  await newTop(other, long)
  await page.keyboard.press('ArrowDown')
  await page.waitForTimeout(150)
  await page.keyboard.press('ArrowUp')
  await page.waitForTimeout(150)
  await page.keyboard.type('끼움')
  await expect.poll(() => content(other)).toBe(`- \n- 끼움${long}\n`)
})
