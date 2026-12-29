// 설치 파일, 첫 화면이 읽는 js, 움직이는 설명서, 1000줄이 넘는 파일을 재서 앞 버전과 견준다. 한도를 넘으면 1로 끝난다
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { bundle, openAsar } from './lib/bundle.mjs'

const { values: opt } = parseArgs({ options: { app: { type: 'string' }, old: { type: 'string' }, release: { type: 'string' }, 'old-release': { type: 'string' }, base: { type: 'string' } } })
if (!opt.app) { console.error('쓰는 법: node tests/packaged/size.mjs --app <새 앱> [--old <앞 앱>] [--release <설치 파일 폴더>] [--old-release <폴더>] [--base <앞 버전 커밋>]'); process.exit(2) }
const root = resolve(import.meta.dirname, '../..')
const spec = readFileSync(join(root, 'tests/e2e/first-load.spec.ts'), 'utf8').match(/FIRST_JS = ([\d_]+)/)
if (!spec) throw new Error('first-load.spec.ts에서 첫 화면 한도를 찾지 못했습니다')
const LIMIT = { js: Number(spec[1].replaceAll('_', '')), guide: 5_100_000, lines: 1000 }
const over = []
const n = (x) => (x === undefined ? '-' : x.toLocaleString('en-US'))
const change = (now, was) => (was === undefined || now === undefined ? '' : ` (앞 ${n(was)}, ${now >= was ? '+' : ''}${n(now - was)})`)

/** 첫 화면이 읽는 js와 움직이는 설명서의 크기 */
function inside(path) {
  const b = bundle(path), a = openAsar(b.asar)
  const html = a.read('out/renderer/index.html').toString()
  const files = [...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+\.js)"/g)].map((m) => m[1])
  if (!files.length) throw new Error(`${path}: 첫 화면의 js를 찾지 못했습니다`)
  const got = { version: b.version, js: files.reduce((sum, f) => sum + a.size(`out/renderer/${f}`), 0), guide: a.size('out/renderer/moving-guide.html') }
  a.close()
  return got
}
const now = inside(opt.app), was = opt.old ? inside(opt.old) : undefined
console.log(`새 ${now.version}${was ? `, 앞 ${was.version}` : ''}\n`)
for (const [key, name, limit] of [['js', '첫 화면 js', LIMIT.js], ['guide', '움직이는 설명서', LIMIT.guide]]) {
  console.log(`${name}: ${n(now[key])}바이트${change(now[key], was?.[key])}, 한도 ${n(limit)}, 남은 것 ${n(limit - now[key])}`)
  if (!(now[key] < limit)) over.push(name)
}

/** 설치 파일. 이름에서 버전을 빼면 앞 버전의 짝이 된다 */
function installers(dir) {
  const got = new Map()
  for (const f of readdirSync(dir).filter((x) => /\.(dmg|exe|zip)$/.test(x))) got.set(f.replace(/-\d+\.\d+\.\d+/, ''), statSync(join(dir, f)).size)
  return got
}
if (opt.release) {
  const files = installers(opt.release), before = opt['old-release'] ? installers(opt['old-release']) : new Map()
  console.log('\n설치 파일')
  if (!files.size) over.push('설치 파일 없음')
  for (const [name, size] of files) console.log(`  ${name}: ${(size / 1e6).toFixed(1)}MB${before.has(name) ? ` (앞 ${(before.get(name) / 1e6).toFixed(1)}MB, ${((size - before.get(name)) / 1e6).toFixed(1)}MB)` : ''}`)
} else console.log('\n설치 파일: 재지 않음(--release를 주지 않음)')

const CODE = /\.(ts|tsx|css|js|mjs|cjs)$/
const git = (args) => execFileSync('git', args, { cwd: root, maxBuffer: 64 * 1024 * 1024 }).toString()
const lines = (text) => text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
const current = new Map(git(['ls-files', '--cached', '--others', '--exclude-standard', '--', 'src', 'tests']).split('\n').filter((f) => CODE.test(f)).map((f) => {
  try { return [f, lines(readFileSync(join(root, f), 'utf8'))] } catch { return [f, 0] }
}))
const long = [...current].filter(([, count]) => count > LIMIT.lines)
let before = ''
if (opt.base) {
  const counts = git(['grep', '-c', '', opt.base, '--', 'src', 'tests']).split('\n').map((l) => l.match(/^[^:]+:(.+):(\d+)$/)).filter(Boolean)
  before = ` (앞 ${counts.filter((m) => CODE.test(m[1]) && Number(m[2]) > LIMIT.lines).length}개, ${opt.base})`
}
console.log(`\n1000줄이 넘는 파일: ${long.length}개${before}, 본 파일 ${current.size}개`)
for (const [f, count] of long) console.log(`  ${f} ${count}줄`)
if (long.length) over.push('1000줄이 넘는 파일')
console.log(over.length ? `\n한도를 넘음: ${over.join(', ')}` : '\n모두 한도 안')
process.exit(over.length ? 1 : 0)
