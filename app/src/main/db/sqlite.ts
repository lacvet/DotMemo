import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite'
import { DiskWait, flushFile } from './disk-wait'

export type Row = Record<string, any>
export type Params = SQLInputValue[] | Record<string, SQLInputValue>

/** node:sqlite 위의 얇은 래퍼. 문장 캐시와 중첩 가능한 트랜잭션을 제공한다. */
export class Sqlite {
  readonly raw: DatabaseSync
  private cache = new Map<string, StatementSync>()
  private depth = 0
  private readonly disk = new DiskWait(
    // 닫을 때 본 파일로 모두 옮겨 썼다
    async () => { if (this.raw.isOpen) await flushFile(`${this.path}-wal`) },
    () => { if (this.raw.isOpen) this.touch() }
  )

  constructor(
    readonly path: string,
    opts: { readOnly?: boolean } = {}
  ) {
    this.raw = new DatabaseSync(path, { readOnly: opts.readOnly ?? false })
  }

  /**
   * 아무것도 바꾸지 않는 저장을 디스크까지 쓴다. SQLite는 그때 WAL의 앞부분도 함께 디스크에 쓴다.
   * checkpoint(PASSIVE)는 다른 곳이 옮기는 중이면 아무것도 쓰지 않고 끝나므로 쓰지 않는다
   */
  private touch(): void {
    this.raw.exec('PRAGMA synchronous = FULL')
    this.raw.exec(`PRAGMA user_version = ${Number(this.raw.prepare('PRAGMA user_version').get()!['user_version'])}`)
  }

  private stmt(sql: string): StatementSync {
    let s = this.cache.get(sql)
    if (!s) {
      s = this.raw.prepare(sql)
      if (this.cache.size > 300) this.cache.clear()
      this.cache.set(sql, s)
    }
    return s
  }

  all<R = Row>(sql: string, params: Params = []): R[] {
    const s = this.stmt(sql)
    return (Array.isArray(params) ? s.all(...params) : s.all(params)) as R[]
  }
  /** 맞는 줄만 모은다. 한 줄씩 읽어, 본문을 살펴 고를 때 모든 본문을 함께 메모리에 올리지 않는다 */
  pick(sql: string, params: SQLInputValue[], keep: (r: Row) => boolean): Row[] {
    const out: Row[] = []
    for (const r of this.stmt(sql).iterate(...params)) if (keep(r as Row)) out.push(r as Row)
    return out
  }
  /** `all`과 같지만 줄을 배열로 받아 정한 이름으로 담는다. 칸이 많은 줄을 많이 읽을 때 `all`의 3분의 2만 걸린다. 이름은 고른 칸의 차례와 같아야 한다 */
  many(sql: string, names: readonly string[], params: SQLInputValue[] = []): Row[] {
    const s = this.raw.prepare(sql)
    s.setReturnArrays(true)
    return (s.all(...params) as unknown as SQLInputValue[][]).map((r) => {
      const row: Row = {}
      for (let i = 0; i < names.length; i++) row[names[i]!] = r[i]
      return row
    })
  }
  get<R = Row>(sql: string, params: Params = []): R | undefined {
    const s = this.stmt(sql)
    return (Array.isArray(params) ? s.get(...params) : s.get(params)) as R | undefined
  }
  run(sql: string, params: Params = []): number {
    const s = this.stmt(sql)
    const r = Array.isArray(params) ? s.run(...params) : s.run(params)
    return Number(r.changes)
  }
  exec(sql: string): void {
    this.raw.exec(sql)
  }

  tx<R>(fn: () => R): R {
    const name = `sp${this.depth}`
    this.raw.exec(this.depth === 0 ? 'BEGIN IMMEDIATE' : `SAVEPOINT ${name}`)
    this.depth++
    try {
      const r = fn()
      this.depth--
      this.raw.exec(this.depth === 0 ? 'COMMIT' : `RELEASE ${name}`)
      return r
    } catch (e) {
      this.depth--
      this.raw.exec(this.depth === 0 ? 'ROLLBACK' : `ROLLBACK TO ${name}; RELEASE ${name}`)
      throw e
    }
  }

  /**
   * fn이 저장하는 동안 디스크를 기다리지 않는다. 저장했다고 알리기 전에 settle()을 기다려야 한다.
   * 저장한 뒤에 파일을 지우는 일처럼 차례가 중요한 일에는 쓰지 않는다. 뒤에 하는 보통 저장은 앞의 것까지 함께 디스크에 쓴다
   */
  soft<R>(fn: () => R): R {
    // 트랜잭션 안에서는 바꿀 수 없다. 바깥의 것을 따른다
    if (this.raw.isTransaction) return fn()
    const count = (): number => this.get<{ n: number }>('SELECT total_changes() AS n')!.n
    const before = count()
    this.raw.exec('PRAGMA synchronous = NORMAL')
    try {
      return fn()
    } finally {
      if (this.raw.isOpen) {
        this.raw.exec('PRAGMA synchronous = FULL')
        if (count() !== before) this.disk.note()
      }
    }
  }
  /** soft로 저장한 것이 디스크에 다 쓰이면 끝난다. 쓰지 못하면 던진다 */
  settle(): Promise<void> {
    return this.disk.settle()
  }

  /** 디스크가 차는 것 같은 오류는 SQLite가 바깥 트랜잭션까지 되돌린다. 그때는 오류를 삼키고 이어 쓰면 안 된다 */
  get inTx(): boolean {
    return this.raw.isTransaction
  }

  hasTable(name: string): boolean {
    return !!this.get("SELECT 1 AS x FROM sqlite_master WHERE type='table' AND name=?", [name])
  }
  columns(table: string): Set<string> {
    return new Set(this.raw.prepare(`PRAGMA table_info("${table}")`).all().map((r) => String(r['name']).toLowerCase()))
  }

  close(): void {
    this.cache.clear()
    if (this.raw.isOpen) this.raw.close()
  }
}

/** 지웠던 줄을 다시 넣는다. 표에 있는 칸만 쓰고, 같은 줄이 이미 있으면 그대로 둔다 */
export function insertRow(db: Sqlite, table: string, row: Record<string, unknown>): void {
  const cols = [...db.columns(table)].filter((c) => c in row)
  db.run(`INSERT OR IGNORE INTO "${table}" (${cols.map((c) => `"${c}"`).join(',')}) VALUES (${qs(cols.length)})`, cols.map((c) => row[c] as SQLInputValue))
}

/** IN (...) 자리표시자. SQLite 변수 한도를 넘지 않도록 호출자가 chunk를 사용한다. */
export const qs = (n: number): string => Array.from({ length: n }, () => '?').join(',')
export function chunk<X>(arr: readonly X[], size = 500): X[][] {
  const out: X[][] = []
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size))
  return out
}
export const likeEscape = (s: string): string => s.replace(/[\\%_]/g, (c) => '\\' + c)
export const nowIso = (): string => new Date().toISOString()
