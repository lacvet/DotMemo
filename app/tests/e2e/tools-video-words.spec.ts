/** 동영상 편집의 자막 모양과 단축키: 견본, 글씨체, 만든 영상의 첫 장, 두 합성기, 없는 글꼴과 글자 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, type Locator, test } from '@playwright/test'
import type { Caption, CaptionStyle, Clip, Cover, Face, Project, Track } from '../../src/renderer/src/features/tools/video/project/model'
import { PRESETS } from '../../src/renderer/src/features/tools/video/project/presets'
import { app, dir, far, keep, lay, look, movie, open, openClip, S, SAVED, start, state, videoTests, win } from './video-rig'
import { tr } from '../../src/shared/i18n'

videoTests()
const F = S / 30
const now = (): Promise<Project> => state((x) => x.draft ?? x.history!.now.project)
const caps = async (): Promise<Caption[]> => (await now()).tracks.find((t) => t.kind === 'caption')!.clips as Caption[]
const seek = (t: number): Promise<void> => win.evaluate((x) => window.videoRig.screen.seek(x), t)
const expert = (): Promise<void> => win.getByRole('radio', { name: '전문가', exact: true }).click()
const samples = (): Locator => win.getByRole('group', { name: '자막 모양 견본' })
/** 처음부터 2초 동안의 자막 하나를 두고 모양을 정한다. 가릴 자리를 주면 그 위에 가린다 */
const say = (text: string, style: CaptionStyle, hide?: { x: number; y: number; w: number; h: number }): Promise<void> => win.evaluate(([words, look, box, second]) => {
  window.videoRig.edit('시험', (p) => ({
    ...p, seq: 100, styles: { caption: look, title: look.face ? { face: look.face } : {} },
    tracks: p.tracks.map((t): Track => {
      if (t.kind === 'caption') return { ...t, clips: [{ kind: 'caption', id: 'c1', at: 0, long: 2 * second, text: words }] }
      if (t.kind === 'mark') return { ...t, clips: box ? [{ kind: 'hide', id: 'k1', at: 0, long: 2 * second, ...box } as Cover] : [] }
      return t
    })
  }))
}, [text, style, hide, S] as const)
const WORDS = '맞는 물건을 고릅니다'

test('간단 모드에서는 견본만 고르고, 모두에게 한 번에 적용하거나 하나만 다르게 한다', async () => {
  await start()
  await openClip(lay('clip'))
  for (const t of [1, 5]) {
    await seek(t * S)
    await win.keyboard.press('5')
    await expect(win.locator('[data-words]')).toBeFocused()
    await win.keyboard.type(`${t}초의 자막`)
    await win.keyboard.press('Enter')
  }
  await expect(samples().getByRole('button')).toHaveText(PRESETS.map((x) => tr(x.name)))
  await expect(samples().getByRole('button', { name: '기본' })).toHaveAttribute('aria-pressed', 'true')
  await expect(win.getByRole('combobox', { name: '글씨체' })).toHaveCount(0)
  await keep('plain', 2 * S)
  await samples().getByRole('button', { name: '강조색 띠' }).click()
  expect((await now()).styles).toEqual({ caption: { back: 'band', under: '#4a57d2' } })
  await keep('band', 2 * S)
  expect(await far('plain', 'band')).toBeGreaterThan(1)
  await look('words-1-simple')

  // 고른 것만 다르게
  await win.getByRole('switch', { name: '이 자막만 다르게' }).click()
  await samples().getByRole('button', { name: '큰 글씨' }).click()
  expect((await caps()).map((c) => c.style?.face)).toEqual([undefined, 'heavy'])
  expect((await now()).styles).toEqual({ caption: { back: 'band', under: '#4a57d2' } })
  await win.getByRole('button', { name: '모든 자막을 이 모양으로' }).click()
  expect((await caps()).some((c) => c.style)).toBe(false)
  expect((await now()).styles!.caption).toEqual(PRESETS.find((x) => tr(x.name) === '큰 글씨')!.style)
  // 기본으로 돌리면 칸이 남지 않고, 그림도 처음과 한 점도 다르지 않다
  await samples().getByRole('button', { name: '기본' }).click()
  expect('styles' in (await now())).toBe(false)
  await keep('back', 2 * S)
  expect(await far('plain', 'back')).toBe(0)
  const folder = join(dir, 'data', 'media', 'video')
  const version = (): number => (JSON.parse((JSON.parse(readFileSync(join(folder, readdirSync(folder)[0]!, 'project.json'), 'utf8')) as { project: string }).project) as { v: number }).v
  await expect.poll(version).toBe(1)
})

