/** 지우는 확인 창: 초점은 [취소]에 있고, 단추나 메뉴에서 Enter를 누른 채로 있어도 지워지지 않는다 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, type Locator, type Page, test } from '@playwright/test'
import { createLegacyData, IDS } from '../legacy-fixture'
import { launchApp } from './launch'

type Launched = Awaited<ReturnType<typeof launchApp>> & { dir: string }
/** 옛 자료에 태그 ‘출장’을 더하고 켠다 */
async function start(): Promise<Launched> {
  const dir = mkdtempSync(join(tmpdir(), 'snotion-confirm-'))
  createLegacyData(dir)
  const db = new DatabaseSync(join(dir, 'snotion.db'))
  db.prepare('INSERT INTO tags (id,name,color) VALUES (?,?,?)').run('bbbbbbbb-0000-4000-8000-000000000002', '출장', '#10B981')
  db.close()
  const s = await launchApp(dir)
  await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  return { ...s, dir }
}
async function done({ app, dir, errors }: Launched): Promise<void> {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
}
/** 휴지통을 열고, 지운 기록을 둘로 늘려 둔다 */
async function trashView(p: Page): Promise<(title: string) => Locator> {
  await p.getByRole('button', { name: '휴지통', exact: true }).click()
  return (title) => p.locator('[data-trash-id]').filter({ hasText: title }).getByRole('button', { name: '영구 삭제' })
}
/** from에서 시작해 Enter를 누른 채로 둔다. 되풀이되는 Enter는 새로 뜬 창의 단추에 간다 */
async function holdEnter(p: Page, from: Locator, ask: string): Promise<void> {
  await from.focus()
  await p.keyboard.down('Enter')
  await expect(p.getByRole('dialog', { name: ask })).toBeVisible()
  for (let i = 0; i < 6; i++) {
    await p.keyboard.down('Enter')
    await p.waitForTimeout(80)
  }
  await p.keyboard.up('Enter')
  // 되풀이된 Enter는 아무것도 누르지 않아 창이 그대로 떠 있다
  const d = p.getByRole('dialog', { name: ask })
  await expect(d.getByRole('button', { name: '취소' })).toBeFocused()
  await p.keyboard.press('Escape')
  await expect(d).toBeHidden()
}
/** 창을 다시 열어 초점과 단추 모양을 보고 Esc로 닫는다 */
async function look(p: Page, open: () => Promise<void>, ask: string, button: string): Promise<void> {
  await open()
  const d = p.getByRole('dialog', { name: ask })
  await expect(d.getByRole('button', { name: '취소' })).toBeFocused()
  await expect(d.getByRole('button', { name: button, exact: true })).toHaveClass(/danger/)
  await p.keyboard.press('Escape')
  await expect(d).toBeHidden()
}

test('지우는 확인 창은 Enter를 누르고 있어도 지우지 않는다', async () => {
  test.setTimeout(60_000)
  const x = await start()
  const { page: p, dir } = x
  const tree = p.getByRole('tree')
  const item = (name: string): Locator => tree.getByRole('treeitem', { name, exact: true })
  const menu = async (on: Locator, name: string): Promise<Locator> => {
    await on.click({ button: 'right' })
    return p.getByRole('menuitem', { name, exact: true })
  }
  const tagCount = (): Promise<number> => p.evaluate(() => window.snotion.tags.list().then((l) => l.length))

  // 휴지통의 영구 삭제
  await p.getByRole('button', { name: '휴지통', exact: true }).click()
  const purge = p.locator(`[data-trash-id="${IDS.e4}"]`).getByRole('button', { name: '영구 삭제' })
  await holdEnter(p, purge, '‘지운 기록’ 기록을 영구 삭제할까요?')
  expect(await p.evaluate((id) => window.snotion.entries.get(id).then((e) => !!e), IDS.e4)).toBe(true)
  await look(p, () => purge.click(), '‘지운 기록’ 기록을 영구 삭제할까요?', '영구 삭제')

  // 태그 삭제
  await p.getByRole('region', { name: '자주 쓰는 태그' }).getByRole('button', { name: /^모두 \d+개$/ }).click()
  await holdEnter(p, await menu(item('출장'), '삭제'), '‘출장’ 태그를 삭제할까요?')
  await look(p, async () => (await menu(item('출장'), '삭제')).click(), '‘출장’ 태그를 삭제할까요?', '태그 삭제')

  // 태그 합치기. 되돌릴 수 없어 지우는 창과 같다
  const into = async (): Promise<Locator> => {
    await (await menu(item('출장'), '다른 태그와 합치기')).press('ArrowRight')
    return p.getByRole('menuitem', { name: '업무/회의' })
  }
  const merge = '‘출장’을(를) ‘업무/회의’에 합칠까요?'
  await holdEnter(p, await into(), merge)
  await look(p, async () => (await into()).click(), merge, '합치기')
  expect(await tagCount()).toBe(2)

  // 프로젝트 삭제
  await holdEnter(p, await menu(item('ORB 업무'), '삭제'), '‘ORB 업무’ 프로젝트를 삭제할까요?')
  await expect(item('ORB 업무')).toBeVisible()

  // 다른 창(백업 및 복원) 위에 뜬 확인 창
  await p.evaluate((path) => window.snotion.backup.create(path), join(dir, 'backups', 'SNotion_backup_20261201_090000.zip'))
  await p.keyboard.press('ControlOrMeta+Shift+P')
  await p.getByRole('dialog').getByRole('combobox').fill('>백업 및 복원')
  await p.getByRole('option').first().click()
  const backups = p.getByRole('dialog', { name: '백업 및 복원' })
  const before = await p.evaluate(() => window.snotion.backup.list().then((l) => l.length))
  const drop = async (): Promise<Locator> => {
    await backups.getByRole('button', { name: '더 보기' }).first().click()
    return p.getByRole('menuitem', { name: '지우기' })
  }
  await holdEnter(p, await drop(), '이 백업을 지울까요?')
  await look(p, async () => (await drop()).click(), '이 백업을 지울까요?', '지우기')
  expect(await p.evaluate(() => window.snotion.backup.list().then((l) => l.length))).toBe(before)
  expect(before).toBeGreaterThan(0)
  await done(x)
})

