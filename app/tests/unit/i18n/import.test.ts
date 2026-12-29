/** 다른 컴퓨터의 자료를 합쳐도 이 컴퓨터의 언어는 그대로다 */
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { mergeInto } from '../../../src/main/services/data/merge'
import { stageSource } from '../../../src/main/services/data/source'
import { LANG_KEY } from '../../../src/shared/i18n/langs'
import { openCore, service, tempDir } from '../services/helpers'

it.each([undefined, 'ko', 'system'])('언어 설정이 %s인 컴퓨터', async (mine) => {
  const src = await openCore()
  src.entries.create({ title: '가', content: '글' })
  src.settings.setMany({ [LANG_KEY]: 'en', v5_link_check: '예' })
  const zip = join(tempDir(), '백업.zip')
  await service(src).create(zip)
  const dst = await openCore()
  // 5.21까지 쓰던 자료에는 언어 설정이 없다
  dst.db.run('DELETE FROM app_settings WHERE key = ?', [LANG_KEY])
  if (mine) dst.settings.setMany({ [LANG_KEY]: mine })
  await mergeInto({ dataDir: dst.paths.dataDir, source: (await stageSource(zip, tempDir()))! })
  expect(dst.settings.get('v5_link_check')).toBe('예')
  expect(dst.settings.all()[LANG_KEY]).toBe(mine)
})
