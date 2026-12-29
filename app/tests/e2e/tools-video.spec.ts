/** 동영상 편집: 열기, 자르기, 넣기, 만들기, 이어 하기 */
import { existsSync, readdirSync, readFileSync, renameSync } from 'node:fs'
import { basename, join } from 'node:path'
import { expect, type Locator, test } from '@playwright/test'
import { app, choose, drawn, frameNo, head, lay, look, mainOf, movie, open, openClip, pitches, S, SAVED, shownNow, start, state, still, timeline, videoTests, win } from './video-rig'

videoTests()
const F = S / 30
const key = (k: string): Promise<void> => win.keyboard.press(k)

test('영상을 열어 보고 재생한다', async () => {
  await start()
  await look('v-1-start')
  await openClip(lay('clip'))
  await look('v-2-open')
  expect(await mainOf()).toMatchObject([{ at: 0, long: 8 * S, from: 0 }])
  for (const n of [0, 45, 100, 239]) expect(frameNo(await still(n * F))).toBe(n)
  await key('Space')
  await expect.poll(head).toBeGreaterThan(S)
  await key('Space')
  expect(await state((x) => x.playing)).toBe(false)
  // 끝까지 틀면 끝에서 멈추고, 다시 틀면 처음부터 튼다
  await win.evaluate((t) => window.videoRig.screen.seek(t), 7.5 * S)
  await key('Space')
  await expect.poll(() => state((x) => x.playing)).toBe(false)
  expect(await head()).toBe(8 * S)
})

test('영상 위를 끌어 구간을 들어내고, 나누고, 앞뒤를 잘라 낸다', async () => {
  await start()
  await openClip(lay('clip'))
  const line = await timeline()
  // 2초에서 5초까지를 들어낸다
  await line.drag('main', 2, 5)
  await expect(win.getByRole('button', { name: /3초 들어내기/ })).toBeVisible()
  await look('v-3-band')
  await win.getByRole('button', { name: /3초 들어내기/ }).click()
  expect(await mainOf()).toMatchObject([{ at: 0, long: 2 * S }, { at: 2 * S, long: 3 * S, from: 5 * S }])
  // 이어진 자리의 앞뒤가 맞다
  expect(frameNo(await still(2 * S - F))).toBe(59)
  expect(frameNo(await still(2 * S))).toBe(150)
  // 4초에서 나누고 앞을 잘라 낸다
  await win.evaluate((t) => window.videoRig.screen.seek(t), 3 * S)
  await key('s')
  expect((await mainOf()).length).toBe(3)
  await win.evaluate((t) => window.videoRig.screen.seek(t), 4 * S)
  await key('w')
  expect(await mainOf()).toMatchObject([{ long: 2 * S }, { long: S }, { long: S }])
  await win.evaluate((t) => window.videoRig.screen.seek(t), 3.5 * S)
  await key('q')
  expect(await mainOf()).toMatchObject([{ long: 2 * S }, { long: S }, { at: 3 * S, long: S / 2 }])
  // 앞을 자르면 남은 것이 당겨지고, 보던 장면을 따라간다
  expect(await head()).toBe(3 * S)
  // 차례로 모두 되돌리면 처음과 같다
  for (let i = 0; i < 4; i++) await key('ControlOrMeta+z')
  expect(await mainOf()).toMatchObject([{ at: 0, long: 8 * S }])
  for (let i = 0; i < 4; i++) await key('ControlOrMeta+y')
  expect(await mainOf()).toMatchObject([{ long: 2 * S }, { long: S }, { at: 3 * S, long: S / 2 }])
})

