/** 그림 편집에서 자료가 섞이거나 가린 내용이 남지 않는지: 저장하는 사이에 온 그림, 합친 뒤의 저장, 비치는 레이어, 레이어 이름, 끄기 직전 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { content, drafts, edit, entry, filesIn, isSaved, mark, nameOf, names, note, openNote, ref, sha, state } from './paint-note'
import { app, create, dir, dot, drag, forgive, openEditor, page, paintTests, restart, w } from './paint-rig'

/** 앱의 가리기 색. 검정(#000000)이 아니라서 곱하기로 얹은 것이 옅게 비친다 */
const BLACK = '#111113'
/** PNG의 점들 */
const dotsOf = (from: 'merged' | 'piece', at: [number, number][]): Promise<number[][]> => w.evaluate(async ([how, list]) => {
  const { paint } = window.paintRig
  const image = await createImageBitmap(new Blob([how === 'piece' ? await paint.files.piece() : await paint.read.picture('image/png')]))
  const g = new OffscreenCanvas(image.width, image.height).getContext('2d')!
  g.drawImage(image, 0, 0)
  return list.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data])
}, [from, at] as const)
/** 바탕의 사본을 곱하기로 맨 위에 두고, 그 사이를 가린다 */
const veiled = (): Promise<void> => w.evaluate(async (ink) => {
  const { paint, state: s } = window.paintRig
  const base = s.getState().doc!.active
  await paint.layers.copy(base)
  await paint.layers.patch(s.getState().doc!.active, { blend: 'multiply' }, '곱하기', 'x')
  await paint.layers.pick(base)
  await paint.notes.add({ kind: 'cover', x: 190, y: 90, w: 130, h: 130, ink, size: 1, seed: 7 }, 1, '가리기', 'x')
}, BLACK)
const erase = () => w.getByRole('dialog', { name: '원래 그림을 지울까요?' })
/** 레이어를 하나씩만 보이게 해도 붉은 네모(200..299, 100..199)가 보이지 않는다 */
const covered = async (): Promise<void> => {
  const ids = await state((x) => x.doc!.layers.map((l) => l.id))
  for (const id of ids) {
    await w.evaluate(async ([all, one]) => {
      for (const l of all) await window.paintRig.paint.layers.patch(l, { hidden: l !== one, opacity: 1, blend: 'normal' }, '보기', 'x')
    }, [ids, id] as const)
    for (const [x, y] of [[205, 105], [250, 150], [295, 195]] as const) {
      const [r, g] = (await dot(x, y))!
      expect([r, g], `${id}: ${x},${y}`).not.toEqual([192, 0])
    }
  }
}

