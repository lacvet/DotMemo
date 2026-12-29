// 따로 쓰기: --tool=video <녹화>로 켜서 자르기, 가리기, 자막, 만들기, 강제로 껐다 이어 하기, 일지에 붙여도 원본이 남는지
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { EDITOR, nap, testEnv } from '../lib/apps.mjs'
import { drawn, editorReady, seek } from '../lib/page.mjs'

export const title = '따로 쓰기'
const NAME = 'record_20261225_100000.mp4'
const flags = ['--autoplay-policy=no-user-gesture-required']
const env = { SNOTION_STILL: '1' }
const hash = (f) => createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 12)
const project = (w) => w.evaluate(() => {
  const q = window.videoRig.state.getState().history.now.project
  return { size: [q.w, q.h], clips: q.tracks.flatMap((t) => t.clips.map((c) => ({ kind: c.kind, at: c.at / 90000, long: c.long / 90000, from: (c.from ?? 0) / 90000, text: c.text, x: c.x, y: c.y, w: c.w, h: c.h }))) }
})
const counts = (d) => {
  const db = new DatabaseSync(join(d, 'snotion.db'), { readOnly: true })
  try { return ['entries', 'attachments'].map((x) => db.prepare(`select count(*) n from ${x}`).get().n) } finally { db.close() }
}

export default async function check(kit, t) {
  const dir = kit.dir('vid', { window: [1100, 760] })
  const options = { flags, env }

  await kit.run('new', dir, async (w) => {
    const net = await w.evaluate(() => window.snotion.company.check())
    t.ok('회사 잠금 검사가 모두 통과', Object.values(net).every((x) => x === true), net)
    await w.evaluate(() => window.snotion.settings.setMany({ minimize_to_tray: 'false', onboarding_completed: 'true' }))
  }, options)

  const src = join(dir, 'media', NAME)
  mkdirSync(join(dir, 'media'), { recursive: true })
  copyFileSync(kit.video, src)
  const was = hash(src)

  let s = await kit.start('new', dir, { ...options, args: ['--tool=video', src] })
  let w = await editorReady(s, EDITOR)
  await drawn(w)
  t.info('켜서 그릴 때까지(ms)', Date.now() - s.t0)
  await seek(w, 2)
  await w.keyboard.press('q')
  await nap(300)
  await seek(w, 1)
  await w.keyboard.press('2')
  await nap(300)
  await w.keyboard.press('Escape')
  await seek(w, 1)
  await w.keyboard.press('5')
  await nap(300)
  await w.keyboard.type('가운데를 가렸습니다')
  await nap(900)
  const before = await project(w)
  t.ok('편집 창만 뜸', s.pages().every((x) => !/index\.html(#|$)/.test(x.url())), s.pages().map((x) => x.url().split('/').at(-1)))
  t.ok('앞 2초를 자름', before.clips.some((c) => c.from === 2), before.clips)
  t.ok('자막이 있음', before.clips.some((c) => c.text === '가운데를 가렸습니다'), before.clips)
  t.ok('영상, 가리기, 자막 셋 이상', new Set(before.clips.map((c) => c.kind)).size >= 3, before.clips.map((c) => c.kind))
  await s.stop(true) // 강제로 끈다

  s = await kit.start('new', dir, { ...options, args: ['--tool=video'] })
  w = await editorReady(s, EDITOR)
  await w.getByRole('button', { name: '12월 25일 10시 0분 녹화', exact: true }).first().click()
  await drawn(w)
  t.eq('강제로 끈 앞뒤의 프로젝트가 같음', await project(w), before)
  await w.keyboard.press('Escape')
  await w.keyboard.press('Meta+e')
  const go = w.getByRole('button', { name: '파일로 만들기' })
  await go.waitFor()
  const began = Date.now()
  await go.click()
  await w.getByText('다 만들었습니다').waitFor({ timeout: 90_000 })
  t.info('만들기(ms)', Date.now() - began)
  const out = join(dir, '.saved/videos/DotMemo'), made = readdirSync(out)
  t.ok('만든 파일 하나', made.length === 1 && statSync(join(out, made[0])).size > 10_000, made)
  t.eq('만든 뒤 원본이 그대로', hash(src), was)
  const second = await new Promise((done) => {
    const q = spawn(kit.builds.new.bin, ['--mute-audio', '--tool=video'], { env: testEnv(dir, 'ko', env), stdio: 'ignore' })
    const late = setTimeout(() => { q.kill('SIGKILL'); done('끝나지 않음') }, 20_000)
    q.once('exit', (code) => { clearTimeout(late); done(code) })
  })
  t.eq('둘째로 켜면 바로 0으로 끝남', second, 0)
  await nap(500)
  t.ok('동영상만 쓰고 8초 안에 끝남', (await s.stop()) !== null)
  t.eq('따로 쓰는 동안 기록과 첨부가 늘지 않음', counts(dir), [0, 0])

  // 기록 창에서 그 녹화를 일지에 붙인다
  s = await kit.start('new', dir, options)
  const main = await s.main()
  const uses = await main.evaluate((n) => window.snotion.record.inUse(n), NAME)
  t.ok('그 녹화를 쓰는 프로젝트를 앎', Array.isArray(uses) ? uses.length > 0 : !!uses, uses)
  t.info('붙이기', await main.evaluate((n) => window.snotion.record.attach(n, { type: 'journal' }), NAME))
  await nap(1500)
  t.eq('일지에 붙은 첨부 수', (await main.evaluate(() => window.snotion.attachments.listAll())).length, 1)
  t.ok('8초 안에 끝남', (await s.stop()) !== null)
  t.eq('붙인 뒤 원본이 그대로', hash(src), was)
  t.ok('원본이 media에 남음', readdirSync(join(dir, 'media')).includes(NAME), readdirSync(join(dir, 'media')))
}
