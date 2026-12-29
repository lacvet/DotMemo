/** 저장소 첫 화면에 둘 오픈소스 고지를 만든다. 앱의 ‘오픈소스 라이선스’ 화면이 읽는 목록을 영어로 그대로 옮긴다 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import type { SNotionBridge } from '../../shared/api'
import { LANG_KEY } from '../../shared/i18n/langs'
import { countLicenses } from '../../shared/licenses'
import { launchApp } from '../../../tests/e2e/launch'

declare const window: Window & { snotion: SNotionBridge }
const LINE = '='.repeat(72)
const HEAD = `DotMemo itself is under the MIT license (see LICENSE).
It includes the open source software, fonts and models below, each under its own license.
The app shows the same list in its open source licenses screen.`

test('notices', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dotmemo-notices-'))
  const { app, page } = await launchApp(dir)
  try {
    const items = await page.evaluate(async (key) => {
      await window.snotion.settings.set(key, 'en')
      return window.snotion.licenses.list()
    }, LANG_KEY)
    expect(items.length).toBeGreaterThan(100)
    expect(items.filter((x) => !x.text.trim() || /[가-힣]/.test(x.name + (x.inside ?? ''))).map((x) => x.name)).toEqual([])
    const counts = countLicenses(items).map(([name, n]) => `${name}: ${n}`).join(', ')
    const parts = items.map((x) => `${LINE}\n${`${x.name} ${x.version}`.trim()}  [${x.license}]${x.inside ? `  in: ${x.inside}` : ''}\n${LINE}\n\n${x.text.trim()}\n`)
    writeFileSync(resolve(import.meta.dirname, '../../../../THIRD_PARTY_NOTICES.txt'), [`${HEAD}\n\n${items.length} items. ${counts}\n`, ...parts].join('\n').replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, ''))
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
