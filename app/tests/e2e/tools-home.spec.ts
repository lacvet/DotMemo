/** '도구' 화면. 최근 작업과 네 도구는 부품 모음 화면(parts/)에서, 앱에 붙은 것은 앱에서 본다 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, type Locator, test } from '@playwright/test'
import { launchApp } from './launch'
import { contrasts, THEMES } from './parts/contrast'
import { openParts, type Parts } from './parts/rig'

test.describe.configure({ mode: 'default' })

test.describe('도구가 모두 붙은 때', () => {
  let p: Parts
  test.beforeAll(async () => { test.setTimeout(90_000); p = await openParts() })
  test.afterAll(() => p.close())
  test.afterEach(() => { expect(p.errors.splice(0)).toEqual([]) })
  const logged = (name: string): Promise<unknown[]> => p.page.evaluate((n) => window.log.filter(([k]) => k === n).map(([, v]) => v), name)
  const work = (name: string): Locator => p.page.getByRole('region', { name: '최근 작업' }).getByRole('listitem').filter({ hasText: name })

  const card = (name: string): Locator => p.page.getByRole('article', { name, exact: true })

  test('이름과 다른 방법, 간단과 전문가, 바로 하기가 저마다 맞는 일을 부른다', async () => {
    await p.open('tools-4', { width: 1180 })
    await expect(p.page.getByRole('article')).toHaveCount(2)
    const picture = card('그림')
    await expect(picture.locator('small')).toHaveText(['1 찍기', '2 고치기', '3 남기기'])
    await expect(card('영상').locator('small')).toHaveText(['1 찍기', '2 고치기', '3 남기기'])
    await expect(picture.getByText('Ctrl+Alt+X')).toBeVisible()
    await picture.getByRole('button', { name: '화면 캡처', exact: true }).click()
    await picture.getByRole('button', { name: '창 캡처' }).click()
    await picture.getByRole('button', { name: '화면 캡처 더 보기' }).click()
    await p.page.getByRole('menuitem', { name: '몇 초 뒤 화면 캡처' }).click()
    await picture.getByRole('button', { name: /^간단/ }).click()
    for (const name of ['이름 가리고 캡처', '긴 화면을 한 장으로']) await picture.getByRole('button', { name }).click()
    expect(await logged('capture')).toEqual([['palette', 'alone'], ['window', 'alone'], ['delay', 'alone'], ['palette', 'alone', 'mark'], ['palette', 'alone', 'cover'], ['scroll', 'alone']])
    await picture.getByRole('button', { name: /^전문가/ }).click()
    for (const name of ['배경 지우기', '비뚤어진 사진 바로잡기']) await picture.getByRole('button', { name, exact: true }).click()
    expect(await logged('paint')).toEqual([['alone'], ['alone', 'cut'], ['alone', 'quad']])
    await picture.getByRole('button', { name: '그림 폴더 열기' }).click()
    expect(await logged('openDir')).toEqual([['capture']])
  })
  test('있는 녹화에 하는 일은 어느 녹화인지 고르고, 고른 모드는 적어 둔다', async () => {
    await p.open('tools-4', { width: 1180 })
    const film = card('영상')
    const mode = (): Promise<string | null> => p.page.evaluate(() => localStorage.getItem('video-expert'))
    await film.getByRole('button', { name: /^전문가/ }).click()
    expect(await mode()).toBe('1')
    await film.getByRole('button', { name: /^간단/ }).click()
    expect(await mode()).toBe('0')
    expect(await logged('video')).toEqual([['alone'], ['alone']])
    await expect(work('화면 녹화')).toBeVisible()
    for (const [name, item] of [['녹화에 자막 넣기', /^화면 녹화 2026/], ['앞뒤 잘라 내기', '파일 고르기…'], ['화면 속 이름 가리기', '새로 녹화하기']] as const) {
      await film.getByRole('button', { name }).click()
      await p.page.getByRole('menuitem', { name: item }).click()
    }
    expect([await logged('open'), await logged('pick'), await logged('record')]).toEqual([[['record:b', 'caption']], [['video', 'trim']], [['again', 'alone']]])
  })
  test('키보드만으로 찍기, 고치기, 남기기, 바로 하기, 최근 작업의 차례로 간다', async () => {
    await p.open('tools-4', { width: 1180 })
    await expect(work('창고 배치도')).toBeVisible()
    const next = async (n: number): Promise<string[]> => {
      const names: string[] = []
      for (let i = 0; i < n; i++) {
        await p.page.keyboard.press('Tab')
        names.push(await p.page.evaluate(() => document.activeElement!.getAttribute('aria-label') ?? document.activeElement!.textContent!))
      }
      return names
    }
    expect(await next(15)).toEqual(['화면 캡처', '화면 캡처 단축키 Ctrl+Alt+X', '영역 캡처', '창 캡처', '화면 전체 캡처', '화면 캡처 더 보기',
      '그림 편집', '간단찍은 자리에서 화살표, 글, 가리기', '전문가레이어, 배경 지우기, 색 맞추기', '그림 폴더 열기',
      '이름 가리고 캡처', '화면 글자 복사', '긴 화면을 한 장으로', '배경 지우기', '비뚤어진 사진 바로잡기'])
    expect(await next(12)).toEqual(['화면 녹화', '영역 녹화', '창 녹화', '화면 전체 녹화', '화면 녹화 더 보기',
      '동영상 편집', '간단자르고, 가리고, 자막 넣기', '전문가여러 줄, 장면 전환, 효과, 소리', '비디오 폴더 열기', '녹화에 자막 넣기', '앞뒤 잘라 내기', '화면 속 이름 가리기'])
    await p.page.keyboard.press('Tab')
    await p.page.keyboard.press('Enter')
    expect(await logged('open')).toEqual([['paint:draft']])
  })
  test('없는 도구의 단계와 일은 빠지고 번호를 다시 매긴다', async () => {
    await p.open('tools-1', { width: 1180 })
    await expect(p.page.getByRole('article')).toHaveCount(1)
    await expect(card('그림').locator('small')).toHaveText(['1 찍기', '2 남기기'])
    await expect(p.page.getByRole('group', { name: '그림 바로 하기' }).getByRole('button')).toHaveText(['이름 가리고 캡처', '화면 글자 복사', '긴 화면을 한 장으로'])
    // 표의 차례는 캡처, 녹화, 그림 편집, 동영상 편집이다
    await p.open('tools-2', { width: 1180 })
    await expect(card('영상').locator('small')).toHaveText(['1 찍기', '2 남기기'])
    await expect(p.page.getByRole('group', { name: '영상 바로 하기' })).toHaveCount(0)
  })
  test('최근 작업을 다시 열고, 폴더에서 보고, 목록에서 뺀다', async () => {
    await p.open('tools-4', { width: 1180 })
    await expect(work('창고 배치도')).toContainText('이어서 하기')
    await work('화면 캡처 2026-12-25').locator('img').first().click({ force: true })
    await work('화면 캡처 2026-12-25').getByRole('button', { name: '더 보기' }).click()
    await p.page.getByRole('menuitem', { name: '폴더에서 보기' }).click()
    expect([await logged('open'), await logged('reveal')]).toEqual([[['capture:a']], [['capture:a']]])
    await work('화면 캡처 2026-12-25').click({ button: 'right' })
    await p.page.getByRole('menuitem', { name: '목록에서 빼기' }).click()
    await expect(work('화면 캡처 2026-12-25')).toHaveCount(0)
    await expect(p.page.getByText('목록에서 뺐습니다. 파일은 그대로 있습니다.')).toBeVisible()
  })
  test('옮겨진 파일은 그렇다고 알리고, 열지 않고 빼기만 한다', async () => {
    await p.open('tools-4', { width: 1180 })
    const gone = work('화면 캡처 2026-12-24 0921')
    await expect(gone).toContainText('파일을 옮겼거나 지웠습니다')
    await gone.getByRole('button', { name: '더 보기' }).click()
    await expect(p.page.getByRole('menuitem')).toHaveText(['목록에서 빼기'])
  })
  test('열두 개까지 보이고, 나머지는 누르면 보인다', async () => {
    await p.open('tools-4', { width: 1180 })
    const all = p.page.getByRole('region', { name: '최근 작업' }).getByRole('listitem')
    await expect(all).toHaveCount(12)
    await p.page.getByRole('button', { name: '3개 더 보기' }).click()
    await expect(all).toHaveCount(15)
  })
  test('비었으면 무엇이 모이는지 알린다', async () => {
    await p.open('tools-1', { width: 1180, query: '?empty' })
    await expect(p.page.getByText('최근 작업이 없습니다')).toBeVisible()
  })
  for (const theme of THEMES) {
    test(`${theme}: 카드와 띠의 글자가 색이 번진 바탕에서도 4.5:1 이상이다`, async () => {
      for (const view of ['tools-4', 'strip-4']) {
        await p.open(view, { width: 1180, theme })
        await expect(p.page.locator('img').first()).toBeVisible()
        const read = await contrasts(p.page, view === 'tools-4' ? 'article' : 'main')
        expect(read.length).toBeGreaterThan(8)
        if (process.env['SNOTION_NUMBERS']) console.log(theme, view, read.slice(0, 5).map((x) => `${x.text} ${x.ratio}`).join(' | '))
        expect(read.filter((x) => x.ratio < 4.5), view).toEqual([])
      }
    })
  }
  for (const width of [460, 640, 720, 900, 1000, 1100, 1700]) {
    test(`폭 ${width}에서 넘치거나 겹치지 않는다`, async () => {
      for (const n of [1, 2, 3, 4]) {
        await p.open(`tools-${n}`, { width })
        await expect(p.page.getByRole('article')).toHaveCount(n > 1 ? 2 : 1)
        const bad = await p.page.evaluate(() => {
          const out: string[] = []
          for (const card of document.querySelectorAll('article')) {
            const own = card.getBoundingClientRect()
            const parts = [...card.querySelectorAll<HTMLElement>('h2, small, button, p, li > span:first-child')].filter((e) => e.checkVisibility())
            for (const e of parts) {
              const b = e.getBoundingClientRect()
              if (b.left < own.left || b.right > own.right || b.bottom > own.bottom) out.push(`카드 밖: ${e.textContent}`)
              if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push(`넘침: ${e.textContent}`)
            }
            for (const [i, a] of parts.entries()) for (const b of parts.slice(i + 1)) {
              if (a.contains(b) || b.contains(a)) continue
              const [x, y] = [a.getBoundingClientRect(), b.getBoundingClientRect()]
              if (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) out.push(`겹침: ${a.textContent} / ${b.textContent}`)
            }
          }
          return out
        })
        expect(bad, `도구 ${n}개`).toEqual([])
      }
    })
  }
})

test('앱에서는 사이드바와 명령 창에서 열리고, 다시 켜도 그 탭이 남는다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'snotion-tools-'))
  let a = await launchApp(dir)
  const item = a.page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '도구', exact: true })
  const title = (): Locator => a.page.getByRole('heading', { name: '도구', level: 1 })
  await item.click()
  await expect(item).toHaveAttribute('aria-current', 'page')
  await expect(a.page.getByRole('region', { name: '도구', exact: true }).getByRole('article')).toHaveCount(5)
  await a.page.getByRole('button', { name: '달력', exact: true }).click()
  await expect(title()).toHaveCount(0)
  await a.page.keyboard.press('ControlOrMeta+Shift+P')
  await a.page.getByRole('dialog').getByRole('combobox').fill('>도구와')
  await a.page.getByRole('option', { name: /^도구와 최근 작업/ }).first().click()
  await expect(title()).toBeVisible()
  await expect.poll(() => a.page.evaluate(() => window.snotion.settings.all().then((x) => x['v5_tabs']))).toContain('"type":"tools"')
  expect(a.errors).toEqual([])
  await a.app.close()
  a = await launchApp(dir)
  await expect(title()).toBeVisible()
  await a.app.close()
  rmSync(dir, { recursive: true, force: true })
})
