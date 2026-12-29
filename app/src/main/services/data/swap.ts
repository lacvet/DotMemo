/**
 * 준비가 끝난 데이터를 현재 데이터와 바꾼다. 이름 변경만 하므로 짧게 끝나고, 어느 단계에서 실패해도 되돌린다.
 * 도중에 앱이 꺼져도 다음 실행에서 되돌릴 수 있게, 옮기기 전에 되돌림 폴더에 기록(journal)을 남긴다.
 */
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, writeSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { applyPragmas, migrate } from '../../db/migrate'
import { Sqlite } from '../../db/sqlite'
import type { Core } from '../../core'
import { DB_NAME } from './files'
import { tr } from '../../../shared/i18n'

export const ROLLBACK_DIR = '.snotion-rollback'
const JOURNAL = 'journal.json'

/** replace: 준비한 것으로 교체 · remove: 현재 것을 치움 · keep: 그대로 둠 */
export type Action = 'replace' | 'remove' | 'keep'
export interface SwapPlan {
  attachments: Action
  snippets: Action
  encryption: Action
}
interface Step {
  name: string
  action: Action
  existed: boolean
}

export function renameRetry(from: string, to: string): void {
  for (let i = 0; ; i++) {
    try {
      renameSync(from, to)
      return
    } catch (e) {
      if (process.platform !== 'win32' || i >= 8) throw e
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50 * (i + 1))
    }
  }
}

function writeJournal(dir: string, steps: Step[]): void {
  const fd = openSync(join(dir, JOURNAL), 'w')
  try {
    writeSync(fd, JSON.stringify({ steps }))
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
}

/** 기록이 비었거나 깨졌으면 되돌림 폴더에 실제로 있는 것만 제자리로 옮긴다. 옮기기 전에 꺼졌으면 아무것도 없다 */
function readSteps(back: string): Step[] {
  try {
    const { steps } = JSON.parse(readFileSync(join(back, JOURNAL), 'utf8')) as { steps: Step[] }
    if (Array.isArray(steps)) return steps
  } catch {
    /* 아래에서 폴더를 보고 정한다 */
  }
  return readdirSync(back).filter((n) => n !== JOURNAL).map((name) => ({ name, action: 'replace', existed: true }))
}

/** 되돌림 폴더의 내용을 제자리로 옮긴다. 이미 옮긴 단계만 되돌리므로 여러 번 불러도 결과가 같다. */
function undo(dataDir: string): void {
  const back = join(dataDir, ROLLBACK_DIR)
  for (const s of readSteps(back)) {
    const cur = join(dataDir, s.name)
    const old = join(back, s.name)
    if (existsSync(old)) {
      rmSync(cur, { recursive: true, force: true })
      renameRetry(old, cur)
    } else if (!s.existed) rmSync(cur, { recursive: true, force: true })
  }
  rmSync(back, { recursive: true, force: true })
}

/** DB를 열기 전에 끝나지 않은 교체를 되돌린다. 되돌렸으면 true */
export function undoInterrupted(dataDir: string): boolean {
  if (!existsSync(join(dataDir, ROLLBACK_DIR, JOURNAL))) return false
  undo(dataDir)
  return true
}

/** 지난 실행에서 교체가 끝나지 않았으면 원래 데이터로 되돌린다. 되돌렸으면 true */
export async function recoverInterruptedSwap(core: Core): Promise<boolean> {
  const back = join(core.paths.dataDir, ROLLBACK_DIR)
  if (!existsSync(back)) return false
  if (!existsSync(join(back, JOURNAL))) {
    // 기록이 없으면 교체가 이미 끝난 뒤 정리만 못 한 것이다
    await rm(back, { recursive: true, force: true })
    return false
  }
  await core.withClosedDb(() => undo(core.paths.dataDir))
  return true
}

export async function swapIn(core: Core, stageDir: string, plan: SwapPlan, onStep: (name: string) => void = () => {}): Promise<void> {
  const dir = core.paths.dataDir
  const back = join(dir, ROLLBACK_DIR)
  if (existsSync(join(back, JOURNAL))) throw new Error(tr('이전 복원 작업이 끝나지 않았습니다. 앱을 다시 시작한 뒤 시도하세요.'))
  rmSync(back, { recursive: true, force: true })
  if (plan.attachments === 'replace') mkdirSync(join(stageDir, 'attachments'), { recursive: true })
  // 콜백을 동기로 유지한다: DB가 닫혀 있는 동안 다른 IPC 호출이 끼어들지 못한다
  await core.withClosedDb(() => {
    const steps: Step[] = [
      { name: DB_NAME, action: 'replace' as const }, { name: `${DB_NAME}-wal`, action: 'remove' as const }, { name: `${DB_NAME}-shm`, action: 'remove' as const },
      { name: 'attachments', action: plan.attachments }, { name: 'snippets.json', action: plan.snippets }, { name: 'encryption.dat', action: plan.encryption }
    ].filter((s) => s.action !== 'keep').map((s) => ({ ...s, existed: existsSync(join(dir, s.name)) }))
    mkdirSync(back)
    writeJournal(back, steps)
    try {
      for (const s of steps) {
        onStep(`out:${s.name}`)
        if (s.existed) renameRetry(join(dir, s.name), join(back, s.name))
      }
      for (const s of steps) {
        onStep(`in:${s.name}`)
        if (s.action === 'replace') renameRetry(join(stageDir, s.name), join(dir, s.name))
      }
      mkdirSync(join(dir, 'attachments'), { recursive: true })
      onStep('open')
      const db = new Sqlite(join(dir, DB_NAME))
      try {
        applyPragmas(db)
        migrate(db)
        db.get('SELECT COUNT(*) AS n FROM entries')
      } finally {
        db.close()
      }
      rmSync(join(back, JOURNAL))
    } catch (e) {
      undo(dir)
      throw new Error(tr('데이터를 교체하지 못해 원래 상태로 되돌렸습니다. {why}', { why: e instanceof Error ? e.message : String(e) }), { cause: e })
    }
  })
  await rm(back, { recursive: true, force: true }).catch(() => {})
}
