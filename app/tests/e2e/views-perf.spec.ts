/** 기록 1만 건에서 첫 표시와 스크롤을 잰다. `SNOTION_PERF=1`일 때만 실행한다. */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import type { SNotionBridge } from '../../src/shared/api'
import { seed, seedId } from '../unit/views/seed'
import { launchApp } from './launch'

declare const window: Window & { snotion: SNotionBridge }
const COUNT = 10_000
test.skip(!process.env['SNOTION_PERF'], 'SNOTION_PERF=1로 실행')
test.setTimeout(90_000)
/** 누른 뒤 첫 줄이 그려진 다음 프레임까지 */
const opener = (page: Page) => (button: string, wait: string): Promise<number> => page.evaluate(([b, w]) => new Promise<number>((done, fail) => {
  const el = [...document.querySelectorAll<HTMLElement>('nav button, [role="tab"], [role="menuitem"]')].find((x) => (x.innerText.trim().split('\n')[0] || x.getAttribute('aria-label')) === b)
  if (!el) { fail(new Error(`${b} 없음`)); return }
  const t0 = performance.now()
  el.click()
  const look = (): void => { if (document.querySelector(w!)) requestAnimationFrame(() => done(performance.now() - t0)); else if (performance.now() - t0 > 20000) fail(new Error('시간 초과')); else requestAnimationFrame(look) }
  look()
}), [button, wait])
/** 앱을 켜고 아무것도 읽지 않은 때 전체 목록을 연다 */
async function coldList(): Promise<number> {
  const dir = mkdtempSync(join(tmpdir(), 'snotion-perf-'))
  seed(dir, COUNT)
  const { app, page } = await launchApp(dir)
  try {
    await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '모든 기록' }).waitFor()
    return await opener(page)('모든 기록', '[data-testid="list-scroller"] [data-entry-id]')
  } finally { await app.close(); rmSync(dir, { recursive: true, force: true }) }
}

