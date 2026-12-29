import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { createLegacyData, IDS } from '../legacy-fixture'
import { launchApp } from './launch'

test('구버전 데이터 폴더를 열어 기록을 표시한다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'snotion-e2e-'))
  createLegacyData(dir)
  const { app, page, errors } = await launchApp(dir)
  try {
    await expect(page.getByText('설계 문서').first()).toBeVisible()
    expect(await page.evaluate((id) => window.snotion.entries.get(id).then((e) => e?.tags.length), IDS.e1)).toBe(1)
    expect(await page.evaluate(async (id) => {
      const [a] = await window.snotion.attachments.list(id)
      const img = new Image()
      img.src = a!.url!
      await img.decode()
      return img.naturalWidth
    }, IDS.e1)).toBe(1)
    expect(errors).toEqual([])
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
