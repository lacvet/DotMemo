/** 회의 녹음이 있는 기록에서 영업일마다 되풀이하는 할 일을 끝내고, 개인정보를 가려 내보내는 일 */
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { ZipReader } from '../../src/main/services/data/zip'
import { localDate } from '../../src/shared/text'
import { body, command, content, show, times } from './voice-note-rig'
import { bringVoice } from './voice-long'
import { app, note, page, voices, voiceTests } from './voice-rig'

voiceTests()

/** 시각과 그것이 붙은 줄의 글 */
const lined = async (id: string): Promise<[number, string | null][]> => {
  const lines = (await content(id)).split('\n')
  return (await voices(id)).marks.map((m) => [m.at / 1000, m.line === null ? null : lines[m.line]!])
}
/** 여백에서 시각과 같은 높이에 있는 글 */
const beside = (): Promise<string[]> => page.evaluate(() => {
  const rows = [...document.querySelectorAll<HTMLElement>('[data-body] .prose li')].map((x) => ({ text: x.innerText.split('\n')[0]!.trim(), y: x.getBoundingClientRect() }))
  return [...document.querySelectorAll('[role="group"][aria-label="줄을 적은 시각"] button')].map((b) => {
    const r = b.getBoundingClientRect()
    const at = r.top + r.height / 2
    return `${b.textContent} ${rows.find((x) => x.y.top <= at && at < x.y.bottom)?.text ?? '?'}`
  })
})
test('영업일마다 되풀이하는 할 일을 본문과 할 일 화면에서 끝내도 다른 줄의 시각은 제 줄에 남는다', async () => {
  const text = `- [ ] 안내 글 쓰기\n- [ ] 재고 확인 (쉬는 날 빼고) (평일마다) >${localDate()}\n- 색은 두 가지로 한다\n- 값은 그대로 둔다\n`
  const id = await note('포장 회의', text)
  await bringVoice(id, text, { seconds: 60, marks: [10, 20, 30, 40].map((s, line) => ({ at: s * 1000, line })) })
  await show(id)
  await expect(times()).toHaveText(['0:10', '0:20', '0:30', '0:40'])
  await body().locator('li > input').nth(1).click()
  await expect.poll(() => content(id)).toMatch(/^- \[ \] 안내 글 쓰기\n- \[ \] 재고 확인 .*\n- \[x\] 재고 확인 .*\n- 색은/)
  // 글자를 하나씩 따라가는 편집기에서는 끝낸 줄의 시각까지 그대로다
  const done = expect.stringMatching(/^- \[x\] 재고 확인 /)
  await expect.poll(() => lined(id)).toEqual([[10, '- [ ] 안내 글 쓰기'], [20, done], [30, '- 색은 두 가지로 한다'], [40, '- 값은 그대로 둔다']])
  await expect.poll(beside).toEqual(['0:10 안내 글 쓰기', expect.stringMatching(/^0:20 재고 확인 .*✅/), '0:30 색은 두 가지로 한다', '0:40 값은 그대로 둔다'])

  // 다음 할 일은 할 일 화면에서 끝낸다. 줄이 하나 더 는다
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: /^할 일/ }).click()
  await page.getByRole('checkbox', { name: /^재고 확인.* 완료$/ }).first().click()
  await expect.poll(async () => (await content(id)).split('\n').filter((l) => l.includes('재고 확인')).length).toBe(3)
  expect(await lined(id)).toEqual([[10, '- [ ] 안내 글 쓰기'], [20, done], [30, '- 색은 두 가지로 한다'], [40, '- 값은 그대로 둔다']])
  await show(id)
  await expect.poll(beside).toEqual(['0:10 안내 글 쓰기', expect.stringMatching(/^0:20 재고 확인 .*✅/), '0:30 색은 두 가지로 한다', '0:40 값은 그대로 둔다'])
})

test('개인정보를 가려 Markdown으로 내보낼 때 회의 녹음은 고른 대로 들어가고 빠진다', async () => {
  const out = mkdtempSync(join(tmpdir(), 'snotion-voice-out-'))
  const text = '- 신청인 주민번호 900101-1234567\n- 다음 주에 다시 본다\n'
  const id = await note('교육 회의', text)
  await bringVoice(id, text, { seconds: 60, marks: [{ at: 10_000, line: 0 }] })
  await page.evaluate((e) => window.snotion.attachments.addBytes(e, new Uint8Array([1, 2, 3]), '명단.pdf', 'application/pdf'), id)
  await show(id)
  const box = page.getByRole('dialog', { name: '내보내기', exact: true })
  const ask = page.getByRole('dialog', { name: '개인정보로 보이는 번호가 있습니다' })
  /** 묶은 파일에 든 것. 녹음은 이름의 앞만 본다 */
  const pack = async (file: string, voices: boolean, button: RegExp): Promise<{ names: string[]; note: string }> => {
    await app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = (async () => ({ canceled: false, filePath: f })) as typeof dialog.showSaveDialog }, join(out, file))
    await command('export', id)
    if (voices) await box.getByRole('switch', { name: '회의 녹음 넣기' }).click()
    await box.getByRole('button', { name: '내보내기…' }).click()
    await expect(ask).toContainText('900101-XXXXXXX')
    await ask.getByRole('button', { name: button }).click()
    await expect(box).toHaveCount(0)
    expect(readdirSync(out)).toContain(file)
    const zip = await ZipReader.open(join(out, file))
    const md = zip.entries.find((e) => e.name.endsWith('.md'))!
    const got = { names: zip.entries.filter((e) => e !== md).map((e) => e.name.split('/').at(-1)!.replace(/^(voice)_.*(\.m4a)$/, '$1$2')).sort(), note: (await zip.read(md)).toString('utf8') }
    zip.close()
    return got
  }
  const [masked, plain] = [/^\d+개 가리고 내보내기$/, /^그대로 내보내기$/]
  const quiet = await pack('가리고 뺌.zip', false, masked)
  expect(quiet.names).toEqual(['명단.pdf'])
  expect(quiet.note).toContain('- 신청인 주민번호 900101-XXXXXXX\n- 다음 주에 다시 본다\n')
  const heard = await pack('가리고 넣음.zip', true, masked)
  expect(heard.names).toEqual(['voice.m4a', '명단.pdf'])
  expect(heard.note).toBe(quiet.note)
  const raw = await pack('그대로 넣음.zip', true, plain)
  expect(raw.names).toEqual(['voice.m4a', '명단.pdf'])
  expect(raw.note).toContain(text)
  // 원본과 시각은 그대로다
  expect(await content(id)).toBe(text)
  expect(await lined(id)).toEqual([[10, '- 신청인 주민번호 900101-1234567']])
  rmSync(out, { recursive: true, force: true })
})
