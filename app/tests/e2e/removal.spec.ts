/** 첨부, 프로젝트, 속성을 지우고 알림에서 되돌리기 */
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { createLegacyData, IDS } from '../legacy-fixture'
import { launchApp } from './launch'

test('첨부, 프로젝트, 속성을 지운 뒤 되돌린다', async () => {
  test.setTimeout(60_000)
  const root = mkdtempSync(join(tmpdir(), 'snotion-removal-'))
  const data = join(root, 'data')
  mkdirSync(data)
  createLegacyData(data)
  const { app, page, errors } = await launchApp(data)
  page.setDefaultTimeout(8000)
  const shot = async (name: string): Promise<void> => { if (!process.env['SNOTION_SHOTS']) return; await page.waitForTimeout(400); await page.screenshot({ path: join(process.env['SNOTION_SHOTS'], `${name}.png`) }) }
  const command = async (id: string, arg?: string): Promise<void> => {
    const w = await app.browserWindow(page)
    await w.evaluate((x, p) => x.webContents.send('snotion:event', 'command', p), { id, arg })
  }
  const undo = async (text: string): Promise<void> => {
    // 앞에서 띄운 알림이 아직 남아 있을 수 있다
    await page.locator('[data-toast]').filter({ hasText: text }).getByRole('button', { name: '실행 취소' }).click()
  }
  try {
    await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
    const def = await page.evaluate(async ([entry, project]) => {
      const d = await window.snotion.properties.saveDef({ name: '담당', type: 'text', projectId: project! })
      await window.snotion.properties.setValue(entry!, d.id, '김하늘')
      return d.id
    }, [IDS.e1, IDS.projA])
    const file = join(data, 'attachments', IDS.e1, '그림 1.png')
    const value = (): Promise<unknown> => page.evaluate(([e, d]) => window.snotion.properties.values([e!]).then((v) => v[e!]?.[d!] ?? null), [IDS.e1, def])

    // 첨부: 되돌릴 수 있다고 알리고, 파일까지 돌아온다
    await command('open_entry', IDS.e1)
    const panel = page.getByRole('complementary', { name: '정보 패널' })
    if (!(await panel.isVisible())) await page.getByRole('button', { name: '정보 패널', exact: true }).click()
    await panel.getByRole('button', { name: '첨부 파일' }).click()
    await panel.getByRole('button', { name: '파일 삭제' }).click()
    const ask = page.getByRole('dialog', { name: '‘그림 1.png’ 파일을 삭제할까요?' })
    await expect(ask).toContainText('본문에 넣은 이 파일도 더 이상 보이지 않습니다. 파일은 휴지통에 30일 동안 남습니다.')
    await shot('remove-file')
    await ask.getByRole('button', { name: '파일 삭제' }).click()
    await expect.poll(() => existsSync(file)).toBe(false)
    await undo('‘그림 1.png’ 파일을 휴지통으로 옮겼습니다.')
    await expect.poll(() => existsSync(file)).toBe(true)

    // 다른 기록이 함께 쓰는 파일은 남긴다
    const other = await page.evaluate(async (e1) => {
      const [a] = await window.snotion.attachments.list(e1)
      return (await window.snotion.entries.create({ title: '같은 그림', content: `![그림](${a!.ref})` })).id
    }, IDS.e1)
    await panel.getByRole('button', { name: '파일 삭제' }).click()
    const take = page.getByRole('dialog', { name: '‘그림 1.png’ 파일을 목록에서 뺄까요?' })
    await expect(take).toContainText('다른 기록도 이 파일을 쓰고 있어')
    await take.getByRole('button', { name: '목록에서 빼기' }).click()
    await expect(page.getByText('‘그림 1.png’ 파일을 목록에서 뺐습니다.')).toBeVisible()
    expect(existsSync(file)).toBe(true)
    await page.evaluate((id) => window.snotion.entries.remove([id]), other)

    // 프로젝트: 함께 지워지는 속성을 알리고, 되돌리면 값과 소속이 돌아온다
    await page.getByRole('treeitem', { name: /ORB 업무/ }).first().click({ button: 'right' })
    await page.getByRole('menuitem', { name: '삭제' }).click()
    const project = page.getByRole('dialog', { name: '‘ORB 업무’ 프로젝트를 삭제할까요?' })
    await expect(project).toContainText('이 프로젝트의 속성 1개에 적은 값도 지웁니다.')
    await shot('remove-project')
    await project.getByRole('button', { name: '프로젝트 삭제' }).click()
    await expect.poll(value).toBeNull()
    await undo('‘ORB 업무’ 프로젝트를 삭제했습니다.')
    await expect.poll(value).toBe('김하늘')
    expect(await page.evaluate((id) => window.snotion.entries.get(id).then((e) => e?.projectId), IDS.e1)).toBe(IDS.projA)

    // 속성: 값까지 되돌린다
    await page.getByRole('button', { name: '담당 속성 메뉴' }).first().click()
    await page.getByRole('menuitem', { name: '속성 삭제' }).click()
    const prop = page.getByRole('dialog', { name: '‘담당’ 속성을 삭제할까요?' })
    await shot('remove-property')
    await prop.getByRole('button', { name: '속성 삭제' }).click()
    await expect.poll(value).toBeNull()
    await undo('‘담당’ 속성을 삭제했습니다.')
    await expect.poll(value).toBe('김하늘')
  } finally {
    await app.close()
    rmSync(root, { recursive: true, force: true })
  }
  expect(errors).toEqual([])
})

