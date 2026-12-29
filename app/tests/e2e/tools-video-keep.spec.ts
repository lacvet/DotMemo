/** 동영상 편집: 고친 것과 만들던 것을 잃거나 남기지 않는다 */
import { copyFileSync, existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { app, dir, drawn, frameNo, lay, look, mainOf, open, openClip, S, SAVED, start, state, still, videoTests, win } from './video-rig'

videoTests()
const F = S / 30
const key = (k: string): Promise<void> => win.keyboard.press(k)
const MEDIA = (): string => join(dir, 'data', 'media')
/** 디스크에 적힌 프로젝트 */
const onDisk = async (): Promise<string> => {
  const id = await state((x) => x.id)
  return (JSON.parse(readFileSync(join(MEDIA(), 'video', id!, 'project.json'), 'utf8')) as { project: string }).project
}
const inHand = (): Promise<string> => state((x) => JSON.stringify(x.draft ?? x.history!.now.project))
const reopen = async (): Promise<void> => {
  await win.evaluate(() => window.videoRig.desk.goHome())
  await win.locator('[data-project]').click()
  await drawn()
}
/** 만드는 데 몇 초 걸리게 길게 잇는다 */
async function longer(): Promise<void> {
  await win.evaluate(() => window.videoRig.edit('잇기', (p) => {
    const main = p.tracks.find((t) => t.kind === 'main')!
    const [c] = main.clips
    const clips = Array.from({ length: 15 }, (_, i) => ({ ...c!, id: `x${i}`, at: i * c!.long })) as typeof main.clips
    return { ...p, tracks: p.tracks.map((t) => (t === main ? { ...t, clips } : t)) }
  }))
}
const going = (): Promise<unknown> => expect.poll(() => state((x) => (x.making?.step === 'going' ? x.making.done : 0))).toBeGreaterThan(30)

test('쉬지 않고 쓰는 중에 꺼져도 쓰던 글이 남는다', async () => {
  await start()
  await openClip(lay('clip'))
  await key('5')
  await expect(win.locator('[data-words]')).toBeFocused()
  await win.locator('[data-words]').fill('')
  // 1.5초를 쉬지 않고 쓴다. 되돌리기에는 아직 남지 않았다
  await win.locator('[data-words]').pressSequentially('맞는 물건 옆의 신청을 누릅니다', { delay: 90 })
  expect(await state((x) => x.draft !== null)).toBe(true)
  app.process().kill('SIGKILL')
  await open()
  await start()
  await win.locator('[data-project]').click()
  await drawn()
  const words = await state((x) => x.history!.now.project.tracks.flatMap((t) => t.clips).map((c) => ('text' in c ? c.text : '')).join(''))
  expect(words).toContain('맞는 물건 옆')
})

test('적는 사이에 되돌려도 디스크에는 지금 모습이 남는다', async () => {
  await start()
  await openClip(lay('clip'))
  await expect.poll(() => state((x) => x.saved)).toBe('done')
  for (const wait of [295, 300, 302, 304, 306, 308, 312, 320]) {
    await win.evaluate(async (ms) => {
      window.videoRig.edit('이름', (p) => ({ ...p, name: `이름 ${ms}` }))
      await new Promise((r) => setTimeout(r, ms))
    }, wait)
    await key('ControlOrMeta+z')
    await expect.poll(() => state((x) => x.saved)).toBe('done')
    expect(await onDisk()).toBe(await inHand())
  }
})

test('만드는 중에 나가면 묻고, 그만두면 만들던 파일이 남지 않는다', async () => {
  await start()
  await openClip(lay('clip'))
  await longer()
  await key('ControlOrMeta+e')
  await win.getByRole('button', { name: '만들어 오늘 일지에 붙이기' }).click()
  await going()
  await key('Escape')
  void win.evaluate(() => window.videoRig.desk.goHome())
  await expect(win.getByText('그만두고 닫을까요')).toBeVisible()
  await look('v-10-ask')
  await win.getByRole('button', { name: '취소' }).click()
  // 계속 만든다
  expect(await state((x) => x.making?.step)).toBe('going')
  void win.evaluate(() => window.videoRig.desk.goHome())
  await win.getByRole('button', { name: '그만두고 닫기' }).click()
  await expect(win.locator('[data-project]')).toBeVisible()
  expect(readdirSync(MEDIA()).filter((n) => n.endsWith('.mp4'))).toEqual([])
})

test('만드는 중에 앱을 끝내면 바로 묻고, 끝내면 반쪽 파일이 남지 않는다', async () => {
  // 시험으로 켠 앱은 끝낼 때 묻지 않는다. 묻게 다시 켠다
  await app.close()
  process.env['SNOTION_E2E_ASK'] = '1'
  await open().finally(() => { delete process.env['SNOTION_E2E_ASK'] })
  await start()
  await openClip(lay('clip'))
  await longer()
  await key('ControlOrMeta+e')
  await win.getByRole('button', { name: '파일로 만들기' }).click()
  await going()
  const part = (): string[] => (existsSync(SAVED()) ? readdirSync(SAVED()) : [])
  expect(part()).toHaveLength(1)
  const asked = app.evaluate(({ app: a, dialog }) => new Promise<{ ms: number; text: string }>((done) => {
    const from = Date.now()
    dialog.showMessageBox = (async (...x: unknown[]) => {
      const o = x.at(-1) as { message: string; detail?: string; buttons: string[] }
      setTimeout(() => done({ ms: Date.now() - from, text: `${o.message} ${o.detail}` }), 0)
      await new Promise((r) => setTimeout(r, 200))
      return { response: o.buttons.findIndex((b) => b.includes('저장하지 않고')), checkboxChecked: false }
    }) as typeof dialog.showMessageBox
    a.quit()
  }))
  const over = new Promise((r) => app.process().once('exit', r))
  const { ms, text } = await asked
  expect(text).toContain('동영상을 만드는 중')
  expect(ms).toBeLessThan(2500)
  await over
  expect(part()).toEqual([])
  await open()
})

test('원본이 바뀌었으면 알리고, 모르고 내보내지 않는다', async () => {
  await start()
  const path = lay('clip')
  await openClip(path)
  await win.evaluate((t) => window.videoRig.screen.seek(t), 3 * S)
  await key('2')
  await win.evaluate(() => window.videoRig.desk.goHome())
  copyFileSync(lay('uneven'), path)
  await win.locator('[data-project]').click()
  await drawn()
  const bar = win.getByText('의 내용이 바뀌었습니다')
  await expect(bar).toBeVisible()
  await look('v-11-changed')
  await key('ControlOrMeta+e')
  await win.getByRole('button', { name: '파일로 만들기' }).click()
  await expect(win.getByText('내용이 바뀐 원본이 있습니다')).toBeVisible()
  await win.getByRole('button', { name: '취소' }).click()
  expect(await state((x) => x.making)).toBeNull()
  await key('Escape')
  await win.getByRole('button', { name: '이대로 쓰기' }).click()
  await expect(bar).toHaveCount(0)
  expect((await mainOf()).length).toBe(1)
  // 61번째 장은 없으므로 그 앞의 장이 보인다. 새 파일을 읽고 있다
  expect(frameNo(await still(61 * F))).toBe(59)
  await reopen()
  await expect(bar).toHaveCount(0)
})

test('데이터 폴더를 옮기는 동안에는 고칠 수 없다', async () => {
  await start()
  await openClip(lay('clip'))
  await win.evaluate(() => window.videoRig.state.setState({ moving: true }))
  await expect(win.getByRole('status').filter({ hasText: '데이터 폴더를 옮기는 중' })).toBeVisible()
  await expect.poll(() => win.getByRole('status').filter({ hasText: '데이터 폴더를 옮기는 중' }).evaluate((e) => Number(getComputedStyle(e).opacity))).toBe(1)
  await look('v-12-moving')
  await key('s')
  await key('2')
  expect(await state((x) => x.history!.past.length)).toBe(0)
})
