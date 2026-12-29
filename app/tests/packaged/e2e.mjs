// 전체 화면 시험을 조각으로 나누어 몇 개씩 함께 돌린다. 앱은 먼저 빌드해 둔다(npx electron-vite build)
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { loadavg, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values: opt } = parseArgs({ options: { shards: { type: 'string', default: '16' }, jobs: { type: 'string', default: '3' }, dir: { type: 'string', default: resolve(import.meta.dirname, '../..') } } })
const shards = Number(opt.shards), jobs = Number(opt.jobs)
const logs = mkdtempSync(join(tmpdir(), 'snv-e2e-'))
const env = { ...process.env, SNOTION_TEST_SCREEN: process.env.SNOTION_TEST_SCREEN ?? '400,300' }
delete env.SNOTION_OUT
delete env.ELECTRON_RUN_AS_NODE
const live = new Set()
const stop = () => { for (const p of live) { try { process.kill(-p.pid, 'SIGTERM') } catch {} } process.exit(130) }
process.on('SIGINT', stop)
process.on('SIGTERM', stop)

function shard(i) {
  return new Promise((done) => {
    const p = spawn('nice', ['-n', '5', 'npx', 'playwright', 'test', '--workers=1', `--shard=${i}/${shards}`, `--output=${join(logs, `r${i}`)}`], { cwd: opt.dir, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    live.add(p)
    let out = ''
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out += d })
    p.once('close', (code) => { live.delete(p); console.log(`${i}/${shards} exit ${code} ${new Date().toTimeString().slice(0, 8)}`); done({ i, code, out }) })
  })
}

const queue = Array.from({ length: shards }, (_, k) => k + 1)
const results = []
const began = Date.now()
await Promise.all(Array.from({ length: jobs }, async () => { while (queue.length) results.push(await shard(queue.shift())) }))

const totals = {}, failed = new Set()
for (const { out } of results) {
  for (const m of out.matchAll(/^ +(\d+) (passed|failed|flaky|skipped|did not run|interrupted)/gm)) totals[m[2]] = (totals[m[2]] ?? 0) + Number(m[1])
  // 실패와 흔들린 것만 번호를 달고 나온다. 통과, 건너뜀의 줄에는 '1)'이 없다
  for (const m of out.matchAll(/^ +\d+\) (.*\.spec\.ts:\d+:\d+ › .*?)[ ─]*$/gm)) failed.add(m[1])
}
console.log('\n' + Object.entries(totals).map(([k, v]) => `${k} ${v}`).join(', '))
for (const line of [...failed].sort().slice(0, 40)) console.log(' ', line)
console.log(`걸린 시간 ${Math.round((Date.now() - began) / 1000)}초, 부하 ${loadavg()[0].toFixed(1)}`)
const bad = results.filter((r) => r.code !== 0)
if (bad.length) {
  for (const r of bad) writeFileSync(join(logs, `${r.i}.log`), r.out)
  console.log(`실패한 조각 ${bad.map((r) => r.i).sort((a, b) => a - b).join(', ')}. 기록은 ${logs}`)
  process.exit(1)
}
rmSync(logs, { recursive: true, force: true })
