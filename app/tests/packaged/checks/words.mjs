// 자막: 말하는 낱말, 찾아 바꾸기, 만든 판을 앞 버전으로 열기, 그 판이 든 백업
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { EDITOR, nap } from '../lib/apps.mjs'
import { backup, brief, drawn, editorReady, restore, seek, videoProjects } from '../lib/page.mjs'

export const title = '자막'
const window = [1100, 760]
const env = { SNOTION_STILL: '1' }
const hash = (f) => createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 12)
const captions = (p) => p.clips.filter((c) => c.kind === 'caption').map((c) => c.text)
const SAID = [[1, '결재할 것을 고르고 신청합니다'], [5, '결재가 끝나면 알림이 옵니다']]

export default async function check(kit, t) {
  const A = kit.dir('a', { window, legacy: true }), B = kit.dir('b', { window }), C = kit.dir('c', { window })
  const zip = join(kit.folder('zip'), '백업.zip')
  const src = join(A, 'media/record_20261225_100000.mp4')
  mkdirSync(join(A, 'media'), { recursive: true })
  copyFileSync(kit.video, src)

  let s = await kit.start('new', A, { env, args: ['--tool=video', src] })
  let w = await editorReady(s, EDITOR)
  await drawn(w)
  for (const [at, say] of SAID) {
    await seek(w, at)
    await w.keyboard.press('5')
    await nap(300)
    await w.keyboard.type(say)
    await w.keyboard.press('Enter')
    await nap(200)
  }
  await nap(1200)
  const plain = videoProjects(A)[0]
  t.eq('적은 자막', captions(plain), SAID.map((x) => x[1]))
  await w.getByRole('radio', { name: '전문가', exact: true }).click()
  await w.keyboard.press('Meta+f')
  await nap(300)
  await w.keyboard.type('결재')
  const seen = await w.getByRole('search').locator('output').textContent()
  t.ok('두 곳을 찾음', /2/.test(seen), seen)
  await w.getByRole('textbox', { name: '바꿀 말' }).fill('승인')
  await w.getByRole('button', { name: '모두 바꾸기' }).click()
  await nap(300)
  await w.keyboard.press('Escape')
  await w.getByRole('radio', { name: '모양', exact: true }).click()
  await w.getByRole('region', { name: '말하는 낱말' }).getByRole('button', { name: '판', exact: true }).click()
  await nap(300)
  await seek(w, 2.6)
  await nap(1500)
  if (kit.shots) await w.screenshot({ path: join(kit.shots, 'words.png') })
  await w.keyboard.press('Meta+e')
  const go = w.getByRole('button', { name: '파일로 만들기' })
  await go.waitFor()
  const began = Date.now()
  await go.click()
  await w.getByText('다 만들었습니다').waitFor({ timeout: 90_000 })
  t.info('만들기(ms)', Date.now() - began)
  await w.keyboard.press('Escape')
  await nap(700)
  await s.stop()
  const after = videoProjects(A)[0]
  t.eq('바꾼 자막', captions(after), SAID.map((x) => x[1].replace('결재', '승인')))
  t.ok('말하는 낱말 모양이 파일에 적힘', JSON.stringify(after.styles) !== JSON.stringify(plain.styles) && after.v >= plain.v, { 앞: plain.v, 뒤: after.v, 모양: after.styles })
  const was = hash(after.file)

  s = await kit.start('old', A, { env, args: ['--tool=video'] })
  w = await editorReady(s, EDITOR)
  await nap(700)
  await w.getByRole('button', { name: '12월 25일 10시 0분 녹화', exact: true }).first().click()
  await nap(1500)
  if (kit.shots) await w.screenshot({ path: join(kit.shots, 'words-old.png') })
  const newer = await w.getByText(/더 새로운/).count()
  const opened = await w.evaluate(() => window.videoRig.state.getState().history !== null)
  t.ok('앞 버전이 열거나 새 판이라고 알림', opened || newer > 0, { opened, newer })
  t.info('앞 버전으로 열기', { 열림: opened, 새판안내: newer })
  await s.stop()
  t.eq('앞 버전으로 열어도 파일이 그대로', hash(after.file), was)

  let count
  await kit.run('new', A, async (w) => {
    t.ok('백업 파일이 만들어짐', (await backup(w, zip)).size > 0)
    count = await w.evaluate(() => window.snotion.entries.list({}).then((x) => x.length))
  }, { env })
  const reported = []
  for (const [which, d] of [['new', B], ['old', C]]) {
    const by = kit.builds[which].version
    const report = await kit.run(which, d, (w) => restore(w, zip), { env })
    reported.push(report.entries)
    t.eq(`${by}에서 되살린 기록 수`, await kit.run(which, d, (w) => w.evaluate(() => window.snotion.entries.list({}).then((x) => x.length)), { env }), count)
    t.info(`${by}의 알림`, report.warnings)
    t.eq(`${by}에서 되살린 프로젝트`, brief(videoProjects(d)), brief(videoProjects(A)))
    t.eq(`${by}에서 되살린 자막`, captions(videoProjects(d)[0]), captions(after))
  }
  t.eq('두 앱이 알리는 기록 수가 같음', reported[1], reported[0])
}
