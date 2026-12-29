// 회의 녹음: 녹음, 줄의 시각, 강제로 끄기, 바깥 연결, 앞 버전과 맞추기, 되돌려 열기, 백업
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { nap, until } from '../lib/apps.mjs'
import { backup, content, enable, restore, save, settle, version } from '../lib/page.mjs'

export const title = '회의 녹음'
const flags = ['--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required']
const phase = (w) => w.evaluate(() => window.snotion.voice.live().then((x) => x?.live.phase ?? null))
const at = (w) => w.evaluate(() => window.snotion.voice.live().then((x) => x?.pulse.now ?? 0))
const reach = (w, want) => until(async () => (await phase(w)) === want, `녹음 상태 ${want}`, 30_000, 100)
const till = (w, ms) => until(async () => (await at(w)) >= ms, `녹음 ${ms}ms`, 60_000, 100)
const marks = (w, id) => w.evaluate((id) => window.snotion.voice.list(id).then((x) => ({
  voices: x.voices.map((v) => ({ seconds: Math.round(v.duration / 1000), playable: v.url !== null && v.bytes > 0 })),
  marks: x.marks.map((m) => ({ kind: m.kind, line: m.line }))
})), id)
const recordings = (d) => ['media', 'attachments'].reduce((n, k) => n + (existsSync(join(d, k)) ? readdirSync(join(d, k), { recursive: true }).map(String).filter((f) => f.normalize('NFC').endsWith('.m4a')).length : 0), 0)
const rows = (d) => {
  const db = new DatabaseSync(join(d, 'snotion.db'), { readOnly: true })
  try { return db.prepare('select count(*) n from v5_voice').all()[0].n } finally { db.close() }
}
/** 줄 위에 n줄이 더 생기면 시각이 n줄씩 내려간다 */
const moved = (list, n) => list.map((m) => ({ ...m, line: m.line + n }))

