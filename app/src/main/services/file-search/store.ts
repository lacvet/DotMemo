/**
 * 첨부에서 뽑은 글의 색인(SearchText/files.db). 쓰는 것은 작업자 하나뿐이다.
 * 첨부와 snotion.db에서 다시 만들 수 있는 것만 들어 있어, 깨졌거나 판이 다르면 지우고 새로 만든다.
 */
import { lstatSync, mkdirSync, rmdirSync, rmSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'
import { zstdCompressSync } from 'node:zlib'
import type { FileKind, FileWhy } from '../../../shared/file-search'
import { grams } from '../../../shared/grams'
import { Sqlite } from '../../db/sqlite'
import type { Part } from './read/part'

export const INDEX_NAME = 'files.db'
const FOLDER = 'SearchText'
const OURS = [INDEX_NAME, `${INDEX_NAME}-wal`, `${INDEX_NAME}-shm`, `${INDEX_NAME}-journal`]
const SCHEMA = 1
/** 마지막으로 지운 뒤 이만큼 지나면 두 글자 조각을 정리한다. 지울 때마다 하면 색인 전체를 다시 쓰게 된다 */
const TIDY_AFTER = 10 * 60_000

export type FileState = 'wait' | 'work' | 'ok' | Exclude<FileWhy, 'cut'>

export interface FileRow {
  id: number
  /** 첨부 폴더 기준 자리 '<기록 ID>/<파일>', NFC */
  ref: string
  size: number
  mtime: number
  kind: FileKind
  state: FileState
  cut: number
  chars: number
  tries: number
  ver: number
  born: string
}

/**
 * 색인을 지운다. 색인 폴더에서 우리가 만든 파일만 지우고, 비었을 때만 폴더를 없앤다.
 * 폴더째 지우지 않으므로 누가 같은 이름의 폴더에 둔 것은 남는다
 */
export function eraseIndex(dir: string): void {
  if (basename(dir) !== FOLDER) throw new Error(`Not the search index folder: ${dir}`)
  for (const name of OURS) rmSync(join(dir, name), { force: true })
  try {
    rmdirSync(dir)
  } catch (e) {
    if (!['ENOENT', 'ENOTEMPTY', 'EEXIST', 'ENOTDIR'].includes((e as NodeJS.ErrnoException).code ?? '')) throw e
  }
}
/** 예전 버전이 데이터 폴더를 옮기며 복사해 둔 색인. 링크로 둔 자리는 누가 일부러 만든 것이라 건드리지 않는다 */
export function eraseStray(dir: string, index: string): void {
  if (!lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()) return
  // 같은 폴더를 대소문자만 다르게 고른 컴퓨터에서 지금 색인을 지우지 않는다
  const [a, b] = [dir, index].map((p) => statSync(p, { bigint: true, throwIfNoEntry: false }))
  if (!a || !b || a.dev !== b.dev || a.ino !== b.ino) eraseIndex(dir)
}

/** 우리가 작업자를 멈췄다. 읽던 것은 파일 탓이 아니므로 다시 wait로 두고 센 횟수를 뺀다. 색인이 없으면 만들지 않는다 */
export function release(dir: string): void {
  const path = join(dir, INDEX_NAME)
  if (!statSync(path, { throwIfNoEntry: false })) return
  const db = new Sqlite(path)
  try {
    db.exec('PRAGMA busy_timeout = 1000; PRAGMA secure_delete = ON')
    db.run("UPDATE files SET state = 'wait', tries = MAX(tries - 1, 0) WHERE state = 'work'")
  } finally {
    db.close()
  }
}

/** 지우지 못한 색인 파일이 남아 있는지 */
export const hasIndex = (dir: string): boolean => OURS.some((name) => statSync(join(dir, name), { throwIfNoEntry: false }))

/** SQLite가 파일이 깨졌다고 한 오류 (SQLITE_CORRUPT, SQLITE_NOTADB) */
export const isCorrupt = (e: unknown): boolean => [11, 26].includes(((e as { errcode?: number }).errcode ?? 0) & 0xff)

const TABLES = `
CREATE TABLE files (
  id INTEGER PRIMARY KEY, ref TEXT NOT NULL UNIQUE, size INTEGER NOT NULL, mtime INTEGER NOT NULL, kind TEXT NOT NULL, state TEXT NOT NULL,
  cut INTEGER NOT NULL DEFAULT 0, chars INTEGER NOT NULL DEFAULT 0, tries INTEGER NOT NULL DEFAULT 0, ver INTEGER NOT NULL, born TEXT NOT NULL
);
CREATE TABLE links (attachment_id TEXT PRIMARY KEY, file_id INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX links_file ON links(file_id);
CREATE TABLE parts (
  id INTEGER PRIMARY KEY, file_id INTEGER NOT NULL, place TEXT NOT NULL, no INTEGER, name TEXT, hidden INTEGER NOT NULL DEFAULT 0, body BLOB NOT NULL
);
CREATE INDEX parts_file ON parts(file_id);
CREATE VIRTUAL TABLE fts USING fts5(g, content='', contentless_delete=1, tokenize='unicode61');
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
PRAGMA user_version = ${SCHEMA};
`

export class Store {
  private constructor(readonly db: Sqlite) {}

  static open(dir: string): Store {
    mkdirSync(dir, { recursive: true })
    const path = join(dir, INDEX_NAME)
    try {
      return Store.prepare(path)
    } catch (e) {
      // 열 수 없는 까닭이 파일이 깨진 것일 때만 지운다. 디스크가 찼거나 잠긴 것은 그대로 알린다
      if (!isCorrupt(e) && !(e instanceof OtherVersion)) throw e
      eraseIndex(dir)
      mkdirSync(dir, { recursive: true })
      return Store.prepare(path)
    }
  }

  private static prepare(path: string): Store {
    const db = new Sqlite(path)
    try {
      db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA secure_delete = ON')
      const version = db.get<{ user_version: number }>('PRAGMA user_version')!.user_version
      const empty = !db.get('SELECT 1 FROM sqlite_master LIMIT 1')
      if (version === 0 && empty) db.tx(() => db.exec(TABLES))
      else if (version !== SCHEMA) throw new OtherVersion()
      return new Store(db)
    } catch (e) {
      db.close()
      throw e
    }
  }

  files(): FileRow[] {
    return this.db.all<FileRow>('SELECT * FROM files')
  }
  links(): { attachment_id: string; file_id: number }[] {
    return this.db.all('SELECT attachment_id, file_id FROM links')
  }

  add(file: { ref: string; size: number; mtime: number; kind: FileKind; born: string }, ver: number): number {
    this.db.run("INSERT INTO files (ref, size, mtime, kind, state, ver, born) VALUES (?, ?, ?, ?, 'wait', ?, ?)", [file.ref, file.size, file.mtime, file.kind, ver, file.born])
    return this.db.get<{ id: number }>('SELECT last_insert_rowid() AS id')!.id
  }
  link(attachment: string, file: number): void {
    this.db.run('INSERT OR REPLACE INTO links (attachment_id, file_id) VALUES (?, ?)', [attachment, file])
  }
  unlink(attachment: string): void {
    this.db.run('DELETE FROM links WHERE attachment_id = ?', [attachment])
  }

  /** 파일의 글을 지운다. 두 글자 조각은 나중에 정리한다 */
  private clear(file: number, now: number): void {
    if (!this.db.get('SELECT 1 FROM parts WHERE file_id = ? LIMIT 1', [file])) return
    this.db.run('DELETE FROM fts WHERE rowid IN (SELECT id FROM parts WHERE file_id = ?)', [file])
    this.db.run('DELETE FROM parts WHERE file_id = ?', [file])
    this.db.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('dirty', ?)", [String(now)])
  }
  remove(file: number, now: number): void {
    this.clear(file, now)
    this.db.run('DELETE FROM links WHERE file_id = ?', [file])
    this.db.run('DELETE FROM files WHERE id = ?', [file])
  }
  /** 디스크의 파일이 바뀌었다. 옛 글을 지우고 다시 읽는다 */
  changed(file: number, stamp: { size: number; mtime: number }, now: number): void {
    this.clear(file, now)
    this.db.run("UPDATE files SET size = ?, mtime = ?, state = 'wait', tries = 0, cut = 0, chars = 0 WHERE id = ?", [stamp.size, stamp.mtime, file])
  }
  /** 읽은 결과를 한 번에 적는다. 글은 parts로 바뀐다 */
  write(file: number, result: { state: FileState; parts: readonly Part[]; cut: boolean; chars: number; tries: number; ver: number }, now: number): void {
    this.db.tx(() => {
      this.clear(file, now)
      for (const part of result.parts) {
        const body = zstdCompressSync(JSON.stringify({ t: part.text, ...(part.rows && { r: part.rows }), ...(part.boxes && { b: part.boxes }) }))
        this.db.run('INSERT INTO parts (file_id, place, no, name, hidden, body) VALUES (?, ?, ?, ?, ?, ?)', [file, part.place, part.no ?? null, part.name ?? null, part.hidden ? 1 : 0, body])
        this.db.run('INSERT INTO fts (rowid, g) VALUES (last_insert_rowid(), ?)', [grams(part.text)])
      }
      this.db.run('UPDATE files SET state = ?, cut = ?, chars = ?, tries = ?, ver = ? WHERE id = ?', [result.state, result.cut ? 1 : 0, result.chars, result.tries, result.ver, file])
    })
  }
  mark(file: number, state: FileState, tries: number): void {
    this.db.run('UPDATE files SET state = ?, tries = ? WHERE id = ?', [state, tries, file])
  }
  /** 읽지 않기로 한 파일. 글이 있었으면 지운다 */
  drop(file: number, state: FileState, now: number): void {
    this.db.tx(() => {
      this.clear(file, now)
      this.db.run('UPDATE files SET state = ?, cut = 0, chars = 0 WHERE id = ?', [state, file])
    })
  }

  get dirty(): boolean {
    return !!this.db.get("SELECT 1 FROM meta WHERE key = 'dirty'")
  }
  /** 지운 글의 두 글자 조각을 파일에서 없앤다. force: 앱을 새로 켰다 */
  tidy(now: number, force: boolean): void {
    const since = this.db.get<{ value: string }>("SELECT value FROM meta WHERE key = 'dirty'")?.value
    if (since === undefined || (!force && now - Number(since) < TIDY_AFTER)) return
    this.db.tx(() => {
      this.db.exec("INSERT INTO fts(fts) VALUES('optimize')")
      this.db.run("DELETE FROM meta WHERE key = 'dirty'")
    })
  }
  /** WAL에 남은 것을 본 파일에 옮기고 비운다 */
  checkpoint(): void {
    this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
  }
  bytes(): number {
    return ['', '-wal'].reduce((n, tail) => n + (statSync(this.db.path + tail, { throwIfNoEntry: false })?.size ?? 0), 0)
  }
  close(): void {
    this.db.close()
  }
}

class OtherVersion extends Error {}
