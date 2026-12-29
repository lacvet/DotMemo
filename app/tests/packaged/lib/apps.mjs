// 설치본을 임시 자료 폴더로 켜고 끄는 일. 켠 것은 모두 여기서 기억해 두었다가 확인이 끝나면 끈다
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { createLegacyData } from '../../legacy-fixture.ts'

export const nap = (ms) => new Promise((r) => setTimeout(r, ms))
export const MAIN = /index\.html(#|$)/
export const EDITOR = /video\/editor/

/** f가 참인 값을 줄 때까지 기다린다. 넘으면 무엇을 기다렸는지 알린다 */
export async function until(f, what, ms = 60_000, gap = 80) {
  const end = Date.now() + ms
  for (;;) {
    const got = await f()
    if (got) return got
    if (Date.now() > end) throw new Error(`기다렸지만 되지 않았습니다: ${what}`)
    await nap(gap)
  }
}

const freePort = () => new Promise((done) => {
  const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)) })
})

/** 시험 창을 둘 점 "x,y". tests/e2e/screen.cjs와 같은 것을 본다: 임시 폴더의 snotion-test-screen, 없으면 SNOTION_TEST_SCREEN */
function spot() {
  try { return readFileSync(join(tmpdir(), 'snotion-test-screen'), 'utf8').trim() } catch { return process.env.SNOTION_TEST_SCREEN ?? '400,300' }
}

export function testEnv(dataDir, lang = 'ko', extra = {}) {
  const env = { ...process.env, SNOTION_DATA_DIR: dataDir, SNOTION_E2E: '1', SNOTION_TEST_SCREEN: spot(), SNOTION_SYSTEM_LANG: lang }
  for (const key of ['ELECTRON_RUN_AS_NODE', 'SNOTION_OUT', 'SNOTION_STILL']) delete env[key]
  return { ...env, ...extra }
}

export function makeKit({ root, builds }) {
  const live = new Set()
  const errors = []
  process.on('exit', () => { for (const p of live) p.kill('SIGKILL') })

  /** 임시 폴더. window는 처음 창의 자리, legacy는 예전 C# 앱의 자료 */
  function dir(name, { window = [1280, 690], legacy = false } = {}) {
    const d = mkdtempSync(join(root, `${name}-`))
    if (legacy) createLegacyData(d)
    if (window) {
      mkdirSync(join(d, '.profile'), { recursive: true })
      const [x, y] = spot().split(',').map(Number)
      writeFileSync(join(d, '.profile/window-state.json'), JSON.stringify({
        main: { x, y: y - 100, width: window[0], height: window[1] },
        // 적어 두지 않으면 편집 창은 주 화면의 가운데에 뜬다
        tools: Object.fromEntries(['paint', 'video', 'steps'].map((id) => [`${id}/editor`, { x, y: y - 100, width: 1200, height: 680 }]))
      }))
    }
    return d
  }
  /** 자료 폴더가 아닌 빈 폴더(맞추기 폴더, 백업 파일 둘 곳) */
  const folder = (name) => mkdtempSync(join(root, `${name}-`))

  /** which는 'new'나 'old'. 창을 고르기 전의 상태를 돌려준다 */
  async function start(which, dataDir, { lang, args = [], flags = [], env, output = false } = {}) {
    const build = builds[which]
    const port = await freePort()
    const t0 = Date.now()
    const proc = spawn(build.bin, ['--mute-audio', ...flags, ...args, `--remote-debugging-port=${port}`], { env: testEnv(dataDir, lang, env), stdio: output ? ['ignore', 'pipe', 'pipe'] : 'ignore' })
    live.add(proc)
    /** output을 켰으면 앱이 표준 출력과 오류로 낸 글 */
    let said = ''
    for (const out of output ? [proc.stdout, proc.stderr] : []) out.on('data', (d) => { said += d })
    const gone = new Promise((r) => proc.once('exit', (code) => { live.delete(proc); r({ code, at: Date.now() }) }))
    const alive = () => { if (proc.exitCode !== null || proc.signalCode !== null) throw new Error(`${build.version}이 켜지는 도중에 끝났습니다(${proc.exitCode ?? proc.signalCode})`); return true }
    const browser = await until(() => alive() && chromium.connectOverCDP(`http://127.0.0.1:${port}`).catch(() => null), `${build.version} 연결`)
    const pages = () => browser.contexts()[0].pages()
    const watched = new WeakSet()
    async function find(url) {
      const page = await until(() => alive() && pages().find((x) => url.test(x.url())), `${build.version}의 창 ${url}`, 60_000, 40)
      if (!watched.has(page)) {
        watched.add(page)
        page.setDefaultTimeout(30_000)
        page.on('console', (m) => m.type() === 'error' && errors.push(`${build.version} ${m.text().slice(0, 200)}`))
        page.on('pageerror', (e) => errors.push(`${build.version} ${String(e).slice(0, 200)}`))
      }
      return page
    }
    const main = async () => { const w = await find(MAIN); await w.waitForFunction(() => window.__snotionReady); return w }
    /** 끄고 걸린 시간을 준다. 8초 안에 끝나지 않으면 null. hard면 바로 죽인다 */
    async function stop(hard = false) {
      const asked = Date.now()
      proc.kill(hard ? 'SIGKILL' : 'SIGTERM')
      const end = await Promise.race([gone, nap(8000)])
      if (!end) { proc.kill('SIGKILL'); await gone; return null }
      await browser.close().catch(() => {})
      return end.at - asked
    }
    return { proc, port, t0, pages, find, main, stop, said: () => said }
  }

  /** 켜고, 첫 창에서 f를 돌리고, 끈다 */
  async function run(which, dataDir, f, { hard = false, ...options } = {}) {
    const s = await start(which, dataDir, options)
    const got = await f(await s.main(), s)
    await s.stop(hard)
    return got
  }

  /** 앱과 그 자식이 연 소켓. seen은 시험의 연결까지 본 줄 수이고, outside는 그것을 뺀 것 */
  function sockets(s) {
    const lines = (cmd, args) => { try { return execFileSync(cmd, args).toString() } catch (e) { return String(e.stdout ?? '') } }
    const pids = [s.proc.pid, ...lines('/usr/bin/pgrep', ['-P', String(s.proc.pid)]).trim().split('\n').filter(Boolean)]
    const found = lines('/usr/sbin/lsof', ['-nP', '-a', '-i', '-p', pids.join(',')]).split('\n').slice(1).filter(Boolean)
    return { seen: found.length, outside: found.filter((x) => !x.includes(`:${s.port}`)).map((x) => x.slice(0, 140)) }
  }

  return { builds, dir, folder, start, run, sockets, errors }
}