export default async function check(kit, t) {
  const [A, B, C, D] = ['a', 'b', 'c', 'd'].map((x) => kit.dir(x))
  const shared = kit.folder('shared'), zip = join(kit.folder('zip'), '백업.zip')
  let id, first

  await kit.run('new', A, async (w, s) => {
    t.eq('새 앱의 버전', await version(w), kit.builds.new.version)
    id = await w.evaluate(async () => {
      const s = window.snotion
      await s.settings.setMany({ v5_tool_voice_told: 'true', onboarding_completed: 'true' })
      const e = await s.entries.create({ title: '주간 회의' })
      await s.entries.saveContent(e.id, e.content, '- 참석자\n')
      return e.id
    })
    await w.getByText('주간 회의').first().click()
    const body = w.locator('[data-body] [contenteditable="true"]')
    await body.waitFor()
    await w.getByRole('button', { name: '녹음하며 쓰기' }).click()
    await reach(w, 'live')
    await body.getByText('참석자', { exact: true }).click()
    await w.keyboard.press('Enter')
    await till(w, 1500)
    await w.keyboard.type('첫 안건은 일정이다')
    await till(w, 3000)
    await w.keyboard.press('Enter')
    await w.keyboard.type('다음 주로 미룬다')
    await till(w, 6000)
    const net = kit.sockets(s)
    t.ok('소켓 검사가 시험의 연결은 본다', net.seen > 0, net.seen)
    t.eq('녹음하는 동안 바깥으로 연 소켓', net.outside, [])
    await w.getByRole('region', { name: '회의 녹음', exact: true }).getByRole('button', { name: '끝내기' }).click()
    await reach(w, null)
    await nap(600)
    const band = w.getByRole('region', { name: '회의 녹음 듣기' })
    await band.waitFor()
    await w.getByRole('group', { name: '줄을 적은 시각' }).getByRole('button').nth(1).click()
    await nap(700)
    t.eq('시각을 누르면 들림(멈추기 단추)', await band.getByRole('button', { name: '멈추기' }).count(), 1)
    t.eq('적은 글', (await content(w, id)).trim(), '- 참석자\n- 첫 안건은 일정이다\n- 다음 주로 미룬다')
    first = await marks(w, id)
    t.ok('녹음 하나, 6초 안팎, 들을 수 있음', first.voices.length === 1 && first.voices[0].playable && first.voices[0].seconds >= 5 && first.voices[0].seconds <= 12, first.voices)
    t.ok('줄마다 시각이 있음', first.marks.length >= 2, first.marks)
    t.eq('녹음 파일 수', recordings(A), 1)
  }, { flags })

  await kit.run('new', A, async (w) => {
    await w.evaluate((id) => window.snotion.voice.start(id), id)
    await reach(w, 'live')
    await till(w, 5000)
  }, { flags, hard: true })
  t.eq('강제로 끈 뒤에도 녹음 파일이 둘', recordings(A), 2)

  await kit.run('new', A, async (w) => {
    await until(async () => (await marks(w, id)).voices[1]?.playable, '끊긴 녹음 살리기', 30_000, 150)
    await reach(w, null)
    const now = await marks(w, id)
    t.ok('살린 녹음이 3초 이상', now.voices.length === 2 && now.voices[1].seconds >= 3, now.voices)
    t.eq('첫 녹음의 시각이 그대로', now.marks.slice(0, first.marks.length), first.marks)
    first = now
  }, { flags })

  await kit.run('new', A, async (w) => { await enable(w, shared); t.eq('새 앱이 맞춤', await settle(w), ['ok', 0]) }, { flags })

  await kit.run('old', B, async (w) => {
    await enable(w, shared)
    t.eq('앞 버전이 받음', await settle(w), ['ok', 0])
    const got = await content(w, id)
    await save(w, id, got, got.replace('- 참석자\n', '- 참석자 셋\n- 장소는 3층\n'))
    t.eq('앞 버전에 온 녹음 첨부', await w.evaluate((id) => window.snotion.attachments.list(id).then((x) => x.length), id), 2)
    t.eq('앞 버전이 고친 뒤 맞춤', await settle(w), ['ok', 0])
  }, { flags })

  await kit.run('new', A, async (w) => {
    t.eq('새 앱이 받음', await settle(w), ['ok', 0])
    const got = await content(w, id)
    t.ok('앞 버전이 고친 글', got.includes('참석자 셋') && got.includes('장소는 3층'), got)
    const now = await marks(w, id)
    t.eq('받은 뒤 녹음', now.voices, first.voices)
    t.eq('받은 뒤 시각은 한 줄씩 내려감', now.marks, moved(first.marks, 1))
    first = now
  }, { flags })

  await kit.run('old', A, async (w) => {
    const got = await content(w, id)
    await save(w, id, got, `머리말\n${got}`)
  }, { flags })
  t.eq('앞 버전으로 열고 고쳐도 녹음 표의 줄 수', rows(A), 2)

  await kit.run('new', A, async (w) => {
    t.ok('되돌렸다 다시 연 글', (await content(w, id)).startsWith('머리말\n'))
    const now = await marks(w, id)
    t.eq('되돌렸다 다시 연 녹음', now.voices, first.voices)
    t.eq('되돌렸다 다시 연 시각', now.marks, moved(first.marks, 1))
    first = now
    t.ok('백업 파일이 만들어짐', (await backup(w, zip)).size > 0)
  }, { flags })

  for (const [which, d] of [['new', C], ['old', D]]) {
    const by = kit.builds[which].version
    await kit.run(which, d, (w) => restore(w, zip), { flags })
    await kit.run('new', d, async (w) => {
      const now = await marks(w, id)
      t.eq(`${by}에서 되살린 녹음과 시각`, now, first)
      t.eq(`${by}에서 되살린 녹음 파일 수`, recordings(d), 2)
    }, { flags })
  }
}