test('전문가 모드에서 글씨체, 색, 바탕, 자리, 나타나는 모습을 정한다. 이 PC의 글꼴도 고른다', async () => {
  await start()
  await openClip(lay('clip'))
  await expert()
  await seek(S)
  await win.keyboard.press('5')
  await win.keyboard.type(WORDS)
  await win.keyboard.press('Enter')
  const faces = win.getByRole('combobox', { name: '글씨체' })
  await faces.click()
  await win.getByRole('option', { name: '명조' }).click()
  await win.getByRole('radio', { name: '가늘게' }).click()
  await win.getByRole('combobox', { name: '바탕' }).click()
  await win.getByRole('option', { name: '그림자' }).click()
  await win.getByRole('radio', { name: '위', exact: true }).click()
  expect((await now()).styles!.caption).toEqual({ face: 'serif', weight: 'light', back: 'shadow', place: 'top' })
  await win.getByRole('toolbar', { name: '넣을 것' }).getByRole('button', { name: '자막', exact: true }).click()
  await win.getByRole('radio', { name: '모양', exact: true }).click()
  await win.getByRole('region', { name: '자막이 나타나는 모습' }).getByRole('button', { name: '톡 튀어나오기' }).click()
  // 견본은 자리와 움직임을 바꾸지 않는다
  await win.locator('[data-shelf]').getByRole('button', { name: '밝은 판' }).click()
  expect((await now()).styles!.caption).toEqual({ color: '#1d2238', under: '#ffffff', place: 'top', motion: 'pop' })
  await look('words-2-expert')

  await faces.click()
  const pc = win.getByRole('group', { name: '이 PC의 글꼴' }).getByRole('option')
  await expect.poll(() => pc.count()).toBeGreaterThan(3)
  const name = (await pc.nth(2).textContent())!
  await pc.nth(2).click()
  expect((await now()).styles!.caption!.local).toBe(name)
  await expect(win.getByText('이 글꼴이 없는 PC에서는 기본 글씨체로 보입니다.')).toBeVisible()

  // 제목은 따로 정하고, 마무리 글과 함께 바뀐다
  await win.keyboard.press('Escape')
  await win.keyboard.press('4')
  await win.keyboard.type('비품 신청')
  await win.keyboard.press('Enter')
  await faces.click()
  await win.getByRole('option', { name: '굵은 제목' }).click()
  expect((await now()).styles!.title).toEqual({ face: 'heavy' })
})

test('막 다시 연 프로젝트를 바로 만들어도 첫 장부터 고른 글씨체다. 고딕도 앱의 글꼴이다', async () => {
  test.setTimeout(120_000)
  await start()
  await openClip(lay('clip'))
  await say(WORDS, { size: 2, face: 'hand' })
  // 미리 보기가 그려지기를 기다리지 않고 바로 닫는다
  await win.evaluate(() => window.videoRig.desk.goHome())
  await app.close()
  await open()
  await start()
  await win.getByRole('button', { name: /^clip/ }).first().click()
  await win.waitForFunction(() => window.videoRig.state.getState().history !== null)
  await win.keyboard.press('ControlOrMeta+e')
  const file = await movie()
  await win.keyboard.press('Escape')
  for (const face of ['hand', 'round', 'heavy', 'serif', undefined] as const) {
    await say(WORDS, { size: 2, ...(face && { face }) })
    await keep(face ?? 'gothic', 0)
  }
  // 작업자마다 글꼴을 따로 갖는다. 파일을 찾지 못하면 컴퓨터의 글꼴로 조용히 이어지므로 이름으로 본다
  const fonts = await Promise.all(win.workers().map((w) => w.evaluate(() => [...(self as unknown as { fonts: FontFaceSet }).fonts].map((f) => `${f.family.replaceAll('"', '')} ${f.weight} ${f.status}`))))
  expect(fonts.flat()).toEqual(expect.arrayContaining(['IBM Plex Sans KR 600 loaded', 'IBM Plex Sans KR 700 loaded', 'Gamja Flower 100 900 loaded']))
  await win.evaluate(() => window.videoRig.desk.goHome())
  await openClip(file)
  for (const t of [0, F]) {
    await keep('made', t)
    // 압축으로 조금 달라질 뿐이다. 다른 글씨체와는 뚜렷이 다르다
    expect(await far('made', 'hand')).toBeLessThan(1.2)
    for (const other of ['gothic', 'round', 'heavy', 'serif']) expect([other, (await far('made', other)) > 2]).toEqual([other, true])
  }
})