test('넣고 옮기고 쓴 것이 만든 영상에 그대로 나온다', async () => {
  await start()
  await openClip(lay('clip'))
  await win.evaluate((t) => window.videoRig.screen.seek(t), 2 * S)
  // 붉은 상자(400,200 120×60)를 덮는다
  await key('2')
  await win.evaluate(() => window.videoRig.edit('자리', (p) => ({ ...p, tracks: p.tracks.map((t) => (t.kind === 'mark'
    ? { ...t, clips: t.clips.map((c) => ({ ...c, x: 390, y: 190, w: 140, h: 80 })) as typeof t.clips } : t)) })))
  await look('v-4-cover')
  await key('5')
  await expect(win.locator('[data-words]')).toBeFocused()
  await win.locator('[data-words]').fill('맞는 물건 옆의 신청을 누릅니다.')
  await key('Enter')
  await look('v-5-caption')
  const at = (px: { width: number; data: number[] }, x: number, y: number): number[] => px.data.slice((y * px.width + x) * 4, (y * px.width + x) * 4 + 3)
  const red = at(await still(S), 460, 230)
  expect(red[0]).toBeGreaterThan(180)
  const hidden = at(await still(3 * S), 460, 230)
  expect(Math.max(...hidden)).toBeLessThan(60)
  // 만든다
  await key('ControlOrMeta+e')
  await look('v-6-export')
  const file = await movie()
  await look('v-7-done')
  expect(basename(file)).toBe('clip.mp4')
  // 만든 영상을 다시 열어 장이 빠지거나 밀리지 않았는지, 가린 자리가 정말 가려졌는지 본다
  await key('Escape')
  await win.evaluate(() => window.videoRig.desk.goHome())
  await openClip(file)
  expect(await mainOf()).toMatchObject([{ at: 0, long: 8 * S }])
  for (const n of [0, 1, 59, 60, 61, 119, 200, 239]) expect(frameNo(await still(n * F))).toBe(n)
  expect(at(await still(S), 460, 230)[0]).toBeGreaterThan(180)
  for (const n of [60, 61, 120, 179]) expect(Math.max(...at(await still(n * F), 460, 230))).toBeLessThan(60)
  expect(at(await still(180 * F), 460, 230)[0]).toBeGreaterThan(180)
})

test('꺼졌다 켜도 이어서 하고, 옮긴 원본은 다시 잇는다', async () => {
  await start()
  const path = lay('clip')
  const before = readFileSync(path)
  await openClip(path)
  await win.evaluate((t) => window.videoRig.screen.seek(t), 3 * S)
  await key('s')
  await (await timeline()).click('main', 1)
  await key('Delete')
  expect(await mainOf()).toMatchObject([{ at: 0, long: 5 * S, from: 3 * S }])
  await expect.poll(() => state((x) => x.saved)).toBe('done')
  // 창이 갑자기 죽은 것처럼 앱을 죽인다
  app.process().kill('SIGKILL')
  await open()
  await start()
  await expect(win.locator('[data-project]')).toHaveCount(1)
  await look('v-8-recent')
  await win.locator('[data-project]').click()
  await drawn()
  expect(await mainOf()).toMatchObject([{ at: 0, long: 5 * S, from: 3 * S }])
  expect(frameNo(await still(0))).toBe(90)
  // 원본은 그대로다
  expect(readFileSync(path).equals(before)).toBe(true)
  await win.evaluate(() => window.videoRig.desk.goHome())
  await expect(win.locator('[data-project]')).toHaveCount(1)
  // 원본을 옮기면 알리고, 다시 고르면 이어진다
  const moved = `${path}.옮김.mp4`
  renameSync(path, moved)
  await win.locator('[data-project]').click()
  await expect(win.getByRole('button', { name: '다시 잇기' })).toBeVisible()
  await look('v-9-lost')
  await choose(moved)
  await win.getByRole('button', { name: '다시 잇기' }).click()
  await expect(win.getByRole('button', { name: '다시 잇기' })).toHaveCount(0)
  expect(frameNo(await still(0))).toBe(90)
  // 고친 것이 없어도 새 자리가 적혀 다음에도 찾는다
  await win.evaluate(() => window.videoRig.desk.goHome())
  await win.locator('[data-project]').click()
  await drawn()
  await expect(win.getByRole('button', { name: '다시 잇기' })).toHaveCount(0)
  expect(frameNo(await still(0))).toBe(90)
})

test('장 간격이 고르지 않은 영상도 제 시각의 장이 나온다', async () => {
  await start()
  await openClip(lay('uneven'))
  // 처음 2초는 모두, 5초까지는 일곱에 하나, 그 뒤는 둘에 하나가 있다. 없는 장의 자리에는 바로 앞의 장이 보인다
  const want = (n: number): number => (n < 60 ? n : n < 150 ? Math.max(59, n - (n % 7)) : n - (n % 2))
  const asked = [0, 31, 59, 61, 64, 90, 149, 151, 200, 233]
  for (const n of asked) expect([n, frameNo(await still(n * F))]).toEqual([n, want(n)])
  await key('ControlOrMeta+e')
  const file = await movie()
  await key('Escape')
  await win.evaluate(() => window.videoRig.desk.goHome())
  await openClip(file)
  for (const n of asked) expect([n, frameNo(await still(n * F))]).toEqual([n, want(n)])
})

