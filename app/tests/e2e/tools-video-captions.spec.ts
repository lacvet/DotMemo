/** 자막 파일을 들이고 내보낸다 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { choose, dir, forgive, lay, look, openClip, SAVED, start, videoTests, win } from './video-rig'

videoTests()
const S = 90_000
const words = (): Promise<{ at: number; long: number; text: string }[]> => win.evaluate(() =>
  window.videoRig.state.getState().history!.now.project.tracks.find((t) => t.kind === 'caption')!.clips.map((c) => ({ at: c.at, long: c.long, text: 'text' in c ? c.text : '' })))
const SRT = '1\r\n00:00:01,000 --> 00:00:02,000\r\n<i>설정</i>을 엽니다\r\n\r\n2\r\n00:00:02,500 --> 00:00:04,000\r\n<Enter>를 누릅니다\r\n\r\n3\r\n00:10:00,000 --> 00:10:02,000\r\n영상 뒤\r\n'
const READ = [{ at: S, long: S, text: '설정을 엽니다' }, { at: 2.5 * S, long: 1.5 * S, text: '<Enter>를 누릅니다' }]

test('자막 파일을 골라 가져오고, 고쳐서 파일로 내보낸다', async () => {
  await start()
  await openClip(lay('clip'))
  await win.keyboard.press('5')
  await expect.poll(async () => (await words()).length).toBe(1)
  const file = join(dir, '회의 자막.srt')
  writeFileSync(file, SRT)
  await choose(file)
  await win.getByRole('button', { name: 'clip', exact: true }).click()
  await win.getByRole('menuitem', { name: '자막 가져오기' }).click()
  await expect.poll(words).toEqual(READ)
  await expect(win.getByText('자막 2개를 가져왔습니다. 있던 자막 1개와 바꾸었습니다. 영상이 끝난 뒤의 1개는 뺐습니다.')).toBeVisible()
  await look('captions-in')
  await win.getByRole('button', { name: '되돌리기', exact: true }).last().click()
  await expect.poll(async () => (await words()).length).toBe(1)
  await win.keyboard.press('ControlOrMeta+y')
  await expect.poll(words).toEqual(READ)

  await win.keyboard.press('ControlOrMeta+e')
  await win.getByRole('radio', { name: '자막' }).click()
  await look('captions-out')
  await win.getByRole('button', { name: '자막 저장' }).click()
  await expect(win.getByText('폴더에 저장했습니다. clip.srt', { exact: false })).toBeVisible()
  expect(readFileSync(join(SAVED(), 'clip.srt'), 'utf8')).toBe('\ufeff1\r\n00:00:01,000 --> 00:00:02,000\r\n설정을 엽니다\r\n\r\n2\r\n00:00:02,500 --> 00:00:04,000\r\n<Enter>를 누릅니다\r\n')
  await win.keyboard.press('ControlOrMeta+e')
  await win.getByRole('radio', { name: '자막' }).click()
  await win.getByRole('radio', { name: 'VTT' }).click()
  await win.getByRole('button', { name: '자막 저장' }).click()
  await expect.poll(() => { try { return readFileSync(join(SAVED(), 'clip.vtt'), 'utf8') } catch { return '' } }).toContain('&lt;Enter&gt;를 누릅니다')
})

test('끌어다 놓은 자막 파일을 읽고, 자막이 없거나 여럿이면 까닭을 알리고 있던 것을 그대로 둔다', async () => {
  await start()
  await openClip(lay('clip'))
  const drop = (files: { name: string; bytes: number[] }[]): Promise<void> => win.evaluate((list) => {
    const data = new DataTransfer()
    for (const f of list) data.items.add(new File([new Uint8Array(f.bytes)], f.name))
    window.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }))
  }, files)
  // 한글 윈도우의 예전 글자로 적은 파일
  const old = [...Buffer.from('1\n00:00:01,000 --> 00:00:02,000\n'), 0xc0, 0xda, 0xb8, 0xb7, 10]
  await drop([{ name: '예전.SRT', bytes: old }])
  await expect.poll(words).toEqual([{ at: S, long: S, text: '자막' }])
  await drop([{ name: '빈.vtt', bytes: [...Buffer.from('WEBVTT\n')] }])
  await expect(win.getByText('‘빈.vtt’에서 자막을 찾지 못했습니다', { exact: false })).toBeVisible()
  forgive('자막을 찾지 못했습니다')
  await drop([{ name: 'a.srt', bytes: old }, { name: 'b.srt', bytes: old }])
  await expect(win.getByText('자막 파일은 하나만 놓으세요', { exact: false })).toBeVisible()
  forgive('하나만 놓으세요')
  expect(await words()).toEqual([{ at: S, long: S, text: '자막' }])
})
