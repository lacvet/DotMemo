// 설치본 확인 열세 가지를 차례로 돌린다. 쓰는 방법은 README.md
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { makeKit } from './lib/apps.mjs'
import { bundle } from './lib/bundle.mjs'
import { busy, busyText } from './lib/load.mjs'
import { makeReport } from './lib/report.mjs'

export const CHECKS = ['lang', 'days', 'voice', 'tools', 'steps', 'alone', 'backup', 'words', 'files', 'office', 'clips', 'hear', 'polish', 'lines', 'leave']
const LIMIT = 360_000
const { values: opt } = parseArgs({ options: {
  app: { type: 'string' }, old: { type: 'string' }, only: { type: 'string' }, video: { type: 'string' }, shots: { type: 'string' }, 'expect-version': { type: 'string' },
  keep: { type: 'boolean' }, verbose: { type: 'boolean' }, one: { type: 'string' }, root: { type: 'string' }, result: { type: 'string' }
} })
const usage = (why) => { console.error(`${why}\n쓰는 법: node tests/packaged/run.mjs --app <새 DotMemo.app> --old <앞 버전 DotMemo.app> [--only ${CHECKS.join(',')}]`); process.exit(2) }
if (!opt.app || !opt.old) usage('--app과 --old가 있어야 합니다')
const builds = { new: bundle(opt.app), old: bundle(opt.old) }
const video = resolve(opt.video ?? join(import.meta.dirname, '../fixtures/video/clip.mp4'))

/** 확인 하나를 이 프로세스에서 돌리고 결과를 파일에 적는다 */
async function one(name) {
  const kit = makeKit({ root: opt.root, builds })
  kit.video = video
  kit.shots = opt.shots && resolve(opt.shots)
  const t = makeReport()
  const write = () => writeFileSync(opt.result, JSON.stringify({ fails: t.fails, count: t.count(), skipped: t.skipped() }))
  try {
    const { default: check } = await import(`./checks/${name}.mjs`)
    await check(kit, t)
    t.eq('화면의 오류 기록', kit.errors, [])
  } catch (e) {
    t.fails.push(`멈춤: ${e.message.split('\n').slice(0, 4).join(' ').slice(0, 500)}`)
    if (kit.errors.length) t.fails.push(`화면의 오류 기록: ${kit.errors.join(' | ').slice(0, 500)}`)
    console.log(e.stack)
  }
  write()
  process.exit(t.fails.length ? 1 : 0)
}

/** 확인마다 프로세스를 따로 둔다. 멈추면 그 프로세스와 거기서 켠 앱을 한 묶음으로 끝낸다 */
async function child(name) {
  const root = mkdtempSync(join(tmpdir(), `snv-${name}-`)), result = join(root, 'result.json')
  const began = Date.now()
  const args = [process.argv[1], '--one', name, '--root', root, '--result', result, '--app', builds.new.app, '--old', builds.old.app, '--video', video, ...(opt.shots ? ['--shots', opt.shots] : [])]
  const p = spawn(process.execPath, args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
  let log = ''
  for (const out of [p.stdout, p.stderr]) out.on('data', (d) => { log += d; if (opt.verbose) process.stdout.write(d) })
  const group = () => { try { process.kill(-p.pid, 'SIGKILL') } catch {} }
  let late = false
  const timer = setTimeout(() => { late = true; group() }, LIMIT)
  process.once('SIGINT', group)
  process.once('SIGTERM', group)
  await new Promise((r) => p.once('close', r))
  clearTimeout(timer)
  group()
  process.removeListener('SIGINT', group)
  process.removeListener('SIGTERM', group)
  const got = existsSync(result) ? JSON.parse(readFileSync(result, 'utf8')) : { fails: [late ? `${LIMIT / 1000}초를 넘겨 끝냈습니다` : '결과 없이 끝났습니다'], count: 0 }
  if (got.fails.length && !opt.verbose) console.log(log.trimEnd())
  if (opt.keep) console.log('남긴 폴더', root)
  else rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
  return { name, ...got, seconds: Math.round((Date.now() - began) / 1000) }
}

const verdict = (r) => (r.fails.length ? '실패' : r.skipped ? '건너뜀' : '통과')
const width = (s) => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 2 : 1), 0)
const pad = (s, n) => s + ' '.repeat(Math.max(0, n - width(s)))

async function all() {
  const names = opt.only ? opt.only.split(',') : CHECKS
  const unknown = names.filter((x) => !CHECKS.includes(x))
  if (unknown.length) usage(`모르는 확인: ${unknown}`)
  if (!existsSync(video)) usage(`시험 영상이 없습니다: ${video}`)
  if (builds.new.version === builds.old.version) usage(`두 앱의 버전이 같습니다(${builds.new.version}). --old에는 앞 버전을 줍니다`)
  if (opt['expect-version'] && opt['expect-version'] !== builds.new.version) usage(`새 앱의 버전이 ${builds.new.version}입니다. ${opt['expect-version']}이어야 합니다`)
  if (opt.shots) mkdirSync(opt.shots, { recursive: true })
  console.log(`새 ${builds.new.version}, 앞 ${builds.old.version}, ${busyText(busy())}`)
  const results = []
  for (const name of names) {
    console.log(`\n== ${name}`)
    const got = await child(name)
    console.log(`${name}: ${verdict(got)} (${got.seconds}초)`)
    results.push(got)
  }
  const titles = await Promise.all(names.map(async (n) => (await import(`./checks/${n}.mjs`)).title))
  console.log(`\n${pad('확인', 26)}${pad('결과', 8)}${pad('본 것', 8)}${pad('시간', 8)}까닭`)
  results.forEach((r, i) => {
    console.log(`${pad(`${r.name} (${titles[i]})`, 26)}${pad(verdict(r), 8)}${pad(String(r.count), 8)}${pad(r.seconds + '초', 8)}${r.fails[0] ?? r.skipped ?? ''}`)
    for (const f of r.fails.slice(1)) console.log(' '.repeat(50) + f)
  })
  process.exit(results.some((r) => r.fails.length) ? 1 : 0)
}

await (opt.one ? one(opt.one) : all())
