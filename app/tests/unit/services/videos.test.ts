/** 백업에 든 동영상 프로젝트. 원본 영상은 넣지 않고, 되살릴 때 지금 있는 프로젝트를 고치지 않는다 */
import { randomUUID } from 'node:crypto'
import { chmodSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Core } from '../../../src/main/core'
import { createBackup } from '../../../src/main/services/data/backup'
import { listFiles } from '../../../src/main/services/data/files'
import { rescue } from '../../../src/main/services/data/recover'
import { addVideos, videosDir } from '../../../src/main/services/data/videos'
import { writeZip, ZipReader } from '../../../src/main/services/data/zip'
import { Projects, type Stored } from '../../../src/main/tools/video/projects'
import { Sources } from '../../../src/main/tools/video/sources'
import { emptyProject } from '../../../src/renderer/src/features/tools/video/project/model'
import { setWord } from '../../../src/renderer/src/features/tools/video/project/styles'
import { writeProject } from '../../../src/shared/tools/video-project'
import { video } from '../tools/video/kit'
import { copyTree, dump, fill, openCore, put, service, tempDir, tree } from './helpers'

afterEach(() => vi.restoreAllMocks())
const [A, B, C] = ['aaaaaaaa', 'bbbbbbbb', 'cccccccc'].map((x) => `${x}-0000-4000-8000-000000000000`) as [string, string, string]
const stored = (name: string, places: Stored['places'] = {}): Stored =>
  ({ project: JSON.stringify({ ...emptyProject(name), sources: Object.keys(places).map((id) => video(id, 9_000_000)) }), long: 9_000_000, places })
const root = (c: Core): string => videosDir(c.paths.dataDir)
const projects = (c: Core): Projects => new Projects(() => root(c))
/** 목록에 보이는 이름. 차례는 보지 않는다 */
const names = async (c: Core): Promise<string[]> => (await projects(c).list()).map((x) => (x.stored ? (JSON.parse(x.stored.project) as { name: string }).name : x.state)).sort()
const inZip = async (path: string): Promise<string[]> => {
  const zip = await ZipReader.open(path)
  try {
    return zip.entries.map((e) => e.name).filter((n) => n.includes('media'))
  } finally {
    zip.close()
  }
}
/** 프로젝트 하나와, 백업에 넣지 않을 것들이 든 데이터 */
async function filled(): Promise<Core> {
  const c = await openCore()
  fill(c)
  const p = projects(c)
  await p.save(A, stored('첫 설명'))
  await p.draw(A, new Uint8Array([1, 2, 3]))
  put(join(root(c), A, 'copy-1700000000000.json'), JSON.stringify(stored('예전 것')))
  put(join(root(c), 'making.json'), '[]')
  put(join(c.paths.media, 'record_1.mp4'), '녹화')
  return c
}
const saved = async (c: Core): Promise<string> => {
  const out = join(tempDir(), 'b.zip')
  await service(c).create(out)
  return out
}

