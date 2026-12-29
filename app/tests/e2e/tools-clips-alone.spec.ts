/** 도구만 따로 켜면 기록 창이 없다. 켜 둔 클립보드 모음은 그래도 모은다. 언제나 가짜 클립보드다 */
import { expect } from '@playwright/test'
import { join } from 'node:path'
import { copy, count, test, turnOn, watching } from './clips-app'
import { launchApp } from './launch'

interface Held { __snotionClipsStore?: { list(): { text: string }[] } }

test('도구만 켜도 켜 둔 클립보드 모음이 모은다', async ({ root, start }) => {
  const first = await start()
  await turnOn(first)
  await copy(first.app, { text: '앞서 모은 글' })
  await expect.poll(() => count(first.page)).toBe(1)
  await first.app.close()

  const { app } = await launchApp(join(root, 'data'), ['--tool=capture'])
  try {
    await expect.poll(() => watching(app)).toBe(1)
    expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => w.webContents.getURL().includes('index.html')).length)).toBe(0)
    await copy(app, { text: '기록 창 없이 모은 글' })
    await expect.poll(() => app.evaluate(() => (globalThis as unknown as Held).__snotionClipsStore?.list().map((c) => c.text).sort()))
      .toEqual(['기록 창 없이 모은 글', '앞서 모은 글'])
  } finally {
    await app.close()
  }
})

test('켜지 않았으면 도구만 켤 때 클립보드 모음의 코드를 부르지 않는다', async ({ root }) => {
  const { app } = await launchApp(join(root, 'data'), ['--tool=capture'])
  try {
    await app.firstWindow()
    expect([await watching(app), await app.evaluate(() => typeof (globalThis as unknown as Held).__snotionClipsStore)]).toEqual([0, 'undefined'])
  } finally {
    await app.close()
  }
})
