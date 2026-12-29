import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test, type Page } from '@playwright/test'
import { createLegacyData } from '../legacy-fixture'
import { launchApp } from './launch'

const COUNT = 10_000
/** 프로젝트 60개(20개씩 3단계)에 기록 1만 건을 나눠 넣는다 */
function seed(dir: string): void {
  createLegacyData(dir)
  const db = new DatabaseSync(join(dir, 'snotion.db'))
  db.exec('BEGIN')
  const project = db.prepare('INSERT INTO projects (id,name,parent_id,color,sort_order) VALUES (?,?,?,?,?)')
  for (let i = 0; i < 60; i++) project.run(`p${i}`, `과제 ${i}`, i < 20 ? null : `p${i - 20}`, '#3B82F6', i)
  const topics = ['주간 회의', '공정 점검', '출장 보고', '설비 이력', '품질 분석', '고객 대응', '예산 검토', '교육 자료']
  const body = '진행 상황을 정리하고 다음 일정을 확인한다. '.repeat(20)
  const entry = db.prepare('INSERT INTO entries (id,title,content,entry_date,project_id,word_count,updated_at) VALUES (?,?,?,?,?,?,?)')
  for (let i = 0; i < COUNT; i++) {
    const day = new Date(Date.UTC(2024, 0, 1 + (i % 700))).toISOString()
    entry.run(`n${i}`, `${topics[i % topics.length]} ${i}`, body, day.slice(0, 10), `p${i % 60}`, 120, day)
  }
  db.exec('COMMIT')
  db.close()
}
/** 동작을 시작한 때부터 조건을 만족해 화면에 그려질 때까지 (ms) */
async function until(page: Page, act: () => Promise<unknown>, ready: string): Promise<number> {
  await page.evaluate((code) => {
    const w = window as unknown as { __t: Promise<number> }
    w.__t = new Promise((done) => {
      let from = 0
      const mark = (): void => { from ||= performance.now() }
      addEventListener('keydown', mark, { capture: true, once: true })
      addEventListener('mousedown', mark, { capture: true, once: true })
      const ok = new Function(`return ${code}`) as () => boolean
      const tick = (): void => { if (from && ok()) done(performance.now() - from); else requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
    })
  }, ready)
  await act()
  return page.evaluate(() => (window as unknown as { __t: Promise<number> }).__t)
}
const median = (v: number[]): number => Math.round([...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!)

test('기록 1만 건에서 사이드바와 빠른 전환이 바로 반응한다', async () => {
  test.setTimeout(90_000)
  const dir = mkdtempSync(join(tmpdir(), 'snotion-perf-'))
  seed(dir)
  const { app, page, errors } = await launchApp(dir)
  const result: Record<string, number> = {}
  try {
    await expect(page.getByRole('treeitem', { name: '과제 0', exact: true })).toBeVisible({ timeout: 30_000 })
    result['첫 화면'] = Math.round(await page.evaluate(() => performance.now()))
    await page.waitForTimeout(1500)

    const count = '[...document.querySelectorAll("[role=treeitem][data-kind=entry]")].length'
    const expand: number[] = []
    for (let i = 0; i < 5; i++) {
      const row = page.getByRole('treeitem', { name: `과제 ${i}`, exact: true })
      await row.scrollIntoViewIfNeeded()
      await row.focus()
      const before = await page.evaluate((c) => new Function(`return ${c}`)() as number, count)
      expand.push(await until(page, () => page.keyboard.press('ArrowRight'), `${count} > ${before}`))
      await page.keyboard.press('ArrowLeft')
      await page.waitForTimeout(80)
    }
    result['프로젝트 펼치기'] = median(expand)

    const option = 'document.querySelectorAll("[role=option]").length > 0'
    result['빠른 전환 처음 열기'] = Math.round(await until(page, () => page.keyboard.press('ControlOrMeta+K'), option))
    const typed: number[] = []
    for (const ch of ['공', '정', ' ', '9', '9']) {
      const value = JSON.stringify((await page.getByRole('combobox').inputValue()) + ch)
      typed.push(await until(page, () => page.keyboard.press('Shift').then(() => page.keyboard.insertText(ch)), `document.querySelector("[role=dialog] [role=combobox]").value === ${value} && document.querySelector("[role=option]")?.textContent.includes("공정")`))
    }
    result['빠른 전환 입력'] = median(typed)
    result['빠른 전환 입력 최대'] = Math.round(Math.max(...typed))
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    result['빠른 전환 다시 열기'] = Math.round(await until(page, () => page.keyboard.press('ControlOrMeta+K'), option))
    await page.keyboard.press('Escape')

    // 기록을 고친 직후: 목록을 다시 읽는 동안에도 입력이 밀리지 않아야 한다
    await page.evaluate(() => window.snotion.entries.update('n1', { title: '고친 제목' }))
    result['고친 뒤 다시 열기'] = Math.round(await until(page, () => page.keyboard.press('ControlOrMeta+K'), option))
    const busy: number[] = []
    for (const ch of ['고', '친', ' ', '제', '목']) {
      const value = JSON.stringify((await page.getByRole('combobox').inputValue()) + ch)
      busy.push(await until(page, () => page.keyboard.press('Shift').then(() => page.keyboard.insertText(ch)), `document.querySelector("[role=dialog] [role=combobox]").value === ${value}`))
    }
    result['고친 뒤 입력 최대'] = Math.round(Math.max(...busy))
    await expect(page.getByRole('option').first()).toContainText('고친 제목')
    await page.keyboard.press('Escape')

    await page.keyboard.press('ControlOrMeta+Shift+F')
    await page.keyboard.insertText('품질 분석')
    result['전체 검색'] = Math.round(await page.evaluate(async () => { const t = performance.now(); await window.snotion.search.query({ text: '품질 분석', archiveMode: 'active', limit: 100 }); return performance.now() - t }))
    await page.keyboard.press('Escape')
    result['DOM 줄 수'] = await page.getByRole('treeitem').count()
    console.log(JSON.stringify(result))
    expect(errors).toEqual([])
    // 느린 검사 환경을 감안한 상한. 실제 값은 출력으로 확인한다
    expect(result['프로젝트 펼치기']).toBeLessThan(300)
    expect(result['빠른 전환 입력']).toBeLessThan(150)
    expect(result['빠른 전환 처음 열기']).toBeLessThan(1000)
    expect(result['DOM 줄 수']).toBeLessThan(120)
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