describe('백업에 넣기', () => {
  it('프로젝트 파일만 넣는다. 원본 영상, 작은 그림, 남겨 둔 벌은 넣지 않는다', async () => {
    const c = await filled()
    const s = service(c)
    expect(await inZip(await saved(c))).toEqual([`data/media/video/${A}/project.json`])
    // 첨부를 뺀 날마다의 안전 백업에도 들어간다
    expect(await inZip((await s.startupSafety())!)).toEqual([`data/media/video/${A}/project.json`])
    expect((await s.preview(await saved(c))).backup.videos).toBe(1)
  })
  it('프로젝트가 없으면 백업의 모양이 전과 같다', async () => {
    const c = await openCore()
    fill(c)
    const out = await saved(c)
    expect(await inZip(out)).toEqual([])
    expect((await service(c).preview(out)).backup).not.toHaveProperty('videos')
  })
  it('상한 것은 남겨 둔 벌로 넣고, 성한 것이 없으면 있는 그대로 넣는다', async () => {
    const c = await filled()
    writeFileSync(join(root(c), A, 'project.json'), '{ 상함')
    put(join(root(c), B, 'project.json'), '상함')
    put(join(root(c), C, '메모.txt'), '프로젝트가 아니다')
    const to = await openCore()
    await service(to).restore(await saved(c))
    expect(await names(to)).toEqual(['broken', '예전 것'].sort())
  })
  it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)('읽지 못하는 것이 있어도 기록은 백업하고, 넣지 못한 수를 알린다', async () => {
    const c = await filled()
    const file = join(root(c), A, 'project.json')
    await projects(c).save(B, stored('둘째'))
    chmodSync(file, 0)
    const errors: string[] = []
    const out = join(tempDir(), 'b.zip')
    const made = await service(c, undefined, { onError: (_w, e) => void errors.push((e as Error).message) }).create(out)
    chmodSync(file, 0o600)
    expect(made.missedVideos).toBe(1)
    expect(errors).toEqual([expect.stringContaining('1개를 읽지 못해')])
    // 앞의 벌로 바꿔 넣지 않는다. 새로 고친 것이 빠진 줄 모르게 된다
    expect(await inZip(out)).toEqual([`data/media/video/${B}/project.json`])
    const to = await openCore()
    await service(to).restore(out)
    expect(to.entries.list({}).length).toBe(c.entries.list({}).length)
  })
  it('편집기가 쉬지 않고 저장하는 동안 만들어도 온전한 것이 들어간다', async () => {
    const c = await filled()
    const p = projects(c)
    // 첫 저장이 끝나기 전에 백업이 읽으면 그 앞의 것이 들어가는 것이 맞다. 고친 것이 하나는 있을 때부터 본다
    await p.save(A, stored('고침 0'))
    let on = true
    const busy = (async () => { for (let i = 1; on; i++) await p.save(A, stored(`고침 ${i}`)) })()
    const all = [await saved(c), await saved(c), await saved(c)]
    on = false
    await busy
    for (const path of all) {
      const to = await openCore()
      await service(to).restore(path)
      expect((await names(to))[0]).toMatch(/^고침 \d+$/)
    }
  })
})