test('기록 1만 건에서 목록·표·보드가 빠르게 열리고 부드럽게 스크롤된다', async () => {
  const cold = await coldList()
  const dir = mkdtempSync(join(tmpdir(), 'snotion-perf-'))
  seed(dir, COUNT)
  const { app, page, errors } = await launchApp(dir)
  try {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setBounds({ width: 1360, height: 860 }))
    await page.waitForTimeout(1500)
    const ipc = await page.evaluate(async () => { const t: number[] = []; for (let i = 0; i < 5; i++) { const a = performance.now(); await window.snotion.entries.list(); t.push(performance.now() - a) } return t.sort((a, b) => a - b)[2]! })
    const open = opener(page)
    /** 프레임마다 px만큼 내리며 프레임 간격을 잰다 */
    const scroll = (sel: string, px: number): Promise<{ p50: number; p95: number; max: number; slow: number; blank: number }> => page.evaluate(([q, step]) => new Promise((done) => {
      const el = document.querySelector<HTMLElement>(q as string)!
      const t: number[] = []
      let last = 0
      let blank = 0
      const tick = (now: number): void => {
        if (last) t.push(now - last)
        last = now
        const r = el.getBoundingClientRect()
        if (!document.elementFromPoint(r.left + 60, r.top + r.height / 2)?.closest('[data-entry-id]')) blank++
        el.scrollTop += step as number
        if (t.length < 180) requestAnimationFrame(tick)
        else { t.sort((a, b) => a - b); done({ p50: t[90]!, p95: t[171]!, max: t[179]!, slow: t.filter((x) => x > 25).length, blank }) }
      }
      requestAnimationFrame(tick)
    }), [sel, px] as const)
    const out: Record<string, unknown> = { ipc, '켠 직후 모든 기록': cold }
    out['목록 첫 표시(조회 포함)'] = await open('모든 기록', '[data-testid="list-scroller"] [data-entry-id]')
    out['목록 스크롤'] = await scroll('[data-testid="list-scroller"]', 240)
    for (const [type, sel] of [['표', 'table-scroller'], ['보드', 'board-scroller']] as const) {
      await page.getByRole('button', { name: '보기 추가' }).click()
      await page.getByRole('menuitem', { name: type, exact: true }).click()
      await page.locator(`[data-testid="${sel}"] [data-entry-id]`).first().waitFor()
      await page.getByRole('tab', { name: '목록' }).click()
      await page.locator('[data-testid="list-scroller"] [data-entry-id]').first().waitFor()
      out[`${type} 첫 표시`] = await open(type, `[data-testid="${sel}"] [data-entry-id]`)
      out[`${type} 스크롤`] = await scroll(type === '표' ? `[data-testid="${sel}"]` : '[data-testid="board-scroller"] section > div:nth-child(2)', 240)
    }
    await open('오늘', 'main h1')
    out['다시 열기(보드)'] = await open('모든 기록', '[data-testid="board-scroller"] [data-entry-id]')
    // 값 하나를 바꾸거나 찾을 때 화면이 멈추는 가장 긴 시간
    const longest = async (act: () => Promise<unknown>): Promise<number> => {
      // 프레임 사이 간격으로 잰다. 측정 자체가 살아 있는지 frames로 확인한다
      await page.evaluate(() => { const w = window as unknown as { __gap: number; __n: number; __on: boolean }; w.__gap = 0; w.__n = 0; w.__on = true; let last = performance.now(); const f = (): void => { const n = performance.now(); w.__gap = Math.max(w.__gap, n - last); w.__n++; last = n; if (w.__on) requestAnimationFrame(f) }; requestAnimationFrame(f) })
      await act()
      await page.waitForTimeout(1200)
      const r = await page.evaluate(() => { const w = window as unknown as { __gap: number; __n: number; __on: boolean }; w.__on = false; return { gap: w.__gap, frames: w.__n } })
      expect(r.frames).toBeGreaterThan(30)
      return r.gap
    }
    for (const type of ['목록', '표', '보드']) {
      await page.getByRole('tab', { name: type }).click()
      await page.waitForTimeout(300)
      out[`${type}: 상태 변경 최장 멈춤`] = await longest(() => page.evaluate((id) => window.snotion.entries.update(id, { status: 'Hold' }), seedId(5)))
      out[`${type}: 찾기 최장 멈춤`] = await longest(async () => { await page.getByLabel('이 보기에서 찾기').pressSequentially('설계 검토', { delay: 60 }) })
      await page.getByLabel('이 보기에서 찾기').fill('')
      await page.waitForTimeout(400)
    }
    out['1만 건 상태 일괄 변경(IPC)'] = await page.evaluate(async () => { const l = await window.snotion.entries.list(); const a = performance.now(); await window.snotion.entries.updateMany(l.map((e) => e.id), { status: 'Done' }); return performance.now() - a })
    for (const [name, sel] of [['달력', '[role="gridcell"] [data-ev]'], ['할 일', '[data-bucket] [data-task]']] as const) out[`${name} 첫 표시`] = await open(name, sel)
    // 출처 링크가 천 개를 넘는 주간 보고서
    out['보고서 첫 표시'] = await open('보고서', 'article h2')
    // 사이드바 아래 메뉴에 있는 화면. 처음 열 때와 다시 열 때를 함께 잰다
    const inMenu = async (name: string, sel: string): Promise<number> => {
      await page.getByRole('button', { name: '정한 것, 파일, 통계' }).click()
      await page.getByRole('menuitem', { name, exact: true }).waitFor()
      return open(name, sel)
    }
    for (const time of ['첫 표시', '다시 열기'])
      for (const [name, sel] of [['정한 것', 'main section[aria-label] h2'], ['통계', 'main svg rect'], ['그래프', 'main canvas']] as const) {
        out[`${name} ${time}`] = await inMenu(name, sel)
        await open('오늘', 'main h1')
      }
    console.log(JSON.stringify(out, (_, v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v), 1))
    expect(errors).toEqual([])
    expect(out['목록 첫 표시(조회 포함)']).toBeLessThan(1500)
    expect(out['표 첫 표시']).toBeLessThan(600)
    expect(out['보드 첫 표시']).toBeLessThan(600)
    expect(out['보고서 첫 표시']).toBeLessThan(1500)
    // 화면이 한 번에 50ms 넘게 멈추지 않는다(app/CLAUDE.md 5절)
    for (const name of ['목록', '표', '보드']) expect(out[`${name}: 상태 변경 최장 멈춤`], name).toBeLessThan(50)
  } finally { await app.close(); rmSync(dir, { recursive: true, force: true }) }
})