test('지운 첨부를 휴지통에서 복원하고, 영구 삭제는 확인을 받는다', async () => {
  test.setTimeout(60_000)
  const root = mkdtempSync(join(tmpdir(), 'snotion-files-'))
  const data = join(root, 'data')
  mkdirSync(data)
  createLegacyData(data)
  const { app, page, errors } = await launchApp(data)
  page.setDefaultTimeout(8000)
  const shot = async (name: string): Promise<void> => { if (!process.env['SNOTION_SHOTS']) return; await page.waitForTimeout(400); await page.screenshot({ path: join(process.env['SNOTION_SHOTS'], `${name}.png`) }) }
  const list = (): Promise<string[]> => page.evaluate((e) => window.snotion.attachments.list(e).then((l) => l.map((a) => a.fileName)), IDS.e1)
  const locked = (v: boolean): Promise<unknown> => page.evaluate(([e, isLocked]) => window.snotion.entries.update(e as string, { isLocked: isLocked as boolean }), [IDS.e1, v] as const)
  try {
    await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
    const file = join(data, 'attachments', IDS.e1, '그림 1.png')
    const side = page.getByRole('navigation', { name: '사이드바' })
    await side.getByRole('button', { name: /^휴지통/ }).click()
    await expect(page.getByRole('main').getByRole('heading', { name: '휴지통' })).toBeVisible()
    await expect(page.getByRole('radiogroup', { name: '휴지통 종류' })).toHaveCount(0)

    // 지우면 종류를 나누어 보인다
    await page.evaluate((e) => window.snotion.attachments.list(e).then((l) => window.snotion.attachments.remove(l[0]!.id)), IDS.e1)
    const kinds = page.getByRole('radiogroup', { name: '휴지통 종류' })
    await kinds.getByRole('radio', { name: '첨부 파일 1' }).click()
    const row = page.locator('[data-trash-file="그림 1.png"]')
    await expect(row).toContainText('30일 남음')
    expect(existsSync(file)).toBe(false)
    await row.hover()
    await shot('trash-files')

    // 잠긴 기록에는 붙이지 않고 이유를 알린다
    await locked(true)
    await row.getByRole('button', { name: '복원' }).click()
    await expect(page.locator('[data-toast]').filter({ hasText: '잠금을 해제한 뒤 다시 하세요' })).toBeVisible()
    await expect(row).toBeVisible()
    await locked(false)

    await row.hover()
    await row.getByRole('button', { name: '복원' }).click()
    await expect(kinds).toHaveCount(0)
    expect(existsSync(file)).toBe(true)
    expect(await list()).toContain('그림 1.png')
    await page.locator('[data-toast]').filter({ hasText: '기록에 복원했습니다' }).getByRole('button', { name: '기록 열기' }).click()
    // 본문의 그림이 다시 보인다
    await expect.poll(() => page.locator('[data-body] img[alt="그림 1.png"]').evaluate((i) => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)

    await page.evaluate((e) => window.snotion.attachments.list(e).then((l) => window.snotion.attachments.remove(l[0]!.id)), IDS.e1)
    await side.getByRole('button', { name: /^휴지통/ }).click()
    await kinds.getByRole('radio', { name: '첨부 파일 1' }).click()
    await page.getByRole('main').getByRole('button', { name: '비우기' }).click()
    const ask = page.getByRole('dialog', { name: '‘그림 1.png’ 파일을 영구 삭제할까요?' })
    await ask.getByRole('button', { name: '취소' }).click()
    await expect(row).toBeVisible()
    await row.hover()
    await row.getByRole('button', { name: '영구 삭제' }).click()
    await ask.getByRole('button', { name: '영구 삭제' }).click()
    await expect(kinds).toHaveCount(0)
    expect(await page.evaluate(() => window.snotion.attachments.trash())).toEqual([])
    // 기록은 비우지 않는다
    await expect(page.locator('[data-trash-id]')).not.toHaveCount(0)
  } finally {
    await app.close()
    rmSync(root, { recursive: true, force: true })
  }
  // 잠긴 기록에 복원하려던 오류는 일부러 낸 것이다
  expect(errors.filter((e) => !e.includes('기록이 잠겨 있습니다'))).toEqual([])
})
