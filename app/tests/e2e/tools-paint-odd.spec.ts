/** 그림 편집의 저장과 이어 하기에서 드문 경우: 주석 창에서 꾸민 그림, 깨진 레이어, 함께 쓰는 그림, 그사이 바뀐 그림, 아주 큰 레이어 */
import { appendFileSync, readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { content, drafts, edit, entry, filesIn, isSaved, mark, nameOf, names, note, openNote, ref, sha, state, written } from './paint-note'
import { app, closeEditor, crash, dot, forgive, look, openEditor, page, paintTests, w } from './paint-rig'

/** 기록의 그림에 레이어 자료를 붙인다. 바탕은 지금 그림이고, 얹은 그림은 파란 40 × 40이다 */
const dress = (head: Record<string, unknown> | null): Promise<void> => page.evaluate(async ([r, e, h]) => {
  const { bytes, stamp } = await window.snotion.attachments.image(r, e)
  const c = new OffscreenCanvas(40, 40)
  const g = c.getContext('2d')!
  g.fillStyle = '#0090ff'
  g.fillRect(0, 0, 40, 40)
  const blue = new Uint8Array(await (await c.convertToBlob()).arrayBuffer())
  const text = new TextEncoder().encode(JSON.stringify({ ...h, sizes: [bytes.byteLength, blue.byteLength] }))
  const size = new Uint8Array(4)
  new DataView(size.buffer).setUint32(0, text.byteLength)
  const layers = h ? new Uint8Array(await new Blob([size, text, bytes as Uint8Array<ArrayBuffer>, blue]).arrayBuffer()) : Uint8Array.of(1, 2, 3)
  await window.snotion.attachments.replaceImage(r, e, bytes, stamp, layers)
}, [ref, entry, head] as const)
const ask = (name: string) => w.getByRole('dialog', { name })

test.describe('기록의 그림', () => {
  paintTests([], false)

  test('주석 창에서 꾸민 그림은 테두리와 여백을 바탕에 굽고, 주석과 얹은 그림을 그만큼 밀어 연다', async () => {
    await note()
    await dress({
      v: 1, unit: 1, width: 600, height: 400, look: { border: '#111113', shadow: false, pad: 1, back: '#dbeafe' },
      layers: [
        { id: 1, kind: 'arrow', x: 20, y: 20, w: 90, h: 60, ink: '#30a46c', size: 1, name: '여기' },
        { id: 2, kind: 'picture', x: 400, y: 300, w: 40, h: 40, ink: '#30a46c', size: 1, picture: 0, opacity: 0.5 },
        { id: 3, kind: 'box', x: 10, y: 10, w: 30, h: 30, ink: '#30a46c', size: 0, hidden: true }
      ]
    })
    await openNote()
    const [width, height] = await state((x) => [x.doc!.w, x.doc!.h] as const)
    const layers = await state((x) => x.doc!.layers.map((l) => [l.kind, l.name, l.hidden, l.opacity]))
    const by = (width - 600) / 2
    expect(by).toBeGreaterThan(2)
    expect(height).toBe(400 + 2 * by)
    expect(layers).toEqual([
      ['pixels', '바탕', false, 1], ['mark', '여기', false, 1], ['pixels', expect.any(String), false, 0.5], ['mark', expect.any(String), true, 1]
    ])
    // 여백, 테두리, 바탕의 붉은 네모, 반쯤 비치는 파란 그림
    expect(await dot(1, 1)).toEqual([0xdb, 0xea, 0xfe, 255])
    expect(await dot(by - 1, 200)).toEqual([0x11, 0x11, 0x13, 255])
    expect(await dot(by + 250, by + 150)).toEqual([192, 0, 0, 255])
    const [r, g, b] = (await dot(by + 420, by + 320))!
    expect([r, g, b].every((n, i) => Math.abs(n! - [0x78, 0xc2, 0xfc][i]!) <= 2), `${r},${g},${b}`).toBe(true)
    await look('from-notes')
  })

  test('레이어 자료를 읽을 수 없으면 합친 그림을 열고, 저장해도 그 파일을 덮어쓰지 않는다', async () => {
    await note()
    // 모르는 버전과 깨진 자료
    for (const head of [{ v: 9 }, null]) {
      await dress(head)
      const [file] = filesIn('attachments')
      const was = sha(file!)
      await openNote()
      await expect(w.getByText('레이어를 읽지 못해 합친 그림을 열었습니다.', { exact: false })).toBeVisible()
      expect(await names()).toEqual(['pixels:바탕'])
      await mark('arrow', [50, 50, 100, 60])
      await w.keyboard.press('Control+s')
      await isSaved()
      expect(sha(file!)).toBe(was)
      expect(await content()).toContain('_편집')
      await closeEditor()
      // 다음 차례를 위해 본문을 처음 그림으로 돌려 놓는다
      await page.evaluate(([e, r]) => window.snotion.entries.update(e!, { content: `![화면](<${r}>)\n` }), [entry, ref])
    }
  })

  test('다른 기록도 쓰는 그림은 바꾸기 전에 묻는다. 남기기를 고르면 이 기록만 바뀐다', async () => {
    await note()
    await openNote()
    await mark('arrow', [50, 50, 100, 60])
    await w.keyboard.press('Control+s')
    await isSaved()
    const [, made] = filesIn('attachments')
    const mine = await content()
    const other = await page.evaluate(async (c) => (await window.snotion.entries.create({ title: '함께 쓰는 기록', content: c })).id, mine)
    await closeEditor()
    await openNote(0, ref.replace('화면.png', '화면_편집.png'))
    await mark('arrow', [50, 200, 100, 60])
    const was = sha(made!)
    await w.keyboard.press('Control+s')
    await expect(ask('그림을 바꿀까요?').getByText('다른 기록에서도 바뀝니다.', { exact: false })).toBeVisible()
    await look('save-shared')
    await ask('그림을 바꿀까요?').getByRole('switch').click()
    await ask('새 그림으로 넣을까요?').getByRole('button', { name: '저장' }).click()
    await isSaved()
    expect(sha(made!)).toBe(was)
    expect(filesIn('attachments')).toHaveLength(3)
    expect(await content()).not.toBe(mine)
    expect(await page.evaluate((e) => window.snotion.entries.get(e).then((x) => x!.content), other)).toBe(mine)
  })

  test('그사이 파일이 바뀌었으면 덮어쓰지 않고, 고친 것을 다른 곳에 넣을 수 있다', async () => {
    await note()
    await openNote()
    await mark('cover', [190, 90, 130, 130])
    await expect.poll(() => drafts().length).toBe(1)
    const [file] = filesIn('attachments')
    appendFileSync(file!, 'x')
    const was = sha(file!)
    await w.keyboard.press('Control+s')
    await ask('원래 그림을 지울까요?').getByRole('button', { name: '지우고 저장' }).click()
    await expect(w.getByText('고친 것은 그대로입니다.', { exact: false })).toBeVisible()
    await expect.poll(() => state((x) => [x.saving, x.files[0]!.changed])).toEqual([false, true])
    expect(sha(file!)).toBe(was)
    expect(drafts()).toHaveLength(1)
    forgive('그사이 기록의 그림이')
    await w.getByRole('button', { name: '다른 저장 방법' }).click()
    await w.getByRole('menuitem', { name: '기록에 붙이기…' }).click()
    await w.getByRole('button', { name: '오늘 일지에 붙이기' }).click()
    await isSaved()
    expect(filesIn('PictureDrafts')).toEqual([])
    expect(filesIn('attachments').map(nameOf)).toHaveLength(2)
  })

  test('저장하지 않고 꺼진 그림을 기록에서 다시 열면 이어서 할지 묻고, 그 기록에 저장한다', async () => {
    await note()
    await openNote()
    await mark('arrow', [50, 50, 100, 60])
    await expect.poll(() => drafts().length).toBe(1)
    await written()
    await crash()
    await openEditor(() => edit())
    await expect(ask('고치던 것이 남아 있습니다')).toBeVisible()
    await look('ask-rest')
    await w.keyboard.press('Enter')
    await expect.poll(() => state((x) => x.doc !== null)).toBe(true)
    expect(await names()).toEqual(['pixels:바탕', 'mark:화살표'])
    await w.keyboard.press('Control+s')
    await isSaved()
    expect(await content()).toContain('화면_편집.png')
    expect(filesIn('PictureDrafts')).toEqual([])
  })

  test('잘라 내고 저장하면 잘린 곳이 남지 않는다고 알린다', async () => {
    await note()
    const [file] = filesIn('attachments')
    const original = readFileSync(file!)
    await openNote()
    await w.evaluate(() => window.paintRig.paint.page.crop({ x: 0, y: 0, w: 180, h: 80 }))
    await w.keyboard.press('Control+s')
    await ask('원래 그림을 지울까요?').getByRole('button', { name: '지우고 저장' }).click()
    await isSaved()
    expect(filesIn('attachments')).toEqual([file])
    expect(filesIn().filter((f) => readFileSync(f).includes(original.subarray(60, 124)))).toEqual([])
    expect(await page.evaluate(async ([r, e]) => {
      const { bytes } = await window.snotion.attachments.image(r!, e!)
      const { width, height } = await createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>]))
      return [width, height]
    }, [ref, entry])).toEqual([180, 80])
  })

  test('어두운 화면과 좁은 창에서도 묻는 창이 넘치지 않는다. 밖으로 보낸 것이 없다', async () => {
    await page.evaluate(() => window.snotion.settings.set('theme', 'Dark'))
    await note()
    await openNote()
    await app.evaluate(({ BrowserWindow }) => { for (const b of BrowserWindow.getAllWindows()) if (b.getMinimumSize()[0] === 720) b.setSize(720, 480) })
    await expect.poll(() => w.evaluate(() => innerWidth)).toBe(720)
    await mark('mosaic', [190, 90, 130, 130])
    await w.keyboard.press('Control+s')
    await expect(ask('원래 그림을 지울까요?')).toBeVisible()
    await look('save-cover-dark')
    await w.keyboard.press('Escape')
    await expect(ask('원래 그림을 지울까요?')).toHaveCount(0)
    await w.getByRole('button', { name: '다른 저장 방법' }).focus()
    await w.keyboard.press('Enter')
    await w.keyboard.press('ArrowDown')
    await expect(w.getByRole('menuitem', { name: '기록에 붙이기…' })).toBeFocused()
    await look('save-menu-dark')
    await w.keyboard.press('Enter')
    await expect(ask('어디에 넣을까요?')).toBeVisible()
    await look('place-dark')
    const over = await w.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight])
    expect(over).toEqual([0, 0])
    expect(await page.evaluate(() => window.snotion.company.blocked())).toEqual([])
  })
})

