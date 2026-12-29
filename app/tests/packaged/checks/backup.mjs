// 백업: 동영상 프로젝트가 든 백업을 새 앱과 앞 버전에서 되살리고, 한 번 더 되살려도 겹치지 않는지
import { copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { EDITOR, nap } from '../lib/apps.mjs'
import { backup, brief, drawn, editorReady, restore, seek, titles, videoProjects } from '../lib/page.mjs'

export const title = '백업'
const window = [1100, 760]
const env = { SNOTION_STILL: '1' }

export default async function check(kit, t) {
  const A = kit.dir('a', { window, legacy: true }), B = kit.dir('b', { window }), C = kit.dir('c', { window })
  const zip = join(kit.folder('zip'), '백업.zip')
  const src = join(A, 'media/record_20261225_100000.mp4')
  mkdirSync(join(A, 'media'), { recursive: true })
  copyFileSync(kit.video, src)

  const s = await kit.start('new', A, { env, args: ['--tool=video', src] })
  const w = await editorReady(s, EDITOR)
  await drawn(w)
  await seek(w, 1)
  await w.keyboard.press('5')
  await nap(300)
  await w.keyboard.type('백업할 자막')
  await nap(1500)
  await s.stop()
  const made = brief(videoProjects(A))
  t.eq('만든 동영상 프로젝트 수', made.length, 1)

  let count
  await kit.run('new', A, async (w) => {
    t.ok('백업 파일이 만들어짐', (await backup(w, zip)).size > 0)
    const look = await w.evaluate((z) => window.snotion.backup.preview(z), zip)
    t.info('백업 미리 보기', look)
    count = (await titles(w)).length
    t.ok('예전 자료가 든 백업', count > 0, count)
  }, { env })

  for (const [which, d, name] of [['new', B, '새 앱에서 되살림'], ['old', C, '앞 버전에서 되살림'], ['new', B, '새 앱에서 다시 되살림']]) {
    const report = await kit.run(which, d, (w) => restore(w, zip), { env })
    t.ok(`${name}: 오류 없음`, typeof report !== 'string', report)
    t.info(name, report)
    const got = await kit.run(which, d, (w) => titles(w), { env })
    t.eq(`${name}: 기록 수`, got.length, count)
    t.eq(`${name}: 동영상 프로젝트`, brief(videoProjects(d)), made)
  }
}
