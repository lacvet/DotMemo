/** 백업에서 기록만 골라 되살리기와 두 번째 백업 위치 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { createLegacyData, IDS } from '../legacy-fixture'
import { launchApp } from './launch'

test('두 번째 위치에 저장하고, 백업에서 고른 기록만 되살린 뒤 취소한다', async () => {
  const root = mkdtempSync(join(tmpdir(), 'snotion-restore-'))
  const [data, usb] = [join(root, 'data'), join(root, 'USB')]
  for (const d of [data, usb]) mkdirSync(d)
  createLegacyData(data)
  const { app, page, errors } = await launchApp(data)
  try {
    await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
    const file = join(root, '내 백업.zip')
    const titles = await page.evaluate(async ([path, e1, e2, e3]) => {
      const api = window.snotion
      const before = [await api.entries.get(e1!), await api.entries.get(e2!)].map((e) => e!.title)
      await api.backup.create(path)
      await api.entries.remove([e1!])
      await api.entries.purge([e1!])
      await api.entries.update(e2!, { content: '백업 뒤에 고친 내용' })
      await api.entries.update(e3!, { tags: ['백업 뒤에 단 태그'], icon: '📌' })
      return before
    }, [file, IDS.e1, IDS.e2, IDS.e3])
    const w = await app.browserWindow(page)
    await w.evaluate((x) => x.webContents.send('snotion:event', 'command', { id: 'backup' }))
    const d = page.getByRole('dialog', { name: '백업 및 복원' })

    await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [p] })) as typeof dialog.showOpenDialog }, usb)
    await d.getByRole('button', { name: '폴더 고르기…' }).click()
    await expect(d.getByText(/^마지막 저장: /)).toBeVisible({ timeout: 15_000 })
    const [own] = readdirSync(usb)
    expect(existsSync(join(usb, own!, '내 백업.zip'))).toBe(true)
    // 두 곳에 있는 백업은 한 줄로 보인다
    const line = d.getByText(/직접 만든 백업/).filter({ hasText: '두 곳에 저장됨' })
    await expect(line).toHaveCount(1)

    await line.locator('xpath=ancestor::div[button][1]').getByRole('button', { name: '더 보기' }).click()
    await page.getByRole('menuitem', { name: '기록 골라 되살리기' }).click()
    const pick = page.getByRole('dialog', { name: '기록 골라 되살리기' })
    await expect(pick.getByText('지금 없음')).toHaveCount(1)
    await expect(pick.getByText('내용이 다름')).toHaveCount(1)
    await expect(pick.getByText('태그, 아이콘이 다름')).toHaveCount(1)
    await expect(pick.getByText('같음', { exact: true })).toHaveCount(0)
    await pick.getByRole('button', { name: titles[0]! }).click()
    await expect(pick.getByRole('region', { name: '내용 미리 보기' })).toContainText('보고서 작성')
    await pick.getByRole('checkbox', { name: `${titles[0]} 고르기` }).check()
    await pick.getByRole('checkbox', { name: `${titles[1]} 고르기` }).check()
    await pick.getByRole('button', { name: '되살리기', exact: true }).click()
    const toast = page.getByText('기록 2개를 되살렸습니다.')
    await expect(toast).toBeVisible({ timeout: 15_000 })
    await expect(pick).toBeHidden()

    const now = (): Promise<{ e1: string | null; e2: string; copies: string[] }> => page.evaluate(async ([e1, e2]) => {
      const api = window.snotion
      const back = await api.entries.get(e1!)
      const all = await api.entries.list({})
      return { e1: back && !back.deletedAt ? back.title : null, e2: (await api.entries.get(e2!))!.content, copies: all.filter((e) => e.title.includes('(백업 ')).map((e) => e.title) }
    }, [IDS.e1, IDS.e2])
    expect(await now()).toEqual({ e1: titles[0], e2: '백업 뒤에 고친 내용', copies: [expect.stringMatching(/ \(백업 \d{4}-\d{2}-\d{2}\)$/)] })
    await page.getByRole('button', { name: '실행 취소' }).click()
    await expect.poll(now).toEqual({ e1: null, e2: '백업 뒤에 고친 내용', copies: [] })
  } finally {
    await app.close()
    rmSync(root, { recursive: true, force: true })
  }
  expect(errors).toEqual([])
})

test('데이터베이스가 손상되고 암호를 건 백업만 있어도 앱 안에서 복원한다', async () => {
  const root = mkdtempSync(join(tmpdir(), 'snotion-rescue-'))
  const data = join(root, 'data')
  mkdirSync(data)
  createLegacyData(data)
  const password = '가을 바다 2026!'
  const errors: string[] = []
  try {
    const a = await launchApp(data)
    await a.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
    await a.page.evaluate(([p, w]) => window.snotion.backup.create(p, w), [join(root, '내 백업.snbackup'), password] as const)
    await a.app.close()
    const file = join(data, 'snotion.db')
    const broken = Buffer.concat([Buffer.alloc(4096, 7), readFileSync(file).subarray(4096)])
    writeFileSync(file, broken)
    for (const x of ['-wal', '-shm']) rmSync(`${file}${x}`, { force: true })
    rmSync(join(data, 'AutoBackups'), { recursive: true, force: true })

    // 단추: 백업 폴더 열기, 빈 수첩으로 시작하고 백업 고르기, 끝내기
    process.env['SNOTION_E2E_ANSWERS'] = '1'
    const b = await launchApp(data).finally(() => delete process.env['SNOTION_E2E_ANSWERS'])
    const d = b.page.getByRole('dialog', { name: '백업 및 복원' })
    await expect(d).toBeVisible({ timeout: 15_000 })
    if (process.env['SNOTION_SHOTS']) { await b.page.waitForTimeout(400); await b.page.screenshot({ path: join(process.env['SNOTION_SHOTS'], 'rescue-pick.png') }) }
    const kept = (): boolean => readdirSync(join(data, 'AutoBackups')).filter((n) => n.startsWith('Damaged_')).some((n) => readFileSync(join(data, 'AutoBackups', n, 'snotion.db')).equals(broken))
    expect(kept()).toBe(true)
    await d.getByRole('button', { name: '복원', exact: true }).first().click()
    const ask = b.page.getByRole('dialog', { name: '백업 암호 입력' })
    await ask.getByRole('textbox').or(ask.locator('input')).first().fill(password)
    await ask.getByRole('button', { name: '열기' }).click()
    await b.page.getByRole('dialog', { name: '이 백업으로 복원할까요?' }).getByRole('button', { name: '복원', exact: true }).click()
    await expect(b.page.getByRole('dialog', { name: '복원했습니다' })).toBeVisible({ timeout: 20_000 })
    expect(await b.page.evaluate((id) => window.snotion.entries.get(id).then((e) => e?.content), IDS.e1)).toContain('보고서 작성')
    expect(existsSync(join(data, 'attachments', IDS.e1, '그림 1.png'))).toBe(true)
    expect(kept()).toBe(true)
    await b.app.close()
    errors.push(...a.errors, ...b.errors)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
  expect(errors).toEqual([])
})