test.describe('아주 큰 레이어', () => {
  paintTests()

  test('100MB를 넘으면 합친 그림만 저장할지 묻고, 그만두면 고치던 것이 그대로다', async () => {
    test.setTimeout(240_000)
    // 줄지 않는 그림 다섯 장. 한 장이 27MB쯤 된다
    await w.evaluate(async () => {
      const { paint } = window.paintRig
      let n = 1
      for (let i = 0; i < 5; i++) {
        const c = new OffscreenCanvas(3000, 3000)
        const g = c.getContext('2d')!
        const d = g.createImageData(3000, 3000)
        const p = new Uint32Array(d.data.buffer)
        for (let k = 0; k < p.length; k++) {
          n ^= n << 13
          n ^= n >>> 17
          n ^= n << 5
          p[k] = n | 0xff000000
        }
        g.putImageData(d, 0, 0)
        const bytes = new Uint8Array(await (await c.convertToBlob()).arrayBuffer())
        if (i) await paint.files.layer(`점 ${i}`, bytes, { x: 1500, y: 1500 })
        else await paint.files.open('점', bytes)
      }
    })
    await expect.poll(() => state((x) => x.doc?.layers.length)).toBe(5)
    const save = async (): Promise<void> => {
      await w.keyboard.press('Control+s')
      await w.getByRole('button', { name: '오늘 일지에 붙이기' }).click()
      await expect(ask('레이어를 함께 저장하기에는 너무 큽니다')).toBeVisible({ timeout: 90_000 })
    }
    await save()
    await look('too-big')
    await w.keyboard.press('Escape')
    await expect.poll(() => state((x) => [x.saving, x.doc!.layers.length])).toEqual([false, 5])
    expect(filesIn('attachments')).toEqual([])
    await save()
    await w.getByRole('button', { name: '합친 그림만 저장' }).click()
    await expect(w.getByText('에 붙였습니다.', { exact: false })).toBeVisible({ timeout: 90_000 })
    expect(filesIn('attachments')).toHaveLength(1)
    expect(filesIn('ImageLayers')).toEqual([])
    expect(filesIn('PictureDrafts')).toEqual([])
  })
})