describe('되살리기', () => {
  it('없는 것은 더하고, 지금 있는 것은 고치거나 지우지 않는다', async () => {
    const from = await filled()
    await projects(from).save(B, stored('같은 것'))
    await projects(from).save(C, stored('백업 때의 모습'))
    const out = await saved(from)

    const to = await openCore()
    await projects(to).save(B, stored('같은 것'))
    await projects(to).save(C, stored('지금 고친 모습'))
    const mine = randomUUID()
    await projects(to).save(mine, stored('지금만 있는 것'))
    put(join(to.paths.media, 'record_2.mp4'), '지금 녹화')
    const before = tree(to.paths.media, true)
    const r = await service(to).restore(out)
    expect(await names(to)).toEqual(['같은 것', '백업 때의 모습 (가져옴)', '지금 고친 모습', '지금만 있는 것', '첫 설명'])
    // 있던 파일은 하나도 바뀌지 않았다
    expect(tree(to.paths.media, true)).toMatchObject(before)
    expect(r.warnings.join('\n')).toContain('동영상 프로젝트 1개를 더했습니다')
    expect(r.warnings.join('\n')).toContain("'백업 때의 모습'")
    expect(r.warnings.join('\n')).toContain("'다시 잇기'")

    // 다시 복원해도 늘어나지 않는다. 따로 더한 것을 고쳤어도 그렇다
    const beside = (await projects(to).list()).find((x) => x.stored!.project.includes('가져옴'))!
    await projects(to).save(beside.id, stored('따로 더한 것을 고침'))
    const again = await service(to).restore(out)
    expect(await names(to)).toEqual(['같은 것', '따로 더한 것을 고침', '지금 고친 모습', '지금만 있는 것', '첫 설명'])
    expect(again.warnings.join('\n')).not.toContain('동영상')
  })
  it('다시 연 뒤 저장하며 칸의 차례와 원본의 자리만 달라진 것은 같은 것으로 본다', async () => {
    const from = await openCore()
    fill(from)
    await projects(from).save(A, stored('첫 설명', { s1: { path: '/예전/a.mp4', bytes: 1, at: 1, print: 'a'.repeat(64) } }))
    const out = await saved(from)
    const to = await openCore()
    await service(to).restore(out)
    const { stored: now } = await projects(to).open(A)
    const turned = Object.fromEntries(Object.entries(JSON.parse(now.project) as object).toReversed())
    await projects(to).save(A, { ...now, project: JSON.stringify(turned), places: { s1: { ...now.places['s1']!, path: '/새 자리/a.mp4' } } })
    const r = await service(to).restore(out)
    expect(await names(to)).toEqual(['첫 설명'])
    expect(r.warnings.join()).not.toContain('동영상')
    expect((await projects(to).open(A)).stored.places['s1']!.path).toBe('/새 자리/a.mp4')
  })
  it('따로 더하다가 꺼졌으면 다음에 되살릴 때 마저 더한다', async () => {
    const from = await filled()
    const to = await openCore()
    await projects(to).save(A, stored('지금 것'))
    expect((await addVideos(root(from), to.paths.dataDir)).beside).toEqual(['첫 설명'])
    const id = readdirSync(root(to)).find((n) => n !== A && n !== 'making.json')!
    renameSync(join(root(to), id, 'project.json'), join(root(to), id, '.project.json.adding'))
    expect(await names(to)).toEqual(['지금 것'])
    expect((await addVideos(root(from), to.paths.dataDir)).beside).toEqual(['첫 설명'])
    expect(await names(to)).toEqual(['지금 것', '첫 설명 (가져옴)'])
    expect(await addVideos(root(from), to.paths.dataDir)).toEqual({ added: 0, beside: [], failed: 0 })
  })
  it('앱을 열 수 없어 시작할 때 되살려도 프로젝트가 돌아온다. 상한 것이 있어도 기록은 되살린다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const from = await filled()
    await projects(from).save(B, stored('둘째'))
    const out = await saved(from)
    const to = tempDir()
    await rescue({ dataDir: to, path: out })
    expect(readdirSync(videosDir(to)).sort()).toEqual([A, B])
    // 백업 안의 프로젝트 하나가 적힌 것과 다르다
    const bad = join(tempDir(), 'bad.zip')
    const zip = await ZipReader.open(out)
    const folder = tempDir()
    for (const e of zip.entries) {
      const file = put(join(folder, e.name), '')
      rmSync(file)
      await zip.hash(e, file)
    }
    zip.close()
    writeFileSync(join(folder, `data/media/video/${A}/project.json`), '바뀜')
    await writeZip(bad, (await listFiles(folder)).map((f) => ({ name: f.rel, file: f.path })), null)
    const again = tempDir()
    await rescue({ dataDir: again, path: bad })
    expect(existsSync(join(again, 'snotion.db')) || readdirSync(again).some((n) => n.endsWith('.db'))).toBe(true)
    expect(readdirSync(videosDir(again))).toEqual([B])
  })
  it('복원하기 전에 남기는 안전 백업에도 지금 프로젝트가 있다', async () => {
    const from = await filled()
    const to = await openCore()
    await projects(to).save(B, stored('지금 것'))
    const r = await service(to).restore(await saved(from))
    const safety = /PreRestore_\S+\.zip/.exec(r.warnings.join('\n'))![0]
    const found = (await listFiles(to.paths.autoBackups)).find((f) => f.rel.endsWith(safety))!
    expect(await inZip(found.path)).toEqual([`data/media/video/${B}/project.json`])
  })
  it('프로젝트가 없는 백업을 복원하면 지금 것이 그대로 남는다', async () => {
    const from = await openCore()
    fill(from)
    const to = await filled()
    const before = tree(to.paths.media, true)
    const r = await service(to).restore(await saved(from))
    expect(tree(to.paths.media, true)).toEqual(before)
    expect(r.warnings.join('\n')).not.toContain('동영상')
  })
  it('기록을 바꾸지 못해 되돌리면 프로젝트도 더하지 않는다', async () => {
    const out = await saved(await filled())
    const to = await openCore()
    const s = service(to)
    s.onSwapStep = (step) => { if (step === 'open') throw new Error('멈춤') }
    await expect(s.restore(out)).rejects.toThrow('되돌렸습니다')
    expect(await names(to)).toEqual([])
  })
  it('암호를 건 백업과 나눈 백업에서도 되살린다', async () => {
    const c = await filled()
    const { files } = await createBackup({ dataDir: c.paths.dataDir, target: join(tempDir(), 'p.zip'), kind: 'manual', appVersion: 't', includeAttachments: true, splitBytes: 4096 })
    const b = await openCore()
    await service(b).restore(files[0]!)
    expect(await names(b)).toEqual(['첫 설명'])
    const sealed = join(tempDir(), 'b.snbackup')
    await service(c).create(sealed, '봄에 옮길 자료 1')
    const a = await openCore()
    await service(a).restore(sealed, '봄에 옮길 자료 1')
    expect(await names(a)).toEqual(['첫 설명'])
  })
  it('더 새로운 앱이 만든 프로젝트도 지키고, 상한 것으로 덮어쓰지 않는다', async () => {
    const from = await openCore()
    const newer = JSON.stringify({ project: JSON.stringify({ ...emptyProject('다음 버전'), v: 99, 새칸: 1 }), long: 1, places: {} })
    put(join(root(from), A, 'project.json'), newer)
    put(join(root(from), B, 'project.json'), '상함')
    const to = await openCore()
    await projects(to).save(B, stored('성한 것'))
    await service(to).restore(await saved(from))
    expect(readFileSync(join(root(to), A, 'project.json'), 'utf8')).toBe(newer)
    expect(await names(to)).toEqual(['다음 버전', '성한 것'].sort())
  })
  it('말하는 낱말의 모양이 든 3판도 그대로 담고 되살리고, 다르면 따로 더한다', async () => {
    const from = await openCore()
    const third = (how: 'color' | 'plate'): Stored => ({ project: writeProject(setWord(emptyProject('낱말'), { how })), long: 1, places: {} })
    await projects(from).save(A, third('color'))
    const text = readFileSync(join(root(from), A, 'project.json'), 'utf8')
    expect(text).toContain('\\"v\\":3')
    const [empty, other] = [await openCore(), await openCore()]
    await projects(other).save(A, third('plate'))
    const path = await saved(from)
    for (const to of [empty, other]) await service(to).restore(path)
    expect(readFileSync(join(root(empty), A, 'project.json'), 'utf8')).toBe(text)
    expect(await names(other)).toEqual(['낱말', '낱말 (가져옴)'])
    expect((await projects(other).list()).map((x) => x.state)).toEqual(['ok', 'ok'])
  })
  it('쓰지 못한 것은 수를 알리고, 덜 쓴 파일을 남기지 않는다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const from = await filled()
    const to = await openCore()
    // 폴더가 있어야 할 자리에 파일이 있다
    put(join(root(to), A), '막힘')
    expect(await addVideos(root(from), to.paths.dataDir)).toEqual({ added: 0, beside: [], failed: 1 })
    expect(readdirSync(root(to))).toEqual([A])
    rmSync(join(root(to), A))
    put(join(root(to), B, '.project.json.adding'), '{ 쓰다 맒')
    expect(await names(to)).toEqual([])
  })
  it('데이터 폴더와 탐색기로 압축한 폴더에서 가져온다', async () => {
    const from = await filled()
    from.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    const folder = tempDir()
    copyTree(from.paths.dataDir, folder)
    const zipped = join(tempDir(), '폴더.zip')
    await writeZip(zipped, (await listFiles(folder)).map((f) => ({ name: `SNotion/${f.rel}`, file: f.path })), null)
    for (const [path, mode] of [[folder, 'merge'], [folder, 'replace'], [zipped, 'merge']] as const) {
      const to = await openCore()
      await projects(to).save(B, stored('지금 것'))
      const r = await service(to).importLegacy(path, mode)
      expect(await names(to)).toEqual(['지금 것', '첫 설명'])
      expect(r.warnings.join('\n')).toContain('동영상 프로젝트 1개를 더했습니다')
      // 큰 영상은 가져오지 않는다
      expect(existsSync(join(to.paths.media, 'record_1.mp4'))).toBe(false)
    }
  })
})