test('키보드로 취소하면 초점이 확인 창을 열기 전 자리로 돌아간다', async () => {
  test.setTimeout(60_000)
  const x = await start()
  const { page: p, dir } = x
  const item = (name: string): Locator => p.getByRole('tree').getByRole('treeitem', { name, exact: true })
  const ask = (name: string | RegExp): Locator => p.getByRole('dialog', { name })
  /** 뜬 창의 [취소]에서 Enter */
  const cancel = async (name: string | RegExp): Promise<void> => {
    await expect(ask(name).getByRole('button', { name: '취소' })).toBeFocused()
    await p.keyboard.press('Enter')
    await expect(ask(name)).toHaveCount(0)
  }

  // 단추
  await p.evaluate((id) => window.snotion.entries.remove([id]), IDS.e2)
  const purge = await trashView(p)
  await purge('지운 기록').focus()
  await p.keyboard.press('Enter')
  await cancel('‘지운 기록’ 기록을 영구 삭제할까요?')
  await expect(purge('지운 기록')).toBeFocused()

  // 확인 창 위에 뜬 확인 창. 위의 것을 취소하면 아래 창의 [취소]로, 아래 것을 취소하면 처음 자리로
  await p.keyboard.press('Enter')
  await expect(ask('‘지운 기록’ 기록을 영구 삭제할까요?').getByRole('button', { name: '취소' })).toBeFocused()
  // 창 뒤는 화면 읽기에서 숨어 있어 모양으로 찾아 누른다
  await p.locator(`[data-trash-id="${IDS.e2}"] button`, { hasText: '영구 삭제' }).evaluate((el: HTMLElement) => el.click())
  await cancel('‘설계 문서’ 기록을 영구 삭제할까요?')
  await cancel('‘지운 기록’ 기록을 영구 삭제할까요?')
  await expect(purge('지운 기록')).toBeFocused()

  // 사이드바의 메뉴에서 연 창은 메뉴를 연 줄로
  await p.getByRole('region', { name: '자주 쓰는 태그' }).getByRole('button', { name: /^모두 \d+개$/ }).click()
  await item('출장').focus()
  await p.keyboard.press('Shift+F10')
  await p.getByRole('menuitem', { name: '삭제', exact: true }).press('Enter')
  await cancel('‘출장’ 태그를 삭제할까요?')
  await expect(item('출장')).toBeFocused()

  // 그사이 그 줄이 사라지면(다른 곳에서 지움) 남아 있는 부모 쪽으로
  await p.keyboard.press('Shift+F10')
  await p.getByRole('menuitem', { name: '삭제', exact: true }).press('Enter')
  await expect(ask('‘출장’ 태그를 삭제할까요?')).toBeVisible()
  await p.evaluate(() => window.snotion.tags.remove('bbbbbbbb-0000-4000-8000-000000000002'))
  // 창 뒤는 화면 읽기에서 숨어 있어 모양으로 센다
  await expect(p.locator('[role="treeitem"]', { hasText: '출장' })).toHaveCount(0)
  await cancel('‘출장’ 태그를 삭제할까요?')
  await expect.poll(() => p.evaluate(() => !!document.activeElement?.closest('[role="tree"]'))).toBe(true)

  // 다른 창 위에서 연 창은 그 창의 단추로
  await p.evaluate((path) => window.snotion.backup.create(path), join(dir, 'backups', 'SNotion_backup_20261201_090000.zip'))
  await p.keyboard.press('ControlOrMeta+Shift+P')
  await p.getByRole('dialog').getByRole('combobox').fill('>백업 및 복원')
  await p.keyboard.press('Enter')
  const more = ask('백업 및 복원').getByRole('button', { name: '더 보기' }).first()
  await more.focus()
  await p.keyboard.press('Enter')
  await p.getByRole('menuitem', { name: '지우기' }).press('Enter')
  await cancel('이 백업을 지울까요?')
  await expect(more).toBeFocused()
  await done(x)
})

test('이름을 묻는 창이 열리자마자 친 글은 지워지지 않는다', async () => {
  const x = await start()
  const p = x.page
  await p.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '모든 기록' }).click()
  await p.getByRole('button', { name: '보기 추가' }).click()
  await p.getByRole('menuitem', { name: '보드' }).click()
  await expect(p.getByRole('tablist', { name: '보기' }).getByRole('tab')).toHaveCount(2)
  // 화면을 그릴 차례가 늦게 오는 컴퓨터를 흉내 낸다
  await p.evaluate(() => { window.requestAnimationFrame = (f) => window.setTimeout(() => f(performance.now()), 600) })
  await p.getByRole('tablist', { name: '보기' }).getByRole('tab', { selected: true }).click({ button: 'right' })
  await p.getByRole('menuitem', { name: '이름 바꾸기' }).press('Enter')
  const name = p.getByRole('dialog').getByRole('textbox')
  await expect(name).toBeFocused()
  await p.keyboard.type('진행')
  await p.waitForTimeout(900)
  await p.keyboard.type(' 현황')
  // 원래 이름은 골라져 있어 첫 글자에 바뀌고, 그 뒤에 친 글은 모두 남는다
  await expect(name).toHaveValue('진행 현황')
  await done(x)
})