test('모든 견본과 움직임을 두 합성기가 같게 그리고, 가린 것 위에 자막이 와도 새지 않는다', async () => {
  test.setTimeout(120_000)
  await start()
  await openClip(lay('secret-a', 'a.png', 'secret-a.png'), lay('secret-b', 'b.png', 'secret-b.png'))
  await win.evaluate(() => window.videoRig.screen.resize(640, 360))
  expect(await win.locator('[data-painter]').getAttribute('data-painter')).toBe('webgl2')
  // 두 그림은 (208, 136)에서 128×64만 다르다. 그 자리를 가리고 자막을 그 위에 놓는다
  const box = { x: 180, y: 108, w: 184, h: 120 }
  const swap = (): Promise<void> => win.evaluate(() => {
    window.videoRig.edit('바꾸기', (p) => ({
      ...p, tracks: p.tracks.map((t): Track => (t.kind === 'main' ? { ...t, clips: t.clips.map((c, i): Clip => (i || c.kind !== 'media' ? c : { ...c, source: p.sources.find((x) => x.id !== c.source)!.id })) } : t))
    }))
  })
  const shoot = async (name: string, t: number): Promise<void> => {
    await seek(t)
    await win.waitForTimeout(150)
    await keep(`${name}-gl`, t, true)
    await keep(`${name}-2d`, t)
  }
  // 가리지 않으면 이 방법으로 드러난다
  await say(WORDS, { place: 'middle' })
  await shoot('one', S)
  await swap()
  await shoot('two', S)
  for (const by of ['gl', '2d']) expect(await far(`one-${by}`, `two-${by}`)).toBeGreaterThan(0.5)
  await swap()
  const styles: [string, CaptionStyle, number][] = [
    ...PRESETS.map((x): [string, CaptionStyle, number] => [tr(x.name), { ...x.style, place: 'middle' }, S]),
    ...(['fade', 'rise', 'pop', 'type'] as const).flatMap((motion) => [2 * F, 58 * F].map((t): [string, CaptionStyle, number] => [`${motion} ${t / F}`, { motion, place: 'middle', back: 'outline', size: 1.6 }, t]))
  ]
  for (const [name, style, t] of styles) {
    await say(WORDS, style, box)
    await shoot('one', t)
    await swap()
    await shoot('two', t)
    await swap()
    expect([name, await far('one-gl', 'two-gl'), await far('one-2d', 'two-2d')]).toEqual([name, 0, 0])
    expect([name, (await far('one-gl', 'one-2d')) < 0.6]).toEqual([name, true])
  }
})

test('글씨체에 없는 글자는 기본 글꼴로 이어진다. 네모로 나오면 서로 같아진다', async () => {
  test.setTimeout(60_000)
  await start()
  await openClip(lay('clip'))
  for (const face of ['round', 'heavy', 'hand', 'serif', undefined] as const satisfies readonly (Face | undefined)[]) {
    for (const [a, b] of [['쀍', '쒧'], ['漢', '字'], ['㎡', '㎏'], ['😀', '🚗']] as const) {
      for (const [name, ch] of [['a', a], ['b', b]] as const) {
        await say(ch.repeat(4), { size: 2, ...(face && { face }) })
        await keep(name, S)
      }
      expect([face, a, b, (await far('a', 'b')) > 0.1]).toEqual([face, a, b, true])
    }
  }
})

