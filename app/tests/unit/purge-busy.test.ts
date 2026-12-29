import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { listFiles } from '../../src/main/services/data/files'
import { openCore } from './services/helpers'

describe('영구 삭제', () => {
  // 윈도우에서 엑셀로 연 첨부는 지우지 못한다. 쓸 수 없는 폴더로 흉내 낸다
  it('첨부 폴더 하나를 지우지 못해도 나머지는 지운다', async () => {
    const c = await openCore()
    const ids = ['하나', '둘', '셋'].map((title) => c.entries.create({ title }).id)
    const dirs = ids.map((id) => join(c.paths.attachments, id))
    for (const d of dirs) {
      mkdirSync(d, { recursive: true })
      writeFileSync(join(d, '표.xlsx'), 'x')
    }
    const busy = [...ids].sort()[0]!
    chmodSync(join(c.paths.attachments, busy), 0o500)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      c.entries.remove(ids)
      expect(c.emptyTrash()).toBe(3)
      expect(ids.filter((id) => existsSync(join(c.paths.attachments, id)))).toEqual([busy])
      expect(log).toHaveBeenCalledOnce()
    } finally {
      log.mockRestore()
      chmodSync(join(c.paths.attachments, busy), 0o700)
    }
  })
})

it('백업에는 오피스가 문서를 여는 동안 두는 임시 파일을 넣지 않는다', async () => {
  const c = await openCore()
  const dir = join(c.paths.attachments, 'a')
  mkdirSync(dir, { recursive: true })
  for (const n of ['표.xlsx', '~$표.xlsx', 'Thumbs.db']) writeFileSync(join(dir, n), 'x')
  expect((await listFiles(c.paths.attachments)).map((f) => f.rel)).toEqual(['a/표.xlsx'])
})
