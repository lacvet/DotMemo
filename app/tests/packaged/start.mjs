// 설치본 둘을 번갈아 켜서, 실행한 때부터 첫 화면이 그려진 때까지 잰다(기록 1만 개)
import { cpSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { makeKit, nap } from './lib/apps.mjs'
import { bundle } from './lib/bundle.mjs'
import { busy, busyText, cores } from './lib/load.mjs'

const { values: opt } = parseArgs({ options: { app: { type: 'string' }, old: { type: 'string' }, times: { type: 'string', default: '9' }, entries: { type: 'string', default: '10000' } } })
if (!opt.app || !opt.old) { console.error('쓰는 법: node tests/packaged/start.mjs --app <새 DotMemo.app> --old <앞 버전 DotMemo.app>'); process.exit(2) }
const builds = { new: bundle(opt.app), old: bundle(opt.old) }
const times = Number(opt.times), entries = Number(opt.entries)
const root = mkdtempSync(join(tmpdir(), 'snv-start-'))
const clean = () => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
process.on('SIGINT', () => process.exit(130))
const kit = makeKit({ root, builds })
process.on('exit', clean)

/** 켜서 첫 그림이 나올 때까지(ms) */
async function paint(which, dir) {
  const s = await kit.start(which, dir)
  const w = await s.main()
  // 준비가 끝난 뒤에 첫 그림이 적히기도 한다
  await w.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length > 0)
  const ms = await w.evaluate((t0) => Math.round(performance.timeOrigin + performance.getEntriesByName('first-contentful-paint')[0].startTime - t0), s.t0)
  await s.stop()
  return ms
}

console.log(`새 ${builds.new.version}, 앞 ${builds.old.version}, ${busyText(busy())}`)
const data = { old: kit.dir('old', { window: [1280, 800] }), new: join(root, 'new') }
console.log(`기록 ${entries}개를 앞 버전으로 만듭니다`)
await kit.run('old', data.old, (w) => w.evaluate(async (n) => {
  const s = window.snotion, day = (i) => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10)
  for (let i = 0; i < n; i += 200) await Promise.all(Array.from({ length: Math.min(200, n - i) }, (_, k) => s.entries.create({ title: '기록 ' + (i + k), entryDate: day((i + k) % 400), content: '업무 내용을 적는다. '.repeat(20) + (k % 4 ? '' : '\n\n- [ ] 확인\n') })))
  await s.settings.setMany({ onboarding_completed: 'true', last_seen_version: '99.0.0' })
}, entries))
cpSync(data.old, data.new, { recursive: true })

// 처음 한 번씩은 자료를 여는 일이 섞여 버린다
for (const v of ['old', 'new']) await paint(v, data[v])
const got = { old: [], new: [] }, seen = []
for (let i = 0; i < times; i++) {
  seen.push(busy())
  for (const v of i % 2 ? ['new', 'old'] : ['old', 'new']) {
    got[v].push(await paint(v, data[v]))
    await nap(300)
  }
}
seen.push(busy())
console.log('\n앱            가운데 값  가장 짧은 값  잰 값(ms)')
for (const v of ['old', 'new']) {
  const s = [...got[v]].sort((a, b) => a - b)
  console.log(`${builds[v].version.padEnd(14)}${String(s[s.length >> 1]).padEnd(11)}${String(s[0]).padEnd(14)}${got[v].join(' ')}`)
}
const load = Math.max(...seen.map((x) => x.load)), free = Math.min(...seen.map((x) => x.idle))
console.log(`잰 동안 가장 바쁠 때: ${busyText({ load, idle: free })}`)
if (free <= 70) console.log('믿지 말 것: 노는 프로세서가 70% 아래로 내려갔습니다. 다른 일이 끝난 뒤 다시 잽니다')
else if (load > cores) console.log('부하 수치가 코어 수보다 높았습니다. 두 앱을 견주는 데만 쓰고, 절대값은 믿지 않습니다')
process.exit(0)
