/** 겹치거나 시계가 어긋났을 때 파일과 버전이 남는지 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { openCore, tempDir } from './services/helpers'

it('이름이 같은 파일을 동시에 붙여도 저마다 남는다', async () => {
  const c = await openCore()
  const dir = tempDir()
  const files = Array.from({ length: 12 }, (_, i) => {
    mkdirSync(join(dir, `${i}`))
    writeFileSync(join(dir, `${i}`, '사진.png'), `내용 ${i}`)
    return join(dir, `${i}`, '사진.png')
  })
  const e = c.entries.create({ title: '현장' })
  await Promise.all(files.map((f) => c.attachments.addFiles(e.id, [f])))
  const got = c.attachments.list(e.id).map((a) => readFileSync(c.attachments.resolvePath(a.filePath, e.id)!, 'utf8'))
  expect(got.sort()).toEqual(files.map((f) => readFileSync(f, 'utf8')).sort())
})
it('컴퓨터의 시계가 앞서 있던 때의 버전이 있어도 덮기 전의 글을 버전으로 남긴다', async () => {
  const c = await openCore()
  const e = c.entries.create({ title: '보고', content: '처음 글' })
  c.snapshots.create(e.id)
  c.db.run("UPDATE snapshots SET created_at = '2099-01-01T00:00:00.000Z' WHERE entry_id = ?", [e.id])
  c.entries.update(e.id, { content: '오래 쓴 글' })
  c.saveContent(e.id, '오래 쓴 글', '')
  expect(c.snapshots.list(e.id).map((s) => s.content)).toContain('오래 쓴 글')
  // 바로 이어서 고치면 전처럼 10분에 하나만 남긴다
  c.saveContent(e.id, '', '가')
  c.saveContent(e.id, '가', '나')
  expect(c.snapshots.list(e.id)).toHaveLength(2)
})