test.describe('기록의 그림', () => {
  paintTests([], false)

  test('물음 창이 떠 있는 동안 다른 그림을 열어도, 묻던 그림이 제자리에 저장된다', async () => {
    await note('둘째.png')
    const [second, secondRef] = [entry, ref]
    await note()
    const before = Object.fromEntries(filesIn('attachments').map((f) => [nameOf(f), sha(f)]))
    await openNote()
    await mark('cover', [190, 90, 130, 130])
    await expect.poll(() => drafts().length).toBe(1)
    await w.keyboard.press('Control+s')
    await expect(erase()).toBeVisible()
    await page.evaluate(([r, e]) => window.snotion.paint.edit(r!, e!, 0), [secondRef, second])
    await page.waitForTimeout(500)
    expect(await state((x) => x.files.map((f) => f.name))).toEqual(['화면.png'])
    await erase().getByRole('button', { name: '지우고 저장' }).click()
    // 저장한 뒤에 둘째 그림이 열린다
    await expect(w.getByRole('tab', { name: '둘째.png' })).toBeVisible()
    await isSaved()
    const after = Object.fromEntries(filesIn('attachments').map((f) => [nameOf(f), sha(f)]))
    expect(after['둘째.png']).toBe(before['둘째.png'])
    expect(after['화면.png']).not.toBe(before['화면.png'])
    expect(filesIn('PictureDrafts')).toEqual([])
    await w.getByRole('tab', { name: '화면.png' }).click()
    await expect.poll(() => state((x) => x.files.find((f) => f.id === x.doc!.file)!.name)).toBe('화면.png')
    expect(await dot(195, 95)).not.toEqual([0xf0, 0xf4, 0xf8, 255])
  })

  test('묻는 동안 보는 그림이 바뀌어도 묻던 그림을 저장한다', async () => {
    await note()
    await openNote()
    await mark('cover', [190, 90, 130, 130])
    const first = await state((x) => x.doc!.file)
    await w.keyboard.press('Control+s')
    await expect(erase()).toBeVisible()
    await w.evaluate(() => window.paintRig.paint.files.create('다른 그림', 50, 40, '#ffffff'))
    await expect.poll(() => state((x) => x.doc!.w)).toBe(50)
    await erase().getByRole('button', { name: '지우고 저장' }).click()
    await expect.poll(() => state((x) => x.saving)).toBe(false)
    const png = readFileSync(filesIn('attachments')[0]!)
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([600, 400])
    expect(await w.evaluate((id) => window.paintRig.state.getState().files.find((f) => f.id === id)!.changed, first)).toBe(false)
  })

  test('가린 뒤 모두 합쳐도 원래 그림을 지울지 묻고, 되돌리기로 되살릴 수 없다', async () => {
    await note()
    const [file] = filesIn('attachments')
    const original = readFileSync(file!)
    await openNote()
    await mark('cover', [190, 90, 130, 130])
    await w.evaluate(() => window.paintRig.paint.layers.flatten())
    expect(await names()).toEqual(['pixels:바탕'])
    await w.keyboard.press('Control+s')
    await erase().getByRole('button', { name: '지우고 저장' }).click()
    await isSaved()
    expect(filesIn('attachments')).toEqual([file])
    expect(filesIn().filter((f) => readFileSync(f).includes(original.subarray(60, 124)))).toEqual([])
    expect(await state((x) => x.doc!.steps.length)).toBe(1)
    await covered()
  })

  for (const [name, how] of [['투명도가 0인', { opacity: 0 }], ['거의 비치는', { opacity: 0.04 }], ['곱하기로 얹은', { blend: 'multiply' }],
    ['어둡게로 얹은', { blend: 'darken' }], ['오버레이로 얹은', { blend: 'overlay' }]] as const) {
    test(`가리기 위에 있는 ${name} 사본에도 가린 내용이 남지 않는다`, async () => {
      await note()
      await openNote()
      await w.evaluate(async ([o, ink]) => {
        const { paint, state: s } = window.paintRig
        const base = s.getState().doc!.active
        await paint.layers.copy(base)
        const copy = s.getState().doc!.active
        await paint.layers.patch(copy, o, '비치기', 'x')
        await paint.layers.pick(base)
        await paint.notes.add({ kind: 'cover', x: 190, y: 90, w: 130, h: 130, ink, size: 1, seed: 7 }, 1, '가리기', 'x')
      }, [how, BLACK] as const)
      expect(await names()).toEqual(['pixels:바탕', 'mark:가리기', expect.stringContaining('pixels:바탕')])
      // 가린 자리 밖은 그대로 둔다
      const near = await dot(100, 300)
      await w.keyboard.press('Control+s')
      await erase().getByRole('button', { name: '지우고 저장' }).click()
      await isSaved()
      expect(await dot(100, 300)).toEqual(near)
      expect(await state((x) => x.doc!.layers.length)).toBe(3)
      await covered()
    })
  }

  test('가리기 위의 사본을 다른 레이어가 덮고 있어도 가린 내용이 남지 않는다', async () => {
    await note()
    await openNote()
    await mark('cover', [190, 90, 130, 130])
    await w.evaluate(async () => {
      const { paint, state: s } = window.paintRig
      const [base, cover] = s.getState().doc!.layers.map((l) => l.id)
      await paint.layers.copy(base!)
      const copy = s.getState().doc!.active
      // 가리기 위로 올리고, 흰 종이로 덮는다
      await paint.layers.shift(copy, 2)
      await paint.layers.add()
      await paint.pour.flood('#ffffff')
      await paint.layers.pick(cover!)
    })
    expect(await names()).toEqual(['pixels:바탕', 'mark:가리기', expect.stringContaining('pixels:바탕'), expect.stringContaining('pixels:')])
    await w.keyboard.press('Control+s')
    await erase().getByRole('button', { name: '지우고 저장' }).click()
    await isSaved()
    expect(await state((x) => x.doc!.layers.length)).toBe(4)
    await covered()
  })

  test('가리기와 같은 색으로 맨 위에 그린 것도 남지 않고, 가림을 다 덮은 어두운 그림은 그대로 남는다', async () => {
    await note()
    await openNote()
    await w.evaluate(async (ink) => {
      const { paint, state: s } = window.paintRig
      const base = s.getState().doc!.active
      await paint.layers.add()
      await paint.select.shape({ type: 'rect', x: 220, y: 120, w: 40, h: 40 }, 'replace', '고르기', 'x')
      await paint.pour.flood(ink)
      await paint.select.none()
      await paint.layers.pick(base)
      await paint.notes.add({ kind: 'cover', x: 190, y: 90, w: 130, h: 130, ink, size: 1, seed: 7 }, 1, '가리기', 'x')
      await paint.notes.add({ kind: 'cover', x: 400, y: 250, w: 100, h: 100, ink, size: 1, seed: 8 }, 1, '가리기', 'x')
      // 어두운 화면을 붙인 것처럼 둘째 가림을 다 덮는다
      await paint.layers.pick(s.getState().doc!.layers.at(-1)!.id)
      await paint.layers.add()
      await paint.select.shape({ type: 'rect', x: 380, y: 230, w: 140, h: 140 }, 'replace', '고르기', 'x')
      await paint.pour.flood('#1e1e1e')
      await paint.select.none()
    }, BLACK)
    const dark = await dot(450, 300)
    expect(dark).toEqual([30, 30, 30, 255])
    await w.keyboard.press('Control+s')
    await erase().getByRole('button', { name: '지우고 저장' }).click()
    await isSaved()
    expect(await dot(450, 300)).toEqual(dark)
    // 위의 두 레이어만 보이게 한다
    await w.evaluate(async () => {
      const { paint, state: s } = window.paintRig
      for (const l of s.getState().doc!.layers.slice(0, -2)) await paint.layers.patch(l.id, { hidden: true }, '숨기기', 'x')
    })
    expect(await dot(240, 140)).toEqual([0, 0, 0, 0])
    expect(await dot(450, 300)).toEqual(dark)
  })

  test('가림 위에 상자를 얹어 사본의 한쪽이 비쳐도, 보이지 않는 나머지에는 가린 내용이 남지 않는다', async () => {
    await note()
    await openNote()
    await veiled()
    // 고른 레이어가 가리기라 사본보다 아래에 놓인다. 상자는 붉은 네모의 왼쪽 위만 지난다
    await w.evaluate(async () => {
      const { paint } = window.paintRig
      await paint.notes.add({ kind: 'box', x: 195, y: 95, w: 30, h: 30, ink: '#ffffff', size: 1, seed: 7 }, 1, '넣기', 'x')
    })
    expect(await names()).toEqual(['pixels:바탕', 'mark:가리기', expect.stringContaining('mark:'), expect.stringContaining('pixels:바탕')])
    await w.keyboard.press('Control+s')
    await erase().getByRole('button', { name: '지우고 저장' }).click()
    await isSaved()
    // 주석은 다시 고칠 수 있는 채로 남는다
    expect((await names())[2]).toContain('mark:')
    await w.evaluate(async () => {
      const { paint, state: s } = window.paintRig
      const { layers } = s.getState().doc!
      for (const l of layers) await paint.layers.patch(l.id, { hidden: l !== layers.at(-1), blend: 'normal' }, '보기', 'x')
    })
    for (const [x, y] of [[250, 150], [280, 120], [260, 185]] as const) expect((await dot(x, y))![3], `${x},${y}`).toBe(0)
  })

  test('내보내거나 복사하거나 이어 붙인 그림에도 가린 내용이 옅게 비치지 않는다', async () => {
    await note()
    await openNote()
    await veiled()
    const [inner, edge]: [number, number][] = [[250, 150], [195, 95]]
    const [a, b] = await dotsOf('merged', [inner!, edge!])
    expect(a).toEqual(b)
    // 아래의 바탕을 골라 복사해도 가린 자리는 비어 있다
    await w.evaluate(() => window.paintRig.paint.layers.pick(window.paintRig.state.getState().doc!.layers[0]!.id))
    const [hidden, near] = await dotsOf('piece', [inner!, [100, 300]])
    expect([hidden![3], near]).toEqual([0, [0xf0, 0xf4, 0xf8, 255]])
    const first = await state((x) => x.doc!.file)
    await create(50, 400)
    const second = await state((x) => x.doc!.file)
    expect(second).not.toBe(first)
    await w.evaluate(([x, y]) => window.paintRig.paint.join.run([x, y], { down: false, gap: 0, fit: false }, null), [first, second] as const)
    await expect.poll(() => state((x) => x.doc!.w)).toBe(650)
    expect(await dot(...inner!)).toEqual(await dot(...edge!))
  })

  test('그림 밖으로 찍은 도장은 바탕을 넓혀도 드러나지 않는다', async () => {
    await note()
    await openNote()
    await w.evaluate(async () => {
      const { paint } = window.paintRig
      const at = (x: number, y: number) => ({ x, y, pressure: 0.5, type: 'mouse' })
      await paint.draw.begin({ tip: 'stamp', ink: '#000000', size: 60, hard: 1, opacity: 1, steady: 0, from: { x: -340, y: -150 } }, at(590, 300))
      await paint.draw.end('도장', 'x')
    })
    // 붉은 네모가 찍혔다
    expect(await dot(590, 300)).toEqual([192, 0, 0, 255])
    await w.evaluate(() => window.paintRig.paint.page.canvas(700, 400, [0, 0]))
    await expect.poll(() => state((x) => x.doc!.w)).toBe(700)
    expect((await dot(610, 300))![3]).toBe(0)
  })

  test('눈에 보이게 얹은 것은 가리기 위에 그대로 남는다', async () => {
    await note()
    await openNote()
    await mark('cover', [190, 90, 130, 130])
    await w.evaluate(async () => {
      const { paint, state: s } = window.paintRig
      await paint.layers.add()
      await paint.select.shape({ type: 'rect', x: 220, y: 120, w: 40, h: 40 }, 'replace', '고르기', 'x')
      await paint.pour.flood('#ffffff')
      await paint.select.none()
      await paint.layers.patch(s.getState().doc!.active, { opacity: 0.5 }, '비치기', 'x')
    })
    const seen = await dot(240, 140)
    await w.keyboard.press('Control+s')
    await erase().getByRole('button', { name: '지우고 저장' }).click()
    await isSaved()
    expect(await dot(240, 140)).toEqual(seen)
  })

  test('가린 글이 복제하거나 점으로 바꾼 레이어의 이름에도 남지 않는다', async () => {
    await note()
    await openNote()
    const name = await w.evaluate(async () => {
      const { paint, state: s } = window.paintRig
      const text = (y: number) => ({ kind: 'text', x: 200, y, w: 0, h: 0, ink: '#30a46c', size: 1, text: '비밀번호 1234' }) as const
      await paint.notes.add(text(110), 1, '글', 'x')
      await paint.layers.copy(s.getState().doc!.active)
      // 복제한 것의 글을 고쳐도 이름에 앞의 글이 남지 않는다
      const copy = s.getState().doc!.active
      await paint.notes.set(copy, { text: '바꾼 글' }, '글 고치기', 'x')
      const renamed = s.getState().doc!.layers.find((l) => l.id === copy)!.name
      await paint.notes.add(text(150), 1, '글', 'x')
      await paint.notes.flatten(s.getState().doc!.active)
      await paint.notes.add({ kind: 'cover', x: 150, y: 80, w: 400, h: 200, ink: '#000000', size: 1, seed: 7 }, 1, '가리기', 'x')
      // 레이어 파일이 v2로 남게 한 장 더 둔다
      await paint.layers.add()
      return renamed
    })
    expect(name).toBe('바꾼 글 사본')
    await w.keyboard.press('Control+s')
    await erase().getByRole('button', { name: '지우고 저장' }).click()
    await isSaved()
    expect((await names()).filter((n) => n.includes('비밀번호'))).toEqual([])
    expect(filesIn('ImageLayers')).toHaveLength(1)
    expect(filesIn('ImageLayers', '..').filter((f) => /ImageLayers|PictureDrafts/.test(f) && readFileSync(f).includes('비밀번호'))).toEqual([])
  })

  test('숨긴 레이어가 있으면 가리고 저장하기 전에 알린다', async () => {
    await note()
    await openNote()
    await w.evaluate(async () => {
      const { paint, state: s } = window.paintRig
      await paint.layers.copy(s.getState().doc!.active)
      await paint.layers.patch(s.getState().doc!.active, { hidden: true }, '숨기기', 'x')
    })
    await mark('cover', [190, 90, 130, 130])
    await w.keyboard.press('Control+s')
    await expect(erase().getByText('숨긴 레이어 1장도 함께 저장합니다.', { exact: false })).toBeVisible()
    await erase().getByRole('button', { name: '취소' }).click()
  })

  test('파일로 내보낸 뒤에도 기록에 저장할 수 있다', async () => {
    await note()
    await openNote()
    await mark('arrow', [50, 50, 200, 100])
    const at = join(dir, '내보낸 그림.png')
    await app.evaluate(({ dialog }, filePath) => { dialog.showSaveDialog = (async () => ({ canceled: false, filePath })) as typeof dialog.showSaveDialog }, at)
    await w.keyboard.press('Control+Shift+s')
    await w.getByRole('button', { name: '저장할 곳 고르기' }).click()
    await expect.poll(() => existsSync(at)).toBe(true)
    await expect.poll(() => state((x) => x.saving)).toBe(false)
    expect(await state((x) => x.files[0]!.changed)).toBe(true)
    await w.keyboard.press('Control+s')
    await isSaved()
    expect(filesIn('attachments').map(nameOf)).toEqual(['화면.png', '화면_편집.png'])
    expect(await content()).toContain('화면_편집.png')
  })

  test('같은 그림을 다르게 적은 자리가 섞여 있어도 연 자리의 것만 바꾼다', async () => {
    await note('화면 1.png')
    const plain = ref.replace(' ', '%20')
    await page.evaluate(([e, a, b]) => window.snotion.entries.update(e!, { content: `![하나](${b})\n\n![둘](<${a}>)\n\n![셋](${b})\n` }), [entry, ref, plain])
    await app.evaluate(({ BrowserWindow }, arg) =>
      BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg }), entry)
    const images = page.locator('[data-body] .image img')
    await expect(images).toHaveCount(3)
    await images.nth(2).click()
    await openEditor(() => page.getByRole('toolbar', { name: '이미지' }).getByRole('button', { name: '그림 편집' }).click())
    await expect.poll(() => state((x) => x.doc !== null)).toBe(true)
    await mark('arrow', [50, 50, 200, 100])
    await w.keyboard.press('Control+s')
    await isSaved()
    const lines = (await content()).split('\n').filter(Boolean)
    expect(lines.slice(0, 2)).toEqual([`![하나](${plain})`, `![둘](<${ref}>)`])
    expect(lines[2]).toMatch(/^!\[셋\]\(<?.+_편집\.png>?\)$/)
  })

  test('같은 그림을 거듭 열어 달라고 해도 한 장만 연다', async () => {
    await note()
    await openNote()
    await Promise.all([edit(), edit(), edit()])
    await page.waitForTimeout(300)
    expect(await state((x) => x.files.length)).toBe(1)
  })
})

