/** 클립보드 모음을 켠 것은 그 컴퓨터의 일이다. 백업을 합쳐도 설정이 넘어오지 않는다 */
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { mergeInto } from '../../../../src/main/services/data/merge'
import { stageSource } from '../../../../src/main/services/data/source'
import { CLIPS_KEY, CLIPS_ON, CLIPS_PERIOD } from '../../../../src/shared/tools/clips'
import { openCore, service, tempDir } from '../../services/helpers'

it('백업을 합쳐도 켠 것, 기간, 단축키는 이 컴퓨터의 것이 남는다', async () => {
  const src = await openCore()
  src.entries.create({ title: '가', content: '글' })
  src.settings.setMany({ [CLIPS_ON]: 'other-computer', [CLIPS_PERIOD]: '30', [CLIPS_KEY]: 'Ctrl+Shift+9', v5_link_check: '예' })
  const zip = join(tempDir(), '백업.zip')
  await service(src).create(zip)
  const dst = await openCore()
  await mergeInto({ dataDir: dst.paths.dataDir, source: (await stageSource(zip, tempDir()))! })
  expect(dst.settings.get('v5_link_check')).toBe('예')
  expect([CLIPS_ON, CLIPS_PERIOD, CLIPS_KEY].map((k) => dst.settings.all()[k] ?? '')).toEqual(['', '', ''])
})

it('켜기 전에 만든 백업을 같은 컴퓨터에서 되돌려도 켠 것, 기간, 단축키가 남는다', async () => {
  const c = await openCore()
  c.entries.create({ title: '가', content: '글' })
  const zip = join(tempDir(), '백업.zip')
  await service(c).create(zip)
  c.settings.setMany({ [CLIPS_ON]: 'this-computer', [CLIPS_PERIOD]: '30', [CLIPS_KEY]: 'Ctrl+Shift+9' })
  await service(c).restore(zip)
  expect([CLIPS_ON, CLIPS_PERIOD, CLIPS_KEY].map((k) => c.settings.get(k))).toEqual(['this-computer', '30', 'Ctrl+Shift+9'])
})
