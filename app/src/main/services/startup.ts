/**
 * 데이터를 열기 전의 확인. 폴더가 없거나 DB가 사라졌거나 깨졌으면 멈추고 묻는다. 말없이 새로 만들거나 복원하지 않는다.
 * 대화상자는 밖에서 받으므로 Electron에 의존하지 않는다.
 */
import { existsSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { DataPaths } from '../db/paths'
import { reasonOf } from './backup-status'
import { isDamaged } from './data/backup'
import { DB_NAME, listFiles } from './data/files'
import { manualBackups, type Rescue, rescueFiles, setAside } from './data/recover'
import { undoInterrupted } from './data/swap'
import type { Runner } from './jobs'
import { type Msg, tr, trLater } from '../../shared/i18n'
import { atTime, num } from '../../shared/i18n/dates'

export interface Question {
  message: string
  detail: string
  buttons: string[]
}
export interface StartupHost {
  /** 누른 단추의 번호. 창을 닫으면 마지막 단추(끝내기)로 본다 */
  ask(q: Question): Promise<number>
  openFolder(path: string): unknown
  runner: Pick<Runner, 'run'>
  /** 백업을 저장했던 다른 폴더 */
  backupDirs: string[]
  /** 빈 수첩으로 연 뒤 백업 창을 띄운다. files는 찾아 둔, 사용자가 직접 만든 백업 */
  pickBackup(files: string[]): void
}

export interface DataState {
  /** snotion.db의 크기. 없으면 null */
  size: number | null
  /** 아직 DB에 합쳐지지 않은 변경 파일(-wal)의 크기 */
  wal: number
  /** 사용자가 따로 고른 폴더 */
  isCustom: boolean
  hasBackups: boolean
  hasAttachments: boolean
}
/** new = 처음 쓰는 폴더 · lost = 쓰던 흔적은 있는데 DB가 없거나 비었음 */
export function judge(s: DataState): 'open' | 'new' | 'lost' {
  if (s.size) return 'open'
  return s.isCustom || s.hasBackups || s.hasAttachments || s.wal > 0 ? 'lost' : 'new'
}
async function look(paths: DataPaths): Promise<DataState> {
  const size = (n: string): number | null => statSync(join(paths.dataDir, n), { throwIfNoEntry: false })?.size ?? null
  const db = size(DB_NAME)
  if (db) return { size: db, wal: 0, isCustom: paths.isCustom, hasBackups: false, hasAttachments: false }
  return { size: db, wal: size(`${DB_NAME}-wal`) ?? 0, isCustom: paths.isCustom, hasBackups: rescueFiles(paths.dataDir).length > 0 || (await manualBackups(paths.dataDir)).length > 0, hasAttachments: (await listFiles(paths.attachments)).length > 0 }
}

type Choice = 'restore' | 'fresh' | 'pick' | 'folder' | 'quit'
const LABEL: Record<Choice, Msg> = { restore: trLater('이 백업으로 복원'), fresh: trLater('빈 수첩으로 시작'), pick: trLater('빈 수첩으로 시작하고 백업 고르기'), folder: trLater('백업 폴더 열기'), quit: trLater('끝내기') }
const whenOf = (iso: string): string => atTime(new Date(iso), { year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })
/** 무엇을 묻고 어떤 단추를 보일지 정한다. sealed는 암호를 건 가장 최근 백업 */
export function askRescue(why: 'lost' | 'damaged', found: Rescue | null, dir: string, sealed: { path: string; createdAt: string } | null = null): Question & { choices: Choice[] } {
  // pick은 손상된 파일을 치우고 빈 수첩을 만드는 일이라 기본 단추(첫 번째)가 되지 않게 한다
  const choices: Choice[] = [...(found ? (['restore'] as const) : []), ...(why === 'lost' && !sealed ? (['fresh'] as const) : []), 'folder', ...(why === 'damaged' || sealed ? (['pick'] as const) : []), 'quit']
  const pick = tr(LABEL.pick)
  return {
    message: why === 'lost' ? tr('기록이 든 파일을 찾을 수 없습니다') : tr('기록이 든 파일이 손상되어 열 수 없습니다'),
    detail: [
      join(dir, DB_NAME),
      found
        ? tr('쓸 수 있는 가장 최근 백업: {whenOf}, 기록 {entries}개\n그 뒤에 쓴 글은 이 백업에 없습니다.', { whenOf: whenOf(found.createdAt), entries: num(found.entries) })
        : sealed ? tr('저절로 만든 백업 가운데 쓸 수 있는 것이 없습니다.') : why === 'damaged' ? tr('쓸 수 있는 백업을 찾지 못했습니다. 다른 곳에 둔 백업 파일이 있으면 ‘{pick}’를 눌러 고르세요.', { pick }) : tr('쓸 수 있는 백업을 찾지 못했습니다. 다른 곳에 둔 백업 파일이 있으면 백업 폴더에 넣고 앱을 다시 여세요.'),
      ...(sealed ? [found && sealed.createdAt > found.createdAt
        ? tr('암호를 건 더 최근 백업이 있습니다: {whenOf}\n{path}\n이 백업을 쓰려면 ‘{pick}’를 누르고 암호를 입력하세요.', { whenOf: whenOf(sealed.createdAt), path: sealed.path, pick })
        : tr('암호를 건 백업이 있습니다: {whenOf}\n{path}\n이 백업을 쓰려면 ‘{pick}’를 누르고 암호를 입력하세요.', { whenOf: whenOf(sealed.createdAt), path: sealed.path, pick })] : []),
      why === 'damaged' ? tr('손상된 파일은 지우지 않고 AutoBackups 폴더에 옮겨 둡니다.') : tr('첨부 파일과 백업은 그대로 있습니다.')
    ].join('\n\n'),
    buttons: choices.map((c) => tr(LABEL[c])),
    choices
  }
}

/** 따로 고른 데이터 폴더가 없으면 묻는다. 끝내기를 고르면 false */
export async function chooseFolder(paths: DataPaths, host: Pick<StartupHost, 'ask'>): Promise<boolean> {
  while (paths.missing) {
    const answer = await host.ask({
      message: tr('기록을 보관하는 폴더를 찾을 수 없습니다'),
      detail: tr('{missing}\n\n외장 디스크나 네트워크 폴더라면 연결한 뒤 ‘다시 확인’을 누르세요.\n\n기본 폴더에는 옮기기 전의 예전 기록이 있을 수 있습니다. 거기에 쓴 글은 원래 폴더로 합쳐지지 않습니다.', { missing: paths.missing }),
      buttons: [tr('다시 확인'), tr('기본 폴더로 열기'), tr('끝내기@@앱')]
    })
    if (answer === 0) paths.refresh()
    else if (answer === 1) return true
    else return false
  }
  return true
}

/** 데이터를 연다. 문제가 있으면 묻고, 끝내기를 고르면 null */
export async function openData<C>(paths: DataPaths, open: () => Promise<C>, host: StartupHost): Promise<C | null> {
  // 복원하다 꺼졌으면 원래 파일이 되돌림 폴더에 있다. DB가 없다고 묻기 전에 되돌린다
  if (undoInterrupted(paths.dataDir)) console.warn('[startup] 끝나지 않은 복원을 되돌렸습니다.')
  const skip: string[] = []
  for (;;) {
    let why: 'lost' | 'damaged' = 'lost'
    if (judge(await look(paths)) !== 'lost')
      try {
        return await open()
      } catch (e) {
        // 잠겨 있거나 권한이 없는 것은 복원할 일이 아니다
        if (!isDamaged(e)) throw e
        why = 'damaged'
      }
    const found = await host.runner.run('findRescue', { dataDir: paths.dataDir, extra: host.backupDirs, skip })
    const mine = await manualBackups(paths.dataDir, host.backupDirs)
    const { choices, ...q } = askRescue(why, found, paths.dataDir, mine.find((b) => b.sealed) ?? null)
    const choice = choices[await host.ask(q)] ?? 'quit'
    if (choice === 'quit') return null
    if (choice === 'folder') await host.openFolder(found ? dirname(found.path) : existsSync(paths.autoBackups) ? paths.autoBackups : paths.dataDir)
    else if (choice === 'fresh' || choice === 'pick') {
      setAside(paths.dataDir)
      const data = await open()
      if (choice === 'pick') host.pickBackup(mine.map((b) => b.path))
      return data
    } else
      try {
        await host.runner.run('rescue', { dataDir: paths.dataDir, path: found!.path })
      } catch (e) {
        skip.push(found!.path)
        if ((await host.ask({ message: tr('이 백업으로 복원하지 못했습니다'), detail: tr('{reasonOf}\n\n지금 있는 파일은 바뀌지 않았습니다.', { reasonOf: reasonOf(e) }), buttons: [tr('다른 백업 찾기'), tr('끝내기@@앱')] })) !== 0) return null
      }
  }
}
