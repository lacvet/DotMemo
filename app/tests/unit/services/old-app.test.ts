/**
 * 이미 나간 버전과 백업을 주고받는다. 동영상 프로젝트와 녹음이 든 새 백업을 5.17.0부터의 앱이 그대로 복원하고, 그 버전이 만든 백업을 지금 앱이 복원한다.
 * 그 버전의 코드를 git에서 꺼내 실제로 돌린다. 이력이 없는 곳(압축으로 받은 소스)에서는 건너뛴다
 */
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { videosDir } from '../../../src/main/services/data/videos'
import { Projects } from '../../../src/main/tools/video/projects'
import { digest } from '../../../src/shared/voice-lines'
import { emptyProject } from '../../../src/renderer/src/features/tools/video/project/model'
import { COMPUTER, dump, fill, openCore, service, tempDir, tree } from './helpers'
import { checkout, has } from './old'

async function oldApp(commit: string) {
  const dir = checkout(commit)
  const at = <T>(path: string): Promise<T> => import(/* @vite-ignore */ join(dir, 'src/main', path)) as Promise<T>
  const { Core } = await at<typeof import('../../../src/main/core')>('core.ts')
  const { DataPaths } = await at<typeof import('../../../src/main/db/paths')>('db/paths.ts')
  const { BackupService } = await at<typeof import('../../../src/main/services/backup-service')>('services/backup-service.ts')
  const { inlineRunner } = await at<typeof import('../../../src/main/services/jobs')>('services/jobs.ts')
  return async (folder = tempDir()) => {
    const core = await Core.open(new DataPaths('', folder), { userName: '시험' })
    const s = new BackupService(core, inlineRunner, { appVersion: 'old', computer: COMPUTER, statusFile: null, progress() {}, onError: (_w, e) => { throw e } })
    return { core, s }
  }
}
const ID = 'aaaaaaaa-0000-4000-8000-000000000000'
/** 복원하면 다시 적히는 설정 */
const SKIP = ['app_settings']
const PASSWORD = '봄에 옮길 자료 1'

describe.each([['5.17.0', '3f51a52', false], ['5.18.0', 'fecf3d6', false], ['5.19.0', 'a7d4977', true]] as const)('%s과 백업을 주고받는다', (_version, commit, videos) => {
  it.skipIf(!has(commit))('서로의 백업을 복원한다', async () => {
    const start = await oldApp(commit)
    const c = await openCore()
    fill(c)
    const projects = new Projects(() => videosDir(c.paths.dataDir))
    await projects.save(ID, { project: JSON.stringify(emptyProject('설명 영상')), long: 0, places: {} })
    const [plain, sealed] = [join(tempDir(), 'new.zip'), join(tempDir(), 'new.snbackup')]
    await service(c).create(plain)
    await service(c).create(sealed, PASSWORD)
    const want = dump(c, SKIP)

    // 새 백업 → 옛 앱
    for (const [path, password] of [[plain], [sealed, PASSWORD]] as [string, string?][]) {
      const { core, s } = await start()
      fill(core)
      await s.check(path, password)
      expect((await s.preview(path, password)).backup).toMatchObject({ entries: 3, attachments: 2, includesAttachments: true })
      expect(await s.entries(path, password)).toHaveLength(3)
      await s.closeEntries()
      await s.restore(path, password)
      expect(dump(core as never, SKIP)).toEqual({ ...want, attachments: expect.any(Array) as unknown })
      expect(Object.values(tree(core.paths.attachments)).sort()).toEqual(Object.values(tree(c.paths.attachments)).sort())
      // 모르는 것은 두고 가고, 작업 폴더에 남기지 않는다
      expect(existsSync(videosDir(core.paths.dataDir))).toBe(videos)
      expect(readdirSync(core.paths.dataDir).filter((n) => /rollback/.test(n))).toEqual([])
      core.close()
    }
    // 옛 앱에서 합치기로 가져오기
    const merging = await start()
    expect(await merging.s.importLegacy(plain, 'merge')).toMatchObject({ entries: 3, attachments: 2 })
    merging.core.close()

    // 옛 백업 → 지금 앱. 지금 있는 프로젝트는 그대로 남는다
    const old = await start()
    fill(old.core as never)
    const back = join(tempDir(), 'old.zip')
    await old.s.create(back)
    const before = tree(c.paths.media, true)
    const r = await service(c).restore(back)
    // 녹음의 표는 옛 백업에 없다. 빈 채로 새로 만든다
    expect(dump(c, SKIP)).toEqual({ ...dump(old.core as never, SKIP), v5_voice: [], v5_voice_marks: [], attachments: expect.any(Array) as unknown })
    expect(tree(c.paths.media, true)).toEqual(before)
    expect(r.warnings.join('\n')).not.toContain('동영상')
    old.core.close()
  }, 60_000)

  it.skipIf(!has(commit))('녹음이 있는 데이터를 예전 앱에서 고치고 돌아와도 시각이 제 줄에 있다', async () => {
    const start = await oldApp(commit)
    const c = await openCore()
    const body = '- 가격 협상\n- 확인\n- 일정\n- 확인'
    const { id } = c.entries.create({ title: '회의', content: body })
    c.voices.start({ id: 'v', entryId: id, fileName: 'v.m4a', startedAt: 1 })
    c.voices.place(id, digest(body), [], [0, 1, 2, 3].map((line) => ({ voice: 'v', at: line * 1000, kind: 'line' as const, line })))
    c.voices.done('v', 'v.m4a', 9000)
    const gone = c.entries.create({ title: '지울 기록' }).id
    c.voices.start({ id: 'w', entryId: gone, fileName: 'w.m4a', startedAt: 1 })
    const dir = c.paths.dataDir
    c.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    c.close()
    const { core } = await start(dir)
    core.saveContent(id, body, `- 위에 더한 줄\n${body.replace('- 일정', '- 일정은 다음 주')}`)
    core.entries.remove([gone])
    core.purge([gone])
    core.close()
    const back = await reopen(c, dir)
    expect(back.voices.marks(id).map((m) => m.line)).toEqual([1, null, null, null])
    expect(back.voices.list(gone)).toEqual([])
    expect(back.voices.get('w')).toBeNull()
  }, 60_000)
})
/** 닫은 코어를 같은 폴더에서 다시 연다 */
async function reopen(c: Core, dir: string): Promise<Core> {
  const again = await Core.open(new DataPaths('', dir), { userName: '시험' })
  // 끝날 때 닫는 것은 처음에 연 것이다. 닫을 DB를 바꿔 준다
  c.db = again.db
  return again
}