test.describe('앱을 끌 때', () => {
  paintTests()

  test('방금 고친 것까지 적고 끝난다', async () => {
    await create(600, 400)
    await w.keyboard.press('b')
    await drag([100, 100], [500, 300])
    // 손을 놓고 적기 시작하기 전에 끈다
    expect(filesIn('PictureDrafts')).toEqual([])
    await restart(() => expect(drafts()).toHaveLength(1))
    await openEditor()
    await w.getByRole('button', { name: '이어서 하기' }).click()
    await expect.poll(() => state((x) => x.doc?.w ?? 0)).toBe(600)
    expect(await dot(300, 200)).not.toEqual([255, 255, 255, 255])
  })
  test('이어서 하기에 실패하면 까닭을 알리고, 그 그림은 목록에 남는다', async () => {
    // 이 앱이 읽지 못하는 문서가 적힌 이어 하기
    await w.evaluate(async () => {
      const id = await window.snotion.paint.draftStart({ name: '못 여는 그림', home: null })
      await window.snotion.paint.draftState(id, '{"v":99,"layers":[]}')
    })
    await restart(() => expect(drafts()).toHaveLength(1))
    await openEditor()
    const left = w.getByRole('heading', { name: '저장하지 않은 그림이 있습니다' })
    await expect(left).toBeVisible()
    await w.getByRole('button', { name: '이어서 하기' }).click()
    await expect(w.getByText('이 앱에서 읽을 수 없는 자료라 이어서 할 수 없습니다.', { exact: false })).toBeVisible()
    forgive('이 앱에서 읽을 수 없는 자료라')
    await expect.poll(() => w.evaluate(() => window.snotion.paint.drafts().then((x) => x.length))).toBe(1)
    await expect(left).toBeVisible()
    expect(drafts()).toHaveLength(1)
  })
})
