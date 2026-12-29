/** 찍기 전에 한 번: 앱을 빌드하고 처음 자료를 만든다 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { SNotionBridge } from '../../shared/api'
import { COMPUTERS, ENTRIES, NOW, PROJECTS, SETTINGS } from '../data/work'
import { player } from './page'
import { APP, BUILD, SEED, SHELL, WORK } from './places'
import { openPc } from './stage'

export default async function setup(): Promise<void> {
  rmSync(WORK, { recursive: true, force: true })
  mkdirSync(SEED, { recursive: true })
  execFileSync('npx', ['electron-vite', 'build'], { cwd: APP, env: { ...process.env, SNOTION_OUT: 'out/guide' }, stdio: ['ignore', 'ignore', 'inherit'] })
  writeFileSync(SHELL, await player())
  // 회사 PC에서 볼 모습으로 찍는다. 화면은 이 값으로 단축키 표기와 창 단추를 정한다
  const preload = join(BUILD, 'preload/index.cjs')
  const code = readFileSync(preload, 'utf8')
  const windows = code.replace('platform: process.platform', 'platform: "win32"')
  if (windows === code) throw new Error('preload에서 platform을 찾지 못했습니다. src/guide/capture/setup.ts를 고치세요.')
  writeFileSync(preload, windows)

  const pc = await openPc({ data: SEED, shared: join(WORK, 'none-a'), backup: join(WORK, 'none-b'), computer: COMPUTERS.office })
  const clock = (at: string): Promise<void> => pc.app.evaluate((_e, t) => (globalThis as unknown as { guideClock(t: string): void }).guideClock(t), at)
  await pc.page.evaluate(async ({ projects, settings }) => {
    const { projects: p, settings: s } = (window as unknown as { snotion: SNotionBridge }).snotion
    for (const x of projects) await p.create(x)
    await s.setMany(settings)
  }, { projects: PROJECTS, settings: SETTINGS })
  const today = NOW.slice(0, 10)
  for (const [i, entry] of ENTRIES.entries()) {
    await clock(entry.entryDate! < today ? `${entry.entryDate}T${17 - (i % 3)}:${10 + i}:00` : `${today}T09:0${i % 10}:00`)
    await pc.page.evaluate((e) => (window as unknown as { snotion: SNotionBridge }).snotion.entries.create(e), entry)
  }
  await pc.app.close()
  // 창 크기와 열어 둔 탭은 장마다 새로 시작한다
  rmSync(join(SEED, '.profile'), { recursive: true, force: true })
}
