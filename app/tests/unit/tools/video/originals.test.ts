/** 프로젝트가 쓰는 원본을 잃지 않는지: 기록에 붙일 때, 휴지통으로 보낼 때, 데이터 폴더를 옮긴 뒤 */
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mediaFilesIn } from '../../../../src/main/tools/common/media-files'
import { inUse } from '../../../../src/main/tools/common/media-uses'
import { attach } from '../../../../src/main/tools/common/video-attach'
import { Projects, type Stored } from '../../../../src/main/tools/video/projects'
import { Sources } from '../../../../src/main/tools/video/sources'
import { emptyProject } from '../../../../src/renderer/src/features/tools/video/project/model'
import { setWord } from '../../../../src/renderer/src/features/tools/video/project/styles'
import { readProject, writeProject } from '../../../../src/shared/tools/video-project'
import { openCore } from '../../services/helpers'
import { video } from './kit'

const NAME = 'record_20261225_090507.mp4'
let dir: string
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'snotion-원본-')) })
afterEach(() => rmSync(dir, { recursive: true, force: true }))

/** 녹화 하나를 쓰는 프로젝트를 저장한다 */
async function project(root: string, path: string, name = '비품 신청 방법'): Promise<{ id: string; projects: Projects }> {
  const sources = new Sources(() => root)
  const { source } = await sources.take(path)
  const projects = new Projects(() => join(root, 'media', 'video'))
  const id = projects.begin()
  const stored: Stored = { project: JSON.stringify({ ...emptyProject(name), sources: [video(source, 9_000_000)] }), long: 0, places: { [source]: sources.spot(source)! } }
  await projects.save(id, stored)
  await sources.clear()
  return { id, projects }
}
const lay = (root: string, text = '영상'): string => {
  mkdirSync(join(root, 'media'), { recursive: true })
  writeFileSync(join(root, 'media', NAME), text)
  return join(root, 'media', NAME)
}

