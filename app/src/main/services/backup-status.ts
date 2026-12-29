/**
 * 백업이 잘되고 있는지에 대한 기록. DB가 깨지거나 예전 백업을 복원해도 틀어지지 않도록 앱 프로필에 둔다.
 */
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { BackupStatus } from '../../shared/types'
import { lang, type Msg, tr, trLater } from '../../shared/i18n'

/** 앱 프로필 안의 파일 이름 */
export const STATUS_FILE = 'backup-status.json'
const STALE = 3 * 86_400_000
type Kind = 'manual' | 'auto' | 'safety'
export interface BackupRun {
  at: string | null
  dir: string | null
  /** 정한 폴더를 쓸 수 없어 데이터 폴더에 저장했다 */
  fallback: boolean
  failedAt: string | null
  reason: string | null
  /** 마지막 성공 뒤 연속으로 실패한 횟수 */
  failures: number
  /** 마지막 백업에 읽지 못해 넣지 못한 동영상 프로젝트의 수와, 그러기 시작한 때 */
  missed?: { videos: number; since: string }
}
/** 두 번째 위치 */
interface Second {
  /** 고른 폴더와 그 안의 이 컴퓨터 폴더 */
  dir: string
  own: string | null
  at: string | null
  since: string
  reason: string | null
}
interface Saved { dataDir: string; runs: Partial<Record<Kind, BackupRun>>; second?: Second }
const NEVER: BackupRun = { at: null, dir: null, fallback: false, failedAt: null, reason: null, failures: 0 }

const REASONS: [RegExp, Msg][] = [
  [/ENOSPC|disk is full/i, trLater('디스크에 남은 공간이 없습니다.')],
  [/EACCES|EPERM|EROFS/, trLater('폴더에 쓸 수 없습니다. 권한을 확인하세요.')],
  [/ENOENT|ENOTDIR|ENXIO|EIO/, trLater('폴더나 파일을 읽을 수 없습니다. 디스크가 연결되어 있는지 확인하세요.')],
  [/malformed|not a database/i, trLater('데이터베이스가 손상되었습니다.')],
  [/database is locked|SQLITE_BUSY/i, trLater('다른 프로그램이 데이터베이스를 쓰고 있습니다.')]
]
/** Node와 SQLite가 적은 그대로의 글. 앱이 옮겨 적은 글은 대문자나 제 나라 글자로 시작한다 */
const RAW = /^(?:Error: )?(?:E[A-Z]{3,}\b|SQLITE_|database |disk |file is |attempt )/
/** 화면에 보일 이유. worker를 거치면 오류 코드가 사라지므로 문구로 알아본다 */
export function reasonOf(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e)
  const known = REASONS.find(([re]) => re.test(m))
  return known && (lang() === 'ko' ? !/[가-힣]/.test(m) : RAW.test(m)) ? tr(known[1]) : m
}

/** 한두 번 실패한 것은 곧 다시 시도하므로 알리지 않는다 */
export const isFailing = (r: BackupRun, now: number): boolean => r.failures >= 2 || (r.failures === 1 && r.at !== null && now - Date.parse(r.at) > STALE)

function read(file: string): Saved | null {
  try {
    const v = JSON.parse(readFileSync(file, 'utf8')) as Saved
    return typeof v.dataDir === 'string' && v.runs && typeof v.runs === 'object' ? v : null
  } catch {
    return null
  }
}
/** 이 데이터 폴더의 백업을 저장했던 폴더. DB를 열 수 없을 때 백업을 찾는 데 쓴다 */
export function knownBackupDirs(file: string, dataDir: string): string[] {
  const v = read(file)
  return v && resolve(v.dataDir) === resolve(dataDir) ? [...new Set([...Object.values(v.runs).map((r) => r.dir), v.second?.own].filter((d) => typeof d === 'string'))] : []
}

export class BackupLog {
  private runs: Saved['runs']
  private second: Second | undefined
  private damage: string | null = null