test('여럿을 이어 붙이고 들어낸 영상의 소리가 장면과 맞는다', async () => {
  await start()
  await openClip(lay('clip'), lay('uneven', '둘째.mp4'))
  expect((await mainOf()).length).toBe(2)
  await (await timeline()).drag('main', 2, 5)
  await win.getByRole('button', { name: /들어내기/ }).click()
  await key('ControlOrMeta+e')
  const file = await movie()
  // 0, 1초는 300, 400Hz. 2~4초를 들어내 5, 6, 7초의 소리가 이어진다. 둘째 영상에는 소리가 없다
  const heard = await pitches(file, [0.5, 1.5, 2.5, 3.5, 4.5, 6.5])
  for (const [i, hz] of [300, 400, 800, 900, 1000, 0].entries()) expect(Math.abs(heard[i]! - hz), `${heard}`).toBeLessThan(12)
})

test('소리를 만들 수 없는 컴퓨터에서는 먼저 묻고, 소리 없이 만들었다고 알린다', async () => {
  await start()
  await openClip(lay('clip'))
  await win.evaluate(() => {
    const engine = window.videoRig.screen.engine()
    const ask = engine.ask.bind(engine) as (...a: unknown[]) => Promise<unknown>
    engine.ask = ((...a: unknown[]) => (a[0] === 'canSound' ? Promise.resolve(false) : ask(...a))) as typeof engine.ask
  })
  await key('ControlOrMeta+e')
  const make = win.getByRole('button', { name: '파일로 만들기' })
  const sheet = win.getByRole('dialog', { name: /소리를 넣을 수 없습니다/ })
  await make.click()
  await look('v-mute-ask')
  await sheet.getByRole('button', { name: '취소' }).click()
  await expect(make).toBeVisible()
  expect(existsSync(SAVED()) ? readdirSync(SAVED()) : []).toEqual([])
  await make.click()
  await sheet.getByRole('button', { name: '소리 없이 만들기' }).click()
  await expect(win.getByText('소리 없이 만들었습니다')).toBeVisible({ timeout: 60_000 })
  await look('v-mute-done')
  const [made] = readdirSync(SAVED())
  const bytes = readFileSync(join(SAVED(), made!))
  expect([bytes.includes('avc1'), bytes.includes('mp4a')]).toEqual([true, false])
  expect(readFileSync(lay('clip')).includes('mp4a')).toBe(true)
})

test('이름 메뉴로 이름을 바꾸고, 이어 붙이고, 새로 만들고, 첫 화면으로 돌아간다', async () => {
  await start()
  await openClip(lay('clip'))
  const menu = async (from: string, item: string): Promise<void> => {
    await win.getByRole('button', { name: from, exact: true }).click()
    await win.getByRole('menuitem', { name: item }).click()
  }
  await menu('clip', '이름 바꾸기')
  await win.getByRole('textbox', { name: '프로젝트 이름' }).fill('설정 방법')
  await key('Enter')
  await expect(win.getByRole('button', { name: '설정 방법', exact: true })).toBeVisible()
  await menu('설정 방법', '영상 이어 붙이기')
  await expect.poll(async () => (await mainOf()).length).toBe(2)
  await menu('설정 방법', '새 프로젝트')
  await expect(win.getByRole('button', { name: '새 동영상', exact: true })).toBeVisible()
  await menu('새 동영상', '다른 프로젝트 열기')
  await expect(win.getByRole('button', { name: '설정 방법', exact: true })).toBeVisible()
  expect(await state((x) => x.id)).toBe(null)
})

test('좁은 창에서 속성 판은 재생 막대 위에서 끝나고 그 안에서 굴러간다', async () => {
  await start()
  await openClip(lay('clip'))
  await key('2')
  for (const [w, h] of [[720, 760], [720, 560], [980, 620]] as const) {
    await app.evaluate(({ BrowserWindow }, [a, b]) => BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('video/editor'))!.setSize(a, b), [w, h] as const)
    await win.waitForFunction((x) => innerWidth === x, w)
    const length = win.getByLabel('길이', { exact: true })
    await expect(length).toBeAttached()
    const box = async (of: Locator): Promise<{ top: number; bottom: number }> => { const b = (await of.boundingBox())!; return { top: b.y, bottom: b.y + b.height } }
    const play = await box(win.getByRole('button', { name: '재생', exact: true }))
    const panel = await box(win.getByRole('region', { name: '가리기' }))
    expect(panel.bottom, `${w}×${h}`).toBeLessThan(play.top)
    // 굴리면 맨 아래의 칸도 보인다
    await length.scrollIntoViewIfNeeded()
    expect((await box(length)).bottom, `${w}×${h}`).toBeLessThanOrEqual(panel.bottom)
  }
})

