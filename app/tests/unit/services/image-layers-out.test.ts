/** 레이어 자료가 앱 밖으로 나가지 않는지 본다. 숨긴 레이어와 가리기 전의 것이 들어 있을 수 있다 */
import { randomBytes } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { Exporter, type ExportHost } from '../../../src/main/services/export/entry-files'
import { ZipReader, writeZip } from '../../../src/main/services/data/zip'
import { settle, team } from '../sync/team'
import { openCore, service, tempDir } from './helpers'

const host: ExportHost = { pdf: async () => PNG, png: async () => [], mermaid: async () => null, toPng: async () => null }
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])
const LAYERS = randomBytes(64)
/** 폴더 안의 어느 파일에든 이 바이트가 있는지 */
const holds = (dir: string): string[] => (readdirSync(dir, { recursive: true }) as string[])
  .filter((f) => statSync(join(dir, f)).isFile() && readFileSync(join(dir, f)).includes(LAYERS))

it('백업과 내보내기에는 합친 그림만 들어간다', async () => {
  const c = await openCore()
  const e = c.entries.create({ title: '화면' })
  const a = c.attachments.addBytes(e.id, PNG, '그림.png', 'image/png', LAYERS)
  c.entries.update(e.id, { content: `![그림](${a.ref})` })
  expect(holds(c.paths.dataDir)).toHaveLength(1)

  const dir = tempDir()
  await service(c).create(join(dir, '백업.zip'))
  const items = new Exporter(c, host).zipItems({ entryIds: [e.id], format: 'md', includeAttachments: true })
  await writeZip(join(dir, '내보내기.zip'), items, null)
  for (const name of ['백업.zip', '내보내기.zip']) {
    const zip = await ZipReader.open(join(dir, name))
    const names = zip.entries.map((x) => x.name)
    zip.close()
    expect(names.filter((n) => n.endsWith('.png')), name).toHaveLength(1)
    expect(names.filter((n) => /layers/i.test(n)), name).toEqual([])
  }
  // 압축되지 않는 자료라서 들어 있으면 그대로 보인다
  expect(holds(dir)).toEqual([])
})
it('맞추기 폴더와 다른 컴퓨터로 가지 않는다', async () => {
  const shared = join(tempDir(), 'shared')
  const [a, b] = await team(['가', '나'], shared)
  const e = a!.core.entries.create({ title: '화면' }).id
  a!.core.attachments.addBytes(e, PNG, '그림.png', 'image/png', LAYERS)
  await settle(a!, b!)
  expect(b!.core.attachments.resolvePath('그림.png', e)).not.toBeNull()
  expect([holds(shared), holds(b!.core.paths.dataDir)]).toEqual([[], []])
})