test('이 PC에 없는 글꼴은 열 때와 만들 때 알리고 기본 글씨체로 그린다. 자막 파일에는 글만 남는다고 알린다', async () => {
  await start()
  await openClip(lay('clip'))
  await say(WORDS, { size: 1.5 })
  await keep('gothic', S)
  await say(WORDS, { size: 1.5, local: '없는 글꼴 가나다' })
  await keep('lost', S)
  expect(await far('gothic', 'lost')).toBe(0)
  await win.evaluate(() => window.videoRig.desk.goHome())
  await win.getByRole('button', { name: /^clip/ }).first().click()
  await expect(win.getByText('이 PC에 없는 글꼴(없는 글꼴 가나다)은 기본 글씨체로 그립니다', { exact: false })).toBeVisible()
  await win.waitForFunction(() => document.querySelector('canvas[data-drawn]'))
  expect((await now()).styles!.caption!.local).toBe('없는 글꼴 가나다')
  await win.keyboard.press('ControlOrMeta+e')
  await expect(win.getByText('이 PC에 없는 글꼴(없는 글꼴 가나다)은 기본 글씨체로 나옵니다', { exact: false })).toBeVisible()
  await win.getByRole('radio', { name: '자막' }).click()
  await win.getByRole('button', { name: '자막 저장' }).click()
  await expect(win.getByText('자막 파일에는 글과 시각만 담기고 모양은 빠집니다.', { exact: false }).last()).toBeVisible()
  expect(readFileSync(join(SAVED(), 'clip.srt'), 'utf8')).toContain(`00:00:00,000 --> 00:00:02,000\r\n${WORDS}`)
})

test('단축키: 나누기는 S와 Ctrl+B, 전문가 모드에서는 전환, 줄 숨기기, 효과 붙이기도 듣는다', async () => {
  await start()
  await openClip(lay('clip'), lay('uneven'))
  const main = async (): Promise<Clip[]> => (await now()).tracks.find((t) => t.kind === 'main')!.clips
  const key = (k: string): Promise<void> => win.keyboard.press(k)
  const sel = async (i: number): Promise<void> => { const id = (await main())[i]!.id; await win.evaluate((x) => window.videoRig.state.setState({ sel: x }), id) }
  await seek(2 * S)
  await key('ControlOrMeta+b')
  expect(await main()).toHaveLength(3)
  await seek(4 * S)
  await key('s')
  expect(await main()).toHaveLength(4)
  // 간단 모드에는 보이지 않는 일이라 듣지 않는다
  const before = JSON.stringify(await now())
  for (const k of ['t', 'h', 'n']) await key(k)
  expect(JSON.stringify(await now())).toBe(before)
  expect(await state((x) => x.snap)).toBe(true)

  await expert()
  await expect(win.getByRole('toolbar', { name: '넣을 것' })).toBeVisible()
  await key('t')
  // 재생 자리에서 가장 가까운 이음매
  expect((await main()).map((c) => ('enter' in c ? c.enter?.kind : undefined))).toEqual([undefined, undefined, 'fade', undefined])
  await expect.poll(() => state((x) => x.playing)).toBe(false)
  await sel(0)
  await win.evaluate((id) => window.videoRig.edit('색', (p) => ({ ...p, tracks: p.tracks.map((t) => ({ ...t, clips: t.clips.map((c) => (c.id === id ? { ...c, fx: { sepia: 80 } } : c)) as Clip[] })) })), (await main())[0]!.id)
  await key('ControlOrMeta+c')
  await sel(3)
  await key('ControlOrMeta+Alt+v')
  expect((await main()).map((c) => ('fx' in c ? c.fx : undefined))).toEqual([{ sepia: 80 }, undefined, undefined, { sepia: 80 }])
  // 가리기가 든 줄은 물어보고 끈다
  await key('2')
  await key('h')
  await expect(win.getByRole('dialog', { name: '가린 것이 드러납니다' })).toBeVisible()
  await win.getByRole('button', { name: '그래도 끄기' }).click()
  expect((await now()).tracks.filter((t) => t.off).map((t) => t.kind)).toEqual(['mark'])
  await key('h')
  expect((await now()).tracks.some((t) => t.off)).toBe(false)
  await key('n')
  await expect(win.getByRole('button', { name: '끝에 붙기' })).toHaveAttribute('aria-pressed', 'false')
  await win.getByRole('button', { name: '나누기' }).hover()
  await expect(win.getByRole('tooltip', { name: /나누기/ })).toContainText('S')
})
