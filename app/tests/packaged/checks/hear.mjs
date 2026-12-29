// 받아쓰기: 진짜 엔진과 받아쓰기 파일로 한 녹음을 받아쓴다. 도중에 녹음을 시작하고 앱을 끈 뒤 잇고, 앞 버전과 오가고, 회사 정책으로 끈다
import { createHash } from 'node:crypto'
import { constants, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { SPEECH_MODEL } from '../../../src/shared/tools/speech.ts'
import { nap, until } from '../lib/apps.mjs'
import { atLeast } from '../lib/bundle.mjs'
import { content, version } from '../lib/page.mjs'
import { bringRecording, childrenOf, holders, running } from '../lib/speech.mjs'

export const title = '받아쓰기'
const WORK = process.env.SNOTION_WORK ?? join(homedir(), 'SNotion-work')
const MODEL = process.env.SNOTION_SPEECH_MODEL ?? join(WORK, 'models/speech-5.27', SPEECH_MODEL.file)
const AUDIO = process.env.SNOTION_SPEECH_AUDIO ?? join(WORK, 'speech-bench/stage0/audio/yuna-clean.wav')
/** 25~30초씩 세 조각이 되는 길이 */
const SECONDS = 70
/** 대본의 낱말. 첫 조각, 둘째 조각, 셋째 조각에 하나씩 */
const WORDS = ['품질', '생산량', '편성표']
const BODY = '- 받아쓰기 확인\n'
const flags = ['--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required']

const job = (w) => w.evaluate(() => window.snotion.voice.hearing().then((x) => x.jobs[0] ?? null))
const order = (w, voice, what) => w.evaluate(([v, o]) => window.snotion.voice.hear(v, o), [voice, what])
const voices = (w, id) => w.evaluate((id) => window.snotion.voice.list(id).then((x) => x.voices), id)
const files = (w, id) => w.evaluate((id) => window.snotion.attachments.list(id).then((x) => x.map((a) => a.fileName)), id)
const phase = (w) => w.evaluate(() => window.snotion.voice.live().then((x) => x?.live.phase ?? null))
const speech = (d) => join(d, '.profile/Speech')
const pending = (d) => (existsSync(join(speech(d), 'jobs')) ? readdirSync(join(speech(d), 'jobs')) : [])
const attached = (d, end) => readdirSync(join(d, 'attachments'), { recursive: true }).map(String).filter((f) => f.endsWith(end)).sort()
const prints = (d) => ['.m4a', '.vtt'].flatMap((end) => attached(d, end)).map((f) => `${f} ${createHash('sha256').update(readFileSync(join(d, 'attachments', f))).digest('hex')}`)
const logs = (d) => {
  const at = join(d, '.profile/logs')
  return existsSync(at) ? readdirSync(at).map((f) => readFileSync(join(at, f), 'utf8')).join('') : ''
}

/** 받아쓰기 파일을 앱의 Speech에 놓는다. 고르는 창을 띄우지 않는다. source는 한 번 옮겨 둔 것이라 바로 복제된다 */
function place(dataDir, source) {
  mkdirSync(speech(dataDir), { recursive: true })
  const to = join(speech(dataDir), SPEECH_MODEL.file)
  copyFileSync(source, to, constants.COPYFILE_FICLONE)
  return realpathSync(to)
}

/** 기록을 만들고 녹음을 붙인다 */
async function prepare(w, folder) {
  const id = await w.evaluate(async (body) => {
    const s = window.snotion
    await s.settings.setMany({ v5_tool_voice_told: 'true', onboarding_completed: 'true' })
    const e = await s.entries.create({ title: '받아쓸 회의' })
    await s.entries.saveContent(e.id, e.content, body)
    return e.id
  }, BODY)
  await bringRecording(w, id, AUDIO, SECONDS, folder)
  const [voice] = await voices(w, id)
  return { id, voice: voice.id, name: voice.name, seconds: Math.round(voice.duration / 1000) }
}

/** 받아쓰는 중이 되기를 기다려 엔진 프로세스의 번호를 준다. 그동안 바깥 연결과 엔진의 자식을 본다 */
async function engine(kit, t, w, s, model, when) {
  await until(async () => { const j = await job(w); return j?.state === 'running' && !j.checking }, `${when} 받아쓰는 중`, 90_000, 100)
  const pids = holders(model)
  t.eq(`${when} 받아쓰기 파일을 연 프로세스는 하나`, pids.length, 1)
  const [pid] = pids
  t.ok(`${when} 엔진은 앱이 낳은 프로세스`, childrenOf(s.proc.pid).includes(pid), { pid, app: s.proc.pid })
  const net = kit.sockets(s)
  t.ok('소켓 검사가 시험의 연결은 본다', net.seen > 0, net.seen)
  t.eq(`${when} 앱과 자식이 바깥으로 연 소켓`, net.outside, [])
  t.eq(`${when} 엔진이 낳은 프로세스`, childrenOf(pid), [])
  return pid
}

/** 조각 하나가 더 끝날 때까지 기다린다. 기다리는 동안에도 연결과 자식을 본다 */
async function onePiece(kit, w, s, pid, from, seen) {
  return until(async () => {
    seen.children.push(...childrenOf(pid))
    seen.outside.push(...kit.sockets(s).outside)
    const j = await job(w)
    if (j?.state === 'failed') throw new Error(`받아쓰지 못했습니다: ${j.fail} ${j.detail}`)
    return !j || j.at > from ? (j ?? { at: SECONDS, done: true }) : null
  }, `${from}초 뒤의 조각`, 150_000, 400)
}

export default async function check(kit, t) {
  if (!atLeast(kit.builds.new.version, '5.27.0')) return t.skip(`받아쓰기는 5.27.0부터입니다(새 앱 ${kit.builds.new.version})`)
  if (!existsSync(MODEL)) return t.skip(`받아쓰기 파일이 없습니다: ${MODEL}`)
  if (!existsSync(AUDIO)) return t.skip(`시험 소리가 없습니다: ${AUDIO}`)
  t.eq('받아쓰기 파일의 크기', statSync(MODEL).size, SPEECH_MODEL.size)
  const scratch = kit.folder('speech')
  const source = join(scratch, SPEECH_MODEL.file)
  copyFileSync(MODEL, source)

  const A = kit.dir('a')
  const model = place(A, source)
  const seen = { children: [], outside: [] }
  let said = '', note, at

  // 첫째 켜기: 첫 조각 → 녹음을 시작해 멈춤 → 끝내고 이음 → 둘째 조각 → 앱 끄기
  let s = await kit.start('new', A, { flags, output: true })
  let w = await s.main()
  t.eq('새 앱의 버전', await version(w), kit.builds.new.version)
  note = await prepare(w, scratch)
  t.eq('붙인 녹음의 길이(초)', note.seconds, SECONDS)
  const meeting = await w.evaluate(() => window.snotion.entries.create({ title: '다음 회의' }).then((e) => e.id))
  const began = Date.now()
  await order(w, note.voice, 'start')
  // 배터리로 돌려도 기다리지 않고, 스레드 수가 자리를 비운 시간에 따라 바뀌지 않게 한다
  await order(w, note.voice, 'rush')
  let pid = await engine(kit, t, w, s, model, '처음')
  const first = await onePiece(kit, w, s, pid, 0, seen)
  t.info('첫 조각까지(초)', Math.round((Date.now() - began) / 1000))
  t.ok('첫 조각 뒤에 남은 것이 있음', !first.done && first.at < SECONDS - 25, first.at)
  at = first.at

  const asked = Date.now()
  const starting = w.evaluate((id) => window.snotion.voice.start(id), meeting)
  await until(() => !running(pid), '녹음을 시작한 뒤 엔진이 꺼짐', 8000, 20)
  const off = Date.now() - asked
  t.ok(`녹음을 시작하면 엔진이 1초 안팎에 꺼짐(${off}ms)`, off < 2000, off)
  await starting
  await until(async () => (await phase(w)) === 'live', '녹음 중', 30_000, 100)
  const held = await job(w)
  t.eq('녹음하는 동안 받아쓰기는 녹음을 기다림', [held?.state, held?.wait, held?.at], ['waiting', 'voice', at])
  await nap(2000)
  t.eq('녹음하는 동안 받아쓰기 파일을 연 프로세스', holders(model), [])
  const resumed = Date.now()
  await w.evaluate(() => window.snotion.voice.order({ what: 'stop' }))
  await until(async () => (await phase(w)) === null, '녹음 끝', 30_000, 100)
  pid = await engine(kit, t, w, s, model, '녹음 뒤')
  t.info('녹음을 끝낸 뒤 다시 받아쓰기까지(ms)', Date.now() - resumed)
  const second = await onePiece(kit, w, s, pid, at, seen)
  t.ok('녹음 뒤에 이어서 다음 조각을 받아씀', second.at > at && !second.done, second)
  at = second.at

  const quit = await s.stop()
  t.ok('받아쓰는 도중에 끝내면 앱이 스스로 끝남', quit !== null, quit)
  t.info('끝내는 데 걸린 시간(ms)', quit)
  await until(() => !running(pid), '앱을 끈 뒤 엔진이 꺼짐', 5000, 50).catch(() => {})
  t.eq('앱을 끈 뒤 남은 엔진 프로세스', holders(model), [])
  t.eq('끈 뒤 이어 하기 파일', pending(A).filter((f) => f.endsWith('.jsonl')).length, 1)
  t.eq('끈 뒤에는 아직 글이 없음', attached(A, '.vtt'), [])
  said += s.said()

  // 둘째 켜기: 이어서 끝낸다
  s = await kit.start('new', A, { flags, output: true })
  w = await s.main()
  const kept = await until(() => job(w), '다시 켠 뒤 맡긴 것', 30_000, 100)
  t.ok('다시 켜면 받아쓴 데서 이음', kept.at >= at, [kept.at, at])
  await order(w, note.voice, 'rush')
  pid = await engine(kit, t, w, s, model, '다시 켠 뒤')
  await onePiece(kit, w, s, pid, SECONDS - 1, seen)
  t.info('시작부터 끝까지(초, 녹음과 다시 켜기 포함)', Math.round((Date.now() - began) / 1000))
  await until(() => !running(pid), '다 된 뒤 엔진이 사라짐', 10_000, 50)
  t.ok('다 된 뒤 엔진 프로세스가 사라짐', !running(pid) && holders(model).length === 0, holders(model))
  t.eq('받아쓰는 동안 본 바깥 연결', [...new Set(seen.outside)], [])
  t.eq('받아쓰는 동안 본 엔진의 자식 프로세스', [...new Set(seen.children)], [])
  const stem = note.name.replace(/\.m4a$/, '')
  t.eq('녹음 곁에 .vtt 첨부', (await files(w, note.id)).filter((f) => f.endsWith('.vtt')), [`${stem}.vtt`])
  const [linked] = await voices(w, note.id)
  t.ok('글이 녹음과 이어짐', !!linked.transcript, linked)
  const heard = await w.evaluate((v) => window.snotion.voice.heard(v), note.voice)
  const text = heard.lines.map((l) => l.text).join(' ')
  for (const word of WORDS) t.ok(`글에 '${word}'`, text.includes(word), text.slice(0, 280))
  t.eq('받아쓰지 못한 곳', heard.gaps, [])
  t.eq('Speech/jobs에 남은 것', pending(A), [])
  t.eq('본문은 그대로', await content(w, note.id), BODY)
  await nap(500)
  t.ok('끝내면 앱이 스스로 끝남', (await s.stop()) !== null)
  said += s.said()
  const written = said + logs(A)
  t.eq('출력과 로그에 받아쓴 글', heard.lines.map((l) => l.text).filter((x) => x.length >= 8 && written.includes(x)), [])
  t.ok('엔진이 막은 시도 없음', !written.includes('speech-blocked'), written.split('\n').filter((x) => x.includes('speech-blocked')).slice(0, 3))

  // 앞 버전과 오가기
  const before = prints(A)
  const vtt = `${stem}.vtt`
  await kit.run('old', A, async (w) => {
    t.eq('앞 버전에서 본문', await content(w, note.id), BODY)
    const list = await voices(w, note.id)
    t.eq('앞 버전에서 녹음', list.map((v) => [v.name, Math.round(v.duration / 1000), v.url !== null]), [[note.name, SECONDS, true]])
    t.ok('앞 버전의 첨부에 .vtt', (await files(w, note.id)).includes(vtt), await files(w, note.id))
    await w.getByText('받아쓸 회의').first().click()
    const panel = w.getByRole('complementary', { name: '정보 패널' })
    if (!(await panel.isVisible())) await w.getByRole('button', { name: '정보 패널', exact: true }).click()
    await panel.getByRole('button', { name: '첨부 파일' }).click()
    t.ok('앞 버전 화면의 첨부 목록에 .vtt', await panel.getByRole('button', { name: vtt }).first().waitFor({ timeout: 10_000 }).then(() => true, () => false))
  }, { flags })
  t.eq('앞 버전으로 연 뒤 녹음과 글 파일', prints(A), before)
  await kit.run('new', A, async (w) => {
    t.eq('다시 새 앱에서 본문', await content(w, note.id), BODY)
    const [again] = await voices(w, note.id)
    t.eq('다시 새 앱에서 글이 녹음과 이어짐', again.transcript, linked.transcript)
    t.eq('다시 새 앱에서 읽은 글', await w.evaluate((v) => window.snotion.voice.heard(v), note.voice), heard)
  }, { flags })

  // 회사 정책
  const B = kit.dir('b')
  const shut = place(B, source)
  const policy = join(scratch, 'policy.json')
  writeFileSync(policy, JSON.stringify({ version: 1, transcribe: 'off' }))
  await kit.run('new', B, async (w) => {
    const x = await prepare(w, scratch)
    t.eq('정책으로 끈 것이 보임', await w.evaluate(() => window.snotion.voice.model().then((m) => m.off)), true)
    const refused = await order(w, x.voice, 'start').then(() => null, (e) => String(e.message))
    t.ok('정책으로 끄면 새로 받아쓰지 못함', refused !== null, refused)
    await nap(1500)
    t.eq('정책으로 끈 뒤 맡긴 것', [await job(w), pending(B)], [null, []])
    t.eq('정책으로 끄면 엔진이 뜨지 않음', holders(shut), [])
  }, { flags, env: { SNOTION_POLICY: policy } })
}