describe('기록에 붙일 때', () => {
  it('동영상 프로젝트가 쓰는 녹화는 첨부로 베끼기만 하고 제자리에 남긴다', async () => {
    const c = await openCore()
    const path = lay(c.paths.dataDir)
    await project(c.paths.dataDir, path)
    await attach(c, mediaFilesIn(c.paths.media), NAME, { type: 'journal' }, '화면 녹화')
    expect(c.attachments.list(c.entries.list({})[0]!.id)).toHaveLength(1)
    expect(existsSync(path)).toBe(true)
  })
  it('쓰는 프로젝트가 없으면 전처럼 옮긴다. 읽지 못한 프로젝트가 있으면 남긴다', async () => {
    const c = await openCore()
    const path = lay(c.paths.dataDir)
    const other = lay(join(dir, '다른 곳'))
    renameSync(other, join(dir, '다른 영상.mp4'))
    const { id, projects } = await project(c.paths.dataDir, join(dir, '다른 영상.mp4'))
    const files = mediaFilesIn(c.paths.media)
    expect(await inUse(files, NAME)).toEqual({ projects: [], unsure: false })
    writeFileSync(join(projects.folder(id), 'project.json'), '상함')
    await attach(c, files, NAME, { type: 'journal' }, '화면 녹화')
    expect(existsSync(path)).toBe(true)
    rmSync(projects.folder(id), { recursive: true })
    await attach(c, files, NAME, { type: 'journal' }, '화면 녹화')
    expect(existsSync(path)).toBe(false)
  })
  it('상한 프로젝트는 남겨 둔 벌이 쓰는 원본도 지키고, 더 새로운 앱이 만든 프로젝트의 원본도 지킨다', async () => {
    const root = join(dir, '자료')
    const path = lay(root)
    const files = mediaFilesIn(join(root, 'media'))
    const { id, projects } = await project(root, path)
    const file = join(projects.folder(id), 'project.json')
    const good = readFileSync(file, 'utf8')
    writeFileSync(join(projects.folder(id), 'copy-1.json'), good)
    writeFileSync(file, good.slice(0, 50))
    expect(await inUse(files, NAME)).toEqual({ projects: ['비품 신청 방법'], unsure: true })
    const x = JSON.parse(good) as Stored
    writeFileSync(file, JSON.stringify({ ...x, project: JSON.stringify({ v: 99, name: '새 판', tracks: '모르는 모양' }) }))
    expect(await inUse(files, NAME)).toEqual({ projects: ['새 판'], unsure: false })
    expect((await inUse(files, 'record_1.mp4')).projects).toEqual([])
    // 말하는 낱말의 모양이 든 3판도 같다
    writeFileSync(file, JSON.stringify({ ...x, project: writeProject(setWord(readProject(x.project), { how: 'plate' })) }))
    expect(JSON.parse((JSON.parse(readFileSync(file, 'utf8')) as Stored).project)).toMatchObject({ v: 3 })
    expect(await inUse(files, NAME)).toEqual({ projects: ['비품 신청 방법'], unsure: false })
  })
  it('편집기가 원본으로 열어 두었으면 저장하기 전이라도 지우지 않는다', async () => {
    const files = mediaFilesIn(join(dir, 'media'))
    const path = lay(dir)
    let open = [path]
    files.hold(() => open)
    expect((await inUse(files, NAME)).projects).toHaveLength(1)
    await files.remove(NAME)
    expect(existsSync(path)).toBe(true)
    open = []
    await files.remove(NAME)
    expect(existsSync(path)).toBe(false)
  })
  it.skipIf(process.platform === 'win32')('프로젝트 폴더를 읽지 못하면 쓰지 않는다고 여기지 않는다. 폴더가 아닌 것은 건너뛴다', async () => {
    const c = await openCore()
    const path = lay(c.paths.dataDir)
    const { id, projects } = await project(c.paths.dataDir, path)
    const files = mediaFilesIn(c.paths.media)
    chmodSync(projects.folder(id), 0)
    try {
      expect(await inUse(files, NAME)).toEqual({ projects: [], unsure: true })
      await attach(c, files, NAME, { type: 'journal' }, '화면 녹화')
    } finally {
      chmodSync(projects.folder(id), 0o700)
    }
    expect(existsSync(path)).toBe(true)
    writeFileSync(join(c.paths.media, 'video', 'making.json'), '[]')
    expect(await inUse(files, 'record_1.mp4')).toEqual({ projects: [], unsure: false })
  })
  it('파일 이름의 대소문자만 바꾸어도 쓰는 녹화로 안다', async () => {
    const root = join(dir, '자료')
    await project(root, lay(root))
    const files = mediaFilesIn(join(root, 'media'))
    expect((await inUse(files, NAME.toUpperCase().replace('MP4', 'mp4'))).projects).toEqual(['비품 신청 방법'])
    files.hold(() => ['C:\\자료\\media\\Record_1.mp4'.split('\\').join('/')])
    expect(files.isHeld('record_1.mp4')).toBe(true)
  })
  it('프로젝트를 훑는 사이에 편집기가 저장하고 닫아도 놓치지 않는다', async () => {
    const path = lay(dir)
    const files = mediaFilesIn(join(dir, 'media'))
    let open = [path]
    files.hold(() => open)
    const asking = inUse(files, NAME)
    open = []
    expect((await asking).projects).toHaveLength(1)
  })
  it('원본을 여는 중에도 지키고, 열지 못했으면 놓는다', async () => {
    const path = join(dir, NAME)
    writeFileSync(path, Buffer.alloc(3_000_000, 1))
    const sources = new Sources(() => dir)
    const early = async (work: Promise<unknown>): Promise<boolean> => {
      let [done, seen] = [false, false]
      const end = work.then(() => {}, () => {}).then(() => { done = true })
      // 끝난 뒤에 보인 것은 치지 않는다
      while (!done) {
        const now = sources.paths().some((p) => basename(p) === NAME)
        await new Promise((r) => setImmediate(r))
        if (!done) seen ||= now
      }
      await end
      return seen
    }
    expect(await early(sources.take(path))).toBe(true)
    await sources.clear()
    expect(sources.paths()).toEqual([])
    writeFileSync(path, '')
    await expect(sources.take(path)).rejects.toThrow('빈 파일')
    expect(sources.paths()).toEqual([])
  })
  it('남겨 둔 벌로 온전히 열리는 프로젝트 때문에 다른 녹화를 못 지우게 하지 않는다', async () => {
    const root = join(dir, '자료')
    const { id, projects } = await project(root, lay(root))
    const files = mediaFilesIn(join(root, 'media'))
    const at = projects.folder(id)
    renameSync(join(at, 'project.json'), join(at, 'copy-1.json'))
    expect(await inUse(files, NAME)).toEqual({ projects: ['비품 신청 방법'], unsure: false })
    expect(await inUse(files, 'record_1.mp4')).toEqual({ projects: [], unsure: false })
    writeFileSync(join(at, 'copy-1.json'), '상함')
    expect((await inUse(files, 'record_1.mp4')).unsure).toBe(true)
  })
})
describe('데이터 폴더를 옮긴 뒤', () => {
  const moved = async (how: 'left' | 'gone'): Promise<{ state: string; path: string; now: string }> => {
    const [was, now] = [join(dir, '옛 폴더'), join(dir, '새 폴더')]
    const { id, projects } = await project(was, lay(was))
    await projects.rest()
    cpSync(was, now, { recursive: true })
    // 베끼면 고친 때가 달라진다
    utimesSync(join(now, 'media', NAME), 1, 1)
    if (how === 'gone') renameSync(was, join(dir, '지운 폴더'))
    const { stored } = await new Projects(() => join(now, 'media', 'video')).open(id)
    const [[source, spot]] = Object.entries(stored.places) as [[string, NonNullable<ReturnType<Sources['spot']>>]]
    const sources = new Sources(() => now)
    const state = await sources.restore(source, spot)
    return { state, path: sources.spot(source)!.path, now }
  }
  it('옛 폴더가 남아 있어도 새 폴더의 원본을 쓴다', async () => {
    const { state, path, now } = await moved('left')
    expect([state, path.includes('새 폴더')]).toEqual(['ok', true])
    expect(existsSync(join(now, 'media', NAME))).toBe(true)
  })
  it('옛 폴더를 지워도 원본을 찾는다', async () => {
    const { state, path } = await moved('gone')
    expect([state, path.includes('새 폴더')]).toEqual(['ok', true])
  })
  it('데이터 폴더 안의 원본은 그 안의 자리도 적고, 밖의 것은 있던 자리만 적는다', async () => {
    const root = join(dir, '자료')
    const sources = new Sources(() => root)
    const inside = await sources.take(lay(root))
    writeFileSync(join(dir, '밖.mp4'), '밖')
    const outside = await sources.take(join(dir, '밖.mp4'))
    expect(sources.spot(inside.source)!.inside).toBe(`media/${NAME}`)
    expect(sources.spot(outside.source)).not.toHaveProperty('inside')
  })
  it('새 폴더의 것이 바뀌었으면 옛 폴더의 온전한 것을 쓰고, 둘 다 다르면 바뀌었다고 알린다', async () => {
    const [was, now] = [join(dir, '옛'), join(dir, '새')]
    const old = new Sources(() => was)
    const { source } = await old.take(lay(was))
    const spot = old.spot(source)!
    lay(now, '다른 영상')
    const sources = new Sources(() => now)
    expect(await sources.restore(source, spot)).toBe('ok')
    expect(basename(join(sources.spot(source)!.path, '../..'))).toBe('옛')
    lay(was, '또 다른 영상')
    expect(await sources.restore(source, spot)).toBe('changed')
    expect(sources.spot(source)!.print).toBe(spot.print)
    expect(basename(join(sources.spot(source)!.path, '../..'))).toBe('새')
  })
})