describe('프로젝트가 가리키는 원본', () => {
  /** 녹화 하나와 바깥 영상 하나를 쓰는 프로젝트의 백업 */
  async function film(): Promise<{ out: string; clip: string; record: string; from: Core }> {
    const from = await openCore()
    const clip = put(join(tempDir(), '바깥.mp4'), '바깥 영상')
    const record = put(join(from.paths.media, 'record_1.mp4'), '녹화한 영상')
    const s = new Sources(() => from.paths.dataDir)
    const [a, b] = [await s.take(clip), await s.take(record)]
    await projects(from).save(A, stored('설명', { [a.source]: s.spot(a.source)!, [b.source]: s.spot(b.source)! }))
    return { out: await saved(from), clip, record, from }
  }
  const openIn = async (c: Core) => {
    const { stored: got } = await projects(c).open(A)
    const s = new Sources(() => c.paths.dataDir)
    const states = await Promise.all(Object.entries(got.places).map(([id, spot]) => s.restore(id, spot)))
    return { got, s, ids: Object.keys(got.places), states }
  }
  it('같은 컴퓨터에 되살리면 원본을 그대로 찾고, 원본은 바뀌지 않는다', async () => {
    const { out, clip, record, from } = await film()
    const at = [clip, record].map((p) => `${readFileSync(p, 'utf8')} ${statSync(p).mtimeMs}`)
    rmSync(root(from), { recursive: true })
    await service(from).restore(out)
    expect((await openIn(from)).states).toEqual(['ok', 'ok'])
    expect([clip, record].map((p) => `${readFileSync(p, 'utf8')} ${statSync(p).mtimeMs}`)).toEqual(at)
  })
  it('원본이 없는 컴퓨터에서는 없다고 알리고, 다시 이으면 이어서 쓴다', async () => {
    const { out, clip, record } = await film()
    const moved = join(tempDir(), '옮긴 영상.mp4')
    renameSync(clip, moved)
    const kept = join(tempDir(), 'record_1.mp4')
    renameSync(record, kept)
    const to = await openCore()
    const before = dump(to)
    await service(to).restore(out)
    expect(Object.keys(dump(to))).toEqual(Object.keys(before))
    const { got, s, ids, states } = await openIn(to)
    expect(states).toEqual(['lost', 'lost'])
    // 목록에서도 열리고, 편집한 내용은 그대로다
    expect(JSON.parse(got.project)).toMatchObject({ name: '설명' })
    expect(await s.relink(ids[0]!, moved)).toMatchObject({ same: true })
    expect(await s.relink(ids[1]!, kept)).toMatchObject({ same: true })
    await projects(to).save(A, { ...got, places: Object.fromEntries(ids.map((id) => [id, s.spot(id)!])) })
    expect((await openIn(to)).states).toEqual(['ok', 'ok'])
    expect([readFileSync(moved, 'utf8'), readFileSync(kept, 'utf8')]).toEqual(['바깥 영상', '녹화한 영상'])
  })
})