  constructor(private file: string | null, private dataDir: string, private changed: () => void = () => {}) {
    const v = file ? read(file) : null
    const mine = v && resolve(v.dataDir) === resolve(dataDir) ? v : null
    this.runs = mine?.runs ?? {}
    this.second = mine?.second
  }
  private set(kind: Kind, patch: Partial<BackupRun>): void {
    this.runs[kind] = { ...NEVER, ...this.runs[kind], ...patch }
    this.write()
  }
  private write(): void {
    if (this.file)
      try {
        writeFileSync(`${this.file}.tmp`, JSON.stringify({ dataDir: this.dataDir, runs: this.runs, second: this.second } satisfies Saved, null, 2))
        renameSync(`${this.file}.tmp`, this.file)
      } catch (e) {
        console.error('[backup-status]', e) // 화면에는 메모리의 값을 보여 준다
      }
    this.changed()
  }
  succeeded(kind: Kind, target: string, at: Date, { fallback = false, missedVideos = 0 } = {}): void {
    const missed = missedVideos ? { videos: missedVideos, since: this.runs[kind]?.missed?.since ?? at.toISOString() } : undefined
    this.set(kind, { ...NEVER, at: at.toISOString(), dir: dirname(target), fallback, missed })
  }
  failed(kind: Kind, e: unknown, at: Date): void {
    this.set(kind, { failedAt: at.toISOString(), reason: reasonOf(e), failures: (this.runs[kind]?.failures ?? 0) + 1 })
  }
  /** 두 번째 위치에 저장했거나, 이미 있는 것을 확인했다. 확인만 했을 때는 한 시간에 한 번만 적는다 */
  secondSaved(dir: string, own: string, now: Date, copied: boolean): void {
    const s = this.second
    if (!copied && s?.dir === dir && s.own === own && !s.reason && s.at && now.getTime() - Date.parse(s.at) < 3_600_000) return
    this.second = { dir, own, at: now.toISOString(), since: s?.dir === dir ? s.since : now.toISOString(), reason: null }
    this.write()
  }
  /** 처음 생긴 이유면 true */
  secondFailed(dir: string, e: unknown, now: Date): boolean {
    const s = this.second?.dir === dir ? this.second : undefined
    const reason = reasonOf(e)
    if (s?.reason === reason) return false
    this.second = { dir, own: s?.own ?? null, at: s?.at ?? null, since: s?.since ?? now.toISOString(), reason }
    this.write()
    return true
  }
  /** 시작할 때 한 검사의 결과. 복원하면 지운다 */
  setDamage(reason: string | null): void {
    if (this.damage === reason) return
    this.damage = reason
    this.changed()
  }

  state(o: { auto: boolean; hasAttachments: boolean; second?: string }, now = Date.now()): BackupStatus {
    const all = Object.entries(this.runs) as [Kind, BackupRun][]
    // 꺼 둔 자동 백업의 예전 실패는 알리지 않는다
    const live = all.filter(([k]) => k === 'safety' || (k === 'auto' && o.auto))
    const last = all.filter(([, r]) => r.at).sort(([, a], [, b]) => b.at!.localeCompare(a.at!))[0]
    const bad = live.filter(([, r]) => r.failures > 0).sort(([, a], [, b]) => Number(isFailing(b, now)) - Number(isFailing(a, now)) || b.failedAt!.localeCompare(a.failedAt!))[0]?.[1]
    const second = this.second?.dir === o.second ? this.second : undefined
    // 오래된 백업이 차례로 지워지므로, 며칠째 넣지 못하고 있으면 알린다
    const missed = live.flatMap(([, r]) => r.missed ?? []).sort((a, b) => a.since.localeCompare(b.since))[0]
    return {
      lastAt: last?.[1].at ?? null, lastKind: last?.[0] ?? null, dir: last?.[1].dir ?? null,
      fallback: o.auto && !!this.runs.auto?.fallback,
      failedAt: bad?.failedAt ?? null, reason: this.damage ?? bad?.reason ?? null,
      warning: this.damage ? 'damaged' : bad && isFailing(bad, now) ? 'failing' : second?.reason && now - Date.parse(second.at ?? second.since) > STALE ? 'second'
        : missed && now - Date.parse(missed.since) > STALE ? 'videos' : null,
      missedVideos: missed?.videos ?? 0,
      attachmentsUnsaved: !o.auto && o.hasAttachments,
      second: o.second ? { dir: o.second, at: second?.at ?? null, reason: second?.reason ?? null } : null
    }
  }
}