test('판이 열려 크기가 바뀌는 동안 자리를 옮겨도 그 자리의 장면이 남는다', async () => {
  await start()
  await openClip(lay('clip'))
  for (const n of [30, 90, 150, 210]) {
    await win.evaluate((t) => window.videoRig.screen.seek(t), n * F)
    // 넣으면 속성 판이 열리고 미리 보기가 작아진다
    await key('2')
    await win.evaluate((t) => window.videoRig.screen.seek(t), (n + 7) * F)
    await expect.poll(async () => frameNo(await shownNow())).toBe(n + 7)
    await win.waitForTimeout(250)
    expect(frameNo(await shownNow())).toBe(n + 7)
    await key('Escape')
  }
})

test('크기를 바꿔도 기다리던 장면을 그렸다고 답한다', async () => {
  await start()
  await openClip(lay('clip'))
  // 답이 없으면 화면은 아직 그리지 않은 줄 알고 미리 보기를 비워 둔다
  expect(await win.evaluate(() => {
    const { engine, resize } = window.videoRig.screen
    const both = [engine().ask('seek', 150_000), engine().ask('seek', 153_000)]
    resize(600, 338)
    return Promise.all(both)
  })).toEqual([true, true])
  // 작업자가 그린 것은 다음 프레임에 화면의 캔버스에 나온다. 답이 먼저 온다
  await expect.poll(async () => frameNo(await shownNow())).toBe(51)
})

test('두 합성기가 같은 그림을 그린다', async () => {
  await start()
  await openClip(lay('clip'))
  await win.evaluate((t) => window.videoRig.screen.seek(t), S)
  for (const k of ['1', '2', '3', '4', '5']) {
    await key(k)
    await win.waitForTimeout(80)
    if (await win.locator('[data-words]').count()) await win.locator('[data-words]').press('Enter')
  }
  await win.evaluate((t) => window.videoRig.screen.seek(t), 2 * S)
  await win.waitForTimeout(500)
  // 화면에 걸린 것은 그래픽 카드로, 한 장으로 뽑는 것은 2D로 그린다
  expect(await win.locator('[data-painter]').getAttribute('data-painter')).toBe('webgl2')
  const gl = await shownNow()
  const plain = await still(2 * S, gl.width)
  expect([plain.width, plain.height]).toEqual([gl.width, gl.height])
  let far = 0
  for (let i = 0; i < gl.data.length; i++) if (Math.abs(gl.data[i]! - plain.data[i]!) > 24) far++
  // 글자와 모서리의 가장자리만 조금 다르다
  expect(far / gl.data.length).toBeLessThan(0.01)
})

test('키보드만으로 열고, 자르고, 자막을 넣고, 만든다. 바깥에 연결하지 않는다', async () => {
  await start()
  await app.evaluate(({ session }) => {
    const seen: string[] = []
    Object.assign(globalThis, { seen })
    session.defaultSession.webRequest.onBeforeRequest((d, done) => { const far = /^(https?|wss?|ftp):/.test(d.url); if (far) seen.push(d.url); done({ cancel: far }) })
  })
  await choose(lay('clip'))
  await key('ControlOrMeta+o')
  await drawn()
  // 3초로 가서 나누고, 앞의 것을 지운다
  for (let i = 0; i < 3; i++) await key('Shift+ArrowRight')
  expect(await head()).toBe(3 * S)
  await key('q')
  expect(await mainOf()).toMatchObject([{ at: 0, long: 5 * S, from: 3 * S }])
  await key('5')
  await expect(win.locator('[data-words]')).toBeFocused()
  await win.keyboard.type('신청을 누릅니다')
  await key('Enter')
  // 쓰기를 마치면 단축키가 다시 듣는다
  await key('ControlOrMeta+e')
  await expect(win.getByRole('button', { name: /만들/ }).and(win.locator(':focus'))).toBeVisible()
  while (!(await win.getByRole('button', { name: '파일로 만들기' }).evaluate((e) => e === document.activeElement))) await key('Tab')
  await key('Enter')
  await expect(win.getByText('다 만들었습니다')).toBeVisible({ timeout: 60_000 })
  await key('Escape')
  await expect(win.getByText('다 만들었습니다')).toHaveCount(0)
  // 판을 닫아 단추로 돌아온 초점은 재생을 막지 않는다. Tab으로 간 단추는 Space로 눌린다
  await key('Space')
  await expect.poll(head).toBeGreaterThan(S / 2)
  await key('Space')
  await win.getByRole('button', { name: '처음으로' }).focus()
  await key('Tab')
  const was = await head()
  await key('Space')
  expect([await state((x) => x.playing), await head()]).toEqual([false, was - F])
  expect(await app.evaluate(() => (globalThis as unknown as { seen: string[] }).seen)).toEqual([])
})
