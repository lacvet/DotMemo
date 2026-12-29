/** 주석 창에서 달던 것을 그림 편집으로 넘기기. 넘기는 동안에도 가린 것이 레이어로 남고, 저장하면 원래 그림이 어디에도 남지 않는다 */
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { content, entry, filesIn, isSaved, nameOf, names, note, sha, state } from './paint-note'
import { app, digest, dot, drag, look, openEditor, page, paintTests, w } from './paint-rig'

paintTests([], false)

const dialog = () => page.getByRole('dialog', { name: '그림에 주석 달기' })
const annotate = async (): Promise<void> => {
  await app.evaluate(({ BrowserWindow }, arg) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg }), entry)
  await page.locator('[data-body] .image img').first().click()
  await page.getByRole('toolbar', { name: '이미지' }).getByRole('button', { name: '주석' }).click()
  await expect(page.getByRole('application', { name: '주석을 다는 그림' }).locator('canvas').first()).toBeVisible()
}
/** 600 × 400 그림의 점으로 적은 자리를 끈다 */
const pull = async (key: string, from: [number, number], to: [number, number]): Promise<void> => {
  await page.keyboard.press(key)
  const box = (await page.getByRole('application', { name: '주석을 다는 그림' }).locator('canvas').first().boundingBox())!
  const k = box.width / 600
  await page.mouse.move(box.x + from[0] * k, box.y + from[1] * k)
  await page.mouse.down()
  await page.mouse.move(box.x + to[0] * k, box.y + to[1] * k, { steps: 5 })
  await page.mouse.up()
}
const over = async (): Promise<void> => {
  await openEditor(() => dialog().getByRole('button', { name: '그림 편집에서 열기' }).click())
  await expect.poll(() => state((x) => x.doc !== null && !x.coming)).toBe(true)
  await expect(dialog()).toHaveCount(0)
}

test('가리기와 화살표를 달다가 넘기면 레이어로 이어지고, 저장하면 원래 그림을 지운다', async () => {
  await note()
  const [file] = filesIn('attachments')
  const original = readFileSync(file!)
  const text = await content()
  await annotate()
  await pull('x', [190, 90], [320, 220])
  await pull('a', [50, 300], [500, 320])
  await over()
  // 넘기기만 해서는 기록도 첨부도 바뀌지 않는다
  expect(sha(file!)).toBe(sha(filesIn('attachments')[0]!))
  expect(readFileSync(file!).equals(original)).toBe(true)
  expect(await names()).toEqual(['pixels:바탕', expect.stringMatching(/가리기/), expect.stringMatching(/화살표/)])
  const [r, g] = (await dot(250, 150))!
  expect([r, g]).not.toEqual([192, 0])
  await look('marks-over')

  await w.keyboard.press('Control+s')
  const ask = w.getByRole('dialog', { name: '원래 그림을 지울까요?' })
  await ask.getByRole('button', { name: '지우고 저장' }).click()
  await isSaved()
  expect(filesIn('attachments')).toEqual([file])
  expect(await content()).toBe(text)
  expect(filesIn().filter((f) => readFileSync(f).includes(original.subarray(60, 124)))).toEqual([])
})

test('잘라 낸 채로 넘기면 자른 크기로 열리고, 되돌리면 원래 크기가 된다', async () => {
  await note()
  await annotate()
  await pull('c', [100, 50], [400, 250])
  await over()
  const size = (): Promise<number[]> => state((x) => [x.doc!.w, x.doc!.h])
  const [width, height] = await size()
  expect(Math.abs(width! - 300)).toBeLessThan(4)
  expect(Math.abs(height! - 200)).toBeLessThan(4)
  await w.keyboard.press('Control+z')
  await expect.poll(size).toEqual([600, 400])
})

test('고친 것이 없으면 그 그림을 그대로 연다. 저장하면 본문의 그 그림이 바뀐다', async () => {
  await note()
  await annotate()
  await over()
  expect(await state((x) => x.files.map((f) => [f.name, f.changed]))).toEqual([['화면.png', false]])
  const was = await digest()
  await w.keyboard.press('b')
  await drag([50, 300], [550, 300])
  await expect.poll(digest).not.toBe(was)
  await expect(w.getByRole('button', { name: '기록의 그림 바꾸기' })).toBeEnabled()
  await w.keyboard.press('Control+s')
  await isSaved()
  expect(filesIn('attachments').map(nameOf)).toEqual(['화면.png', '화면_편집.png'])
  expect(await content()).toContain('화면_편집.png')
})
