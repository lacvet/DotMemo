/** 첨부에서 뽑은 글의 색인: 읽기, 맞추기, 지우기 */
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { zstdDecompressSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { changeDataDir } from '../../../src/main/platform/data-dir'
import { ZipReader } from '../../../src/main/services/data/zip'
import { fileText, type FileTextArgs } from '../../../src/main/services/file-search/batch'
import { findApi } from '../../../src/main/services/file-search/find'
import { readDocument } from '../../../src/main/services/file-search/read'
import { eraseIndex } from '../../../src/main/services/file-search/store'
import { grams, phrase } from '../../../src/shared/grams'
import { dump, openCore, PNG, service, tempDir, tree } from './helpers'
import { docx, para, run } from './office-docs'
import { checkout, has } from './old'

/** 다른 곳에 없는 글. 색인 파일의 바이트에서 찾는다 */
const SECRET = '큄똠 뷁쫗 zqxjvk'
const TOKENS = ['큄똠', '뷁쫗', 'zq', 'xj', 'vk']

const argsOf = (c: Core, more: Partial<FileTextArgs> = {}): FileTextArgs =>
  ({ dataDir: c.paths.dataDir, indexDir: c.paths.searchText, stray: c.paths.strayText, mode: 'docs', limitMs: 60_000, rest: 0, ...more })
const batch = (c: Core, more?: Partial<FileTextArgs>): ReturnType<typeof fileText> => fileText(argsOf(c, more), () => {})

interface Indexed { ref: string; state: string; tries: number; cut: number; text: string; links: number }
function index(c: Core): Indexed[] {
  const db = new DatabaseSync(join(c.paths.searchText, 'files.db'), { readOnly: true })
  try {
    return db.prepare('SELECT * FROM files ORDER BY ref').all().map((f) => ({
      ref: String(f['ref']).split('/')[1]!, state: String(f['state']), tries: Number(f['tries']), cut: Number(f['cut']),
      text: db.prepare('SELECT body FROM parts WHERE file_id = ? ORDER BY id').all(f['id']!).map((p) => (JSON.parse(zstdDecompressSync(p['body'] as Uint8Array).toString()) as { t: string }).t).join(' | '),
      links: db.prepare('SELECT COUNT(*) AS n FROM links WHERE file_id = ?').get(f['id']!)!['n'] as number
    })).sort((a, b) => (a.ref < b.ref ? -1 : 1))
  } finally {
    db.close()
  }
}
function found(c: Core, term: string): number {
  const db = new DatabaseSync(join(c.paths.searchText, 'files.db'), { readOnly: true })
  try {
    return db.prepare('SELECT COUNT(*) AS n FROM fts WHERE fts MATCH ?').get(phrase(term)!)!['n'] as number
  } finally {
    db.close()
  }
}
const rowsOf = (c: Core, sql: string): number => {
  const db = new DatabaseSync(join(c.paths.searchText, 'files.db'), { readOnly: true })
  try { return db.prepare(sql).get()!['n'] as number } finally { db.close() }
}
const indexBytes = (c: Core): Buffer => Buffer.concat(readdirSync(c.paths.searchText).map((n) => readFileSync(join(c.paths.searchText, n))))
const sha = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex')

/** 기록 하나에 글 파일 */
function attach(c: Core, name: string, text: string, title = '기록'): { entry: string; id: string; file: string } {
  const entry = c.entries.create({ title, content: '', entryDate: '2026-12-26' }).id
  const a = c.attachments.addBytes(entry, Buffer.from(text), name, 'text/plain')
  return { entry, id: a.id, file: c.attachments.resolvePath(a.filePath, entry)! }
}
/** 첨부 둘: secret.txt와 other.txt */
async function two(): Promise<{ c: Core; secret: ReturnType<typeof attach>; other: ReturnType<typeof attach> }> {
  const c = await openCore()
  const secret = attach(c, 'secret.txt', SECRET, '비밀')
  const other = attach(c, 'other.txt', '남는 글', '남는 기록')
  await batch(c)
  return { c, secret, other }
}

describe('읽어 적기', () => {
  it('문서를 새것부터 읽고 이름 조각을 함께 둔다. 그림과 모르는 형식은 읽지 않는다', async () => {
    const c = await openCore()
    const a = attach(c, '견적.txt', '볼트 단가')
    const word = await docx(tempDir(), para(run('회의 안건')), {}, '안건.docx')
    await c.attachments.addFiles(a.entry, [word])
    c.attachments.addBytes(a.entry, PNG, '그림.png', 'image/png')
    c.attachments.addBytes(a.entry, Buffer.from('PK'), '묶음.zip', 'application/zip')
    const result = await batch(c)
    expect(result).toMatchObject({ docsLeft: 0, imagesLeft: 1, removed: 0 })
    expect(result.bytes).toBeGreaterThan(0)
    expect(index(c)).toEqual([
      { ref: '견적.txt', state: 'ok', tries: 0, cut: 0, text: '견적.txt | 볼트 단가', links: 1 },
      { ref: '그림.png', state: 'wait', tries: 0, cut: 0, text: '', links: 1 },
      { ref: '안건.docx', state: 'ok', tries: 0, cut: 0, text: '안건.docx | 회의 안건', links: 1 }
    ])
    expect([found(c, '단가'), found(c, '안건'), found(c, '없는말')]).toEqual([1, 2, 0])
  })
  it('읽지 못한 파일은 까닭을 적고 글을 두지 않는다', async () => {
    const c = await openCore()
    attach(c, 'fake.docx', '그냥 글')
    attach(c, 'empty.txt', '')
    await batch(c)
    expect(index(c).map((f) => [f.ref, f.state, f.text])).toEqual([['empty.txt', 'empty', 'empty.txt'], ['fake.docx', 'broken', '']])
  })
  it('시간이 다 되면 남기고 다음 묶음에 이어 읽는다', async () => {
    const c = await openCore()
    attach(c, 'a.txt', 'aaa')
    attach(c, 'b.txt', 'bbb')
    expect((await batch(c, { limitMs: 0 })).docsLeft).toBe(2)
    expect((await batch(c)).docsLeft).toBe(0)
  })
  it('읽다가 죽은 파일은 다시 읽고, 세 번이면 그만둔다. 오래 걸린 파일은 slow', async () => {
    const c = await openCore()
    for (const n of ['once', 'thrice', 'long']) attach(c, `${n}.txt`, 'text')
    await batch(c, { limitMs: 0 })
    const db = new DatabaseSync(join(c.paths.searchText, 'files.db'))
    db.exec("UPDATE files SET state = 'work', tries = 1 WHERE ref LIKE '%once.txt'")
    db.exec("UPDATE files SET state = 'work', tries = 3 WHERE ref LIKE '%thrice.txt'")
    db.exec("UPDATE files SET state = 'work', tries = 1 WHERE ref LIKE '%long.txt'")
    const slow = db.prepare("SELECT ref FROM files WHERE ref LIKE '%long.txt'").get()!['ref'] as string
    db.close()
    await batch(c, { slow })
    expect(index(c).map((f) => [f.ref, f.state])).toEqual([['long.txt', 'slow'], ['once.txt', 'ok'], ['thrice.txt', 'broken']])
  })
  it('디스크 오류는 세 번까지 다시 해 본다', async () => {
    const c = await openCore()
    attach(c, 'a.txt', 'text')
    let calls = 0
    const read: typeof readDocument = () => { calls++; return Promise.reject(Object.assign(new Error('EIO'), { code: 'EIO', syscall: 'read' })) }
    for (let i = 0; i < 5; i++) await fileText(argsOf(c), () => {}, { read })
    expect(calls).toBe(3)
    expect(index(c)[0]).toMatchObject({ state: 'broken', text: '' })
  })
  it('읽는 코드의 판이 오르면 옛 글을 둔 채 다시 읽는다', async () => {
    const { c } = await two()
    const db = new DatabaseSync(join(c.paths.searchText, 'files.db'))
    db.exec('UPDATE files SET ver = 0')
    db.close()
    await batch(c, { limitMs: 0 })
    expect(index(c).map((f) => [f.state, f.text !== ''])).toEqual([['wait', true], ['wait', true]])
    await batch(c)
    expect(index(c).map((f) => f.state)).toEqual(['ok', 'ok'])
  })
})

describe('지워야 할 글이 남지 않게', () => {
  const gone = async (c: Core): Promise<void> => {
    const result = await batch(c)
    expect(result.removed).toBe(1)
    expect(result.dirty).toBe(true)
    expect(index(c).map((f) => f.ref)).toEqual(['other.txt'])
    expect(found(c, '큄똠')).toBe(0)
    expect(rowsOf(c, 'SELECT COUNT(*) AS n FROM parts')).toBe(2)
    expect(rowsOf(c, 'SELECT COUNT(*) AS n FROM links')).toBe(1)
    // 원문은 바로, 두 글자 조각은 정리한 뒤에 파일에서 없어진다
    expect(indexBytes(c).includes(SECRET)).toBe(false)
    expect((await batch(c, { tidy: true })).dirty).toBe(false)
    const bytes = indexBytes(c)
    for (const token of TOKENS) expect(bytes.includes(token), token).toBe(false)
  }
  it('정리 전의 파일에는 조각이 있다(아래 시험들의 확인)', async () => {
    const { c } = await two()
    expect(TOKENS.some((t) => indexBytes(c).includes(t))).toBe(true)
    expect(grams(SECRET)).toContain('큄똠')
  })
  it('첨부를 지우면', async () => {
    const { c, secret } = await two()
    c.attachments.remove(secret.id)
    await gone(c)
  })
  it('기록을 휴지통에 넣으면. 되살리면 다시 읽는다', async () => {
    const { c, secret } = await two()
    c.entries.remove([secret.entry])
    await gone(c)
    c.entries.restore([secret.entry])
    await batch(c)
    expect(found(c, '큄똠')).toBe(1)
  })
  it('휴지통을 비우면', async () => {
    const { c, secret } = await two()
    c.entries.remove([secret.entry])
    c.entries.purge([secret.entry])
    await gone(c)
  })
  it('파일만 디스크에서 없어지면', async () => {
    const { c, secret } = await two()
    rmSync(secret.file)
    await gone(c)
  })
  it('파일을 고치면 옛 글을 지우고 다시 읽는다', async () => {
    const { c, secret } = await two()
    writeFileSync(secret.file, '새로 쓴 글입니다')
    await batch(c, { tidy: true })
    expect(found(c, '큄똠')).toBe(0)
    expect(found(c, '새로')).toBe(1)
    expect(indexBytes(c).includes('뷁쫗')).toBe(false)
  })
  it('크기가 같아도 수정 시각이 다르면 다시 읽는다', async () => {
    const { c, secret } = await two()
    writeFileSync(secret.file, 'x'.repeat(Buffer.byteLength(SECRET)))
    utimesSync(secret.file, new Date(), new Date(Date.now() + 10_000))
    await batch(c)
    expect(found(c, '큄똠')).toBe(0)
  })
  it('암호를 건 파일로 바꾸면 옛 글을 지우고 locked', async () => {
    const c = await openCore()
    const a = attach(c, 'other.txt', '남는 글')
    const word = await docx(tempDir(), para(run(SECRET)), {}, 'secret.docx')
    const [added] = await c.attachments.addFiles(a.entry, [word])
    await batch(c)
    expect(found(c, '큄똠')).toBe(1)
    writeFileSync(c.attachments.resolvePath(added!.filePath, a.entry)!, Buffer.concat([Buffer.from('d0cf11e0a1b11ae1', 'hex'), Buffer.alloc(600)]))
    await batch(c, { tidy: true })
    expect(index(c).find((f) => f.ref === 'secret.docx')).toMatchObject({ state: 'locked', text: '' })
    expect(found(c, '큄똠')).toBe(0)
  })
  it('같은 파일을 쓰는 첨부가 남아 있으면 남긴다', async () => {
    const { c, secret } = await two()
    const second = c.entries.create({ title: '둘째', content: '' }).id
    c.db.run("INSERT INTO attachments (id,entry_id,file_name,file_path,mime_type,file_size) SELECT 'copy', ?, file_name, file_path, mime_type, file_size FROM attachments WHERE id = ?", [second, secret.id])
    await batch(c)
    expect(index(c).find((f) => f.ref === 'secret.txt')).toMatchObject({ links: 2, state: 'ok' })
    c.db.run('DELETE FROM attachments WHERE id = ?', [secret.id])
    await batch(c)
    expect(index(c).find((f) => f.ref === 'secret.txt')).toMatchObject({ links: 1 })
    expect(found(c, '큄똠')).toBe(1)
  })
  it('심볼릭 링크로 첨부 폴더 밖을 가리키는 것은 읽지 않는다', async () => {
    const c = await openCore()
    const a = attach(c, 'in.txt', 'inside')
    const outside = join(tempDir(), 'out.txt')
    writeFileSync(outside, SECRET)
    rmSync(a.file)
    symlinkSync(outside, a.file)
    await batch(c)
    expect(index(c)).toEqual([])
  })
})

describe('보이지 않을 때는 지우지 않는다', () => {
  const unchanged = async (c: Core): Promise<void> => {
    expect(index(c).map((f) => [f.ref, f.state, f.links])).toEqual([['other.txt', 'ok', 1], ['secret.txt', 'ok', 1]])
    expect(found(c, '큄똠')).toBe(1)
  }
  it('snotion.db가 깨졌으면', async () => {
    const { c } = await two()
    c.close()
    writeFileSync(c.paths.db, 'not a database'.repeat(100))
    for (const n of ['-wal', '-shm']) rmSync(c.paths.db + n, { force: true })
    expect((await batch(c)).removed).toBe(0)
    await unchanged(c)
  })
  it('snotion.db가 없으면. 새로 만들지도 않는다', async () => {
    const { c } = await two()
    c.close()
    renameSync(c.paths.db, `${c.paths.db}.away`)
    for (const n of ['-wal', '-shm']) rmSync(c.paths.db + n, { force: true })
    await batch(c)
    expect(existsSync(c.paths.db)).toBe(false)
    await unchanged(c)
  })
  it('첨부 폴더가 없어졌으면(뽑은 USB, 끊긴 네트워크 폴더). 돌아오면 다시 읽지 않고 쓴다', async () => {
    const { c } = await two()
    const away = `${c.paths.attachments}.away`
    renameSync(c.paths.attachments, away)
    expect((await batch(c)).removed).toBe(0)
    await unchanged(c)
    renameSync(away, c.paths.attachments)
    const read: typeof readDocument = () => Promise.reject(new Error('다시 읽으면 안 된다'))
    await fileText(argsOf(c), () => {}, { read })
    await unchanged(c)
  })
  it('첨부 폴더가 비어 보이면(빈 연결 자리)', async () => {
    const { c } = await two()
    const away = `${c.paths.attachments}.away`
    renameSync(c.paths.attachments, away)
    mkdirSync(c.paths.attachments)
    expect((await batch(c)).removed).toBe(0)
    await unchanged(c)
  })
  it.skipIf(process.platform === 'win32')('파일을 읽을 권한이 잠시 없으면', async () => {
    const { c, secret } = await two()
    const folder = join(secret.file, '..')
    chmodSync(folder, 0o000)
    try {
      expect((await batch(c)).removed).toBe(0)
      await unchanged(c)
    } finally {
      chmodSync(folder, 0o755)
    }
  })
})

describe('snotion.db와 첨부에는 쓰지 않는다', () => {
  it('한 바이트도 바뀌지 않는다', async () => {
    const c = await openCore()
    const a = attach(c, 'a.txt', SECRET)
    c.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    c.close()
    const before = [sha(c.paths.db), sha(a.file)]
    await batch(c, { tidy: true })
    expect([sha(c.paths.db), sha(a.file)]).toEqual(before)
  })
})

describe('색인 파일', () => {
  it('깨졌거나 판이 다르면 지우고 다시 만든다', async () => {
    const { c } = await two()
    const file = join(c.paths.searchText, 'files.db')
    writeFileSync(file, 'garbage'.repeat(1000))
    for (const n of ['-wal', '-shm']) rmSync(file + n, { force: true })
    await batch(c)
    expect(found(c, '큄똠')).toBe(1)
    const db = new DatabaseSync(file)
    db.exec('PRAGMA user_version = 99; DELETE FROM meta')
    db.close()
    await batch(c)
    expect(rowsOf(c, 'SELECT user_version AS n FROM pragma_user_version')).toBe(1)
    expect(found(c, '큄똠')).toBe(1)
  })
  it('늘 기본 폴더에 둔다. 옮긴 데이터 폴더에 예전 버전이 복사한 것은 따로 본다', () => {
    const base = tempDir()
    const custom = tempDir()
    const paths = new DataPaths('', base)
    expect([paths.searchText, paths.strayText]).toEqual([join(base, 'SearchText'), null])
    paths.writeCustom(custom)
    paths.refresh()
    expect([paths.searchText, paths.strayText]).toEqual([join(base, 'SearchText'), join(custom, 'SearchText')])
  })
})

describe('색인 폴더 지우기', () => {
  const fill = (dir: string): void => {
    mkdirSync(dir, { recursive: true })
    for (const n of ['files.db', 'files.db-wal', 'files.db-shm']) writeFileSync(join(dir, n), 'x')
  }
  it('우리 파일만 지우고, 남이 둔 것이 있으면 폴더를 남긴다', () => {
    const root = tempDir()
    const dir = join(root, 'SearchText')
    fill(dir)
    writeFileSync(join(root, 'files.db'), '바깥')
    writeFileSync(join(dir, '내 메모.txt'), '남긴다')
    mkdirSync(join(dir, '내 폴더'))
    eraseIndex(dir)
    expect(readdirSync(dir).sort()).toEqual(['내 메모.txt', '내 폴더'])
    expect(readFileSync(join(root, 'files.db'), 'utf8')).toBe('바깥')
    rmSync(join(dir, '내 메모.txt'))
    rmSync(join(dir, '내 폴더'), { recursive: true })
    fill(dir)
    eraseIndex(dir)
    expect(existsSync(dir)).toBe(false)
    expect(existsSync(join(root, 'files.db'))).toBe(true)
    eraseIndex(dir)
  })
  it('SearchText가 아닌 폴더는 지우지 않는다', () => {
    const dir = tempDir()
    fill(dir)
    expect(() => eraseIndex(dir)).toThrow()
    expect(readdirSync(dir)).toHaveLength(3)
  })
  it('링크로 둔 복사본 자리는 건드리지 않는다', async () => {
    const c = await openCore()
    const elsewhere = join(tempDir(), 'SearchText')
    fill(elsewhere)
    const stray = join(tempDir(), 'SearchText')
    symlinkSync(elsewhere, stray)
    await batch(c, { stray })
    expect(readdirSync(elsewhere)).toHaveLength(3)
  })
  it('지금 색인과 같은 폴더면 복사본 자리로 알고 지우지 않는다', async () => {
    const { c } = await two()
    const alias = join(tempDir(), 'link')
    symlinkSync(c.paths.defaultDir, alias)
    await batch(c, { stray: join(alias, 'SearchText') })
    expect(found(c, '큄똠')).toBe(1)
    const read: typeof readDocument = () => Promise.reject(new Error('지우고 다시 읽으면 안 된다'))
    await fileText(argsOf(c, { stray: join(alias, 'SearchText') }), () => {}, { read })
    expect(index(c).map((f) => f.state)).toEqual(['ok', 'ok'])
  })
  it('읽는 사이에 바뀐 파일은 읽은 것을 버리고 다음에 다시 읽는다', async () => {
    const c = await openCore()
    const a = attach(c, 'a.txt', '처음 글')
    const read: typeof readDocument = async (kind, file, out) => {
      const result = await readDocument(kind, file, out)
      writeFileSync(a.file, '바뀐 글입니다')
      return result
    }
    await fileText(argsOf(c), () => {}, { read })
    expect(index(c)[0]).toMatchObject({ state: 'wait', text: '', tries: 1 })
    await batch(c)
    expect(found(c, '바뀐')).toBe(1)
  })
  it('예전 버전이 복사해 둔 색인은 맞출 때 지운다', async () => {
    const c = await openCore()
    const stray = join(tempDir(), 'SearchText')
    fill(stray)
    writeFileSync(join(stray, '남의 것'), 'y')
    await batch(c, { stray })
    expect(readdirSync(stray)).toEqual(['남의 것'])
  })
})

describe('백업, 데이터 폴더, 예전 버전', () => {
  it('백업에 색인이 들어가지 않는다', async () => {
    const { c } = await two()
    const out = join(tempDir(), 'backup.zip')
    await service(c).create(out)
    const zip = await ZipReader.open(out)
    try {
      expect(zip.entries.filter((e) => /SearchText|files\.db/.test(e.name))).toEqual([])
      expect(zip.entries.length).toBeGreaterThan(2)
    } finally {
      zip.close()
    }
  })
  it('데이터 폴더를 옮겨도 색인은 따라가지 않는다', async () => {
    const { c } = await two()
    const target = join(tempDir(), '새 폴더')
    await changeDataDir({ paths: c.paths, picked: target, withClosedDb: (f) => c.withClosedDb(f), flush: async () => {} })
    expect(existsSync(join(target, 'snotion.db'))).toBe(true)
    expect(existsSync(join(target, 'SearchText'))).toBe(false)
    expect(existsSync(join(c.paths.searchText, 'files.db'))).toBe(true)
  })
  // 5.23.0: 색인을 모르는 마지막 버전
  it.skipIf(!has('5dfa463'))('예전 버전이 연 뒤에도 자료와 색인이 같다', async () => {
    const { c } = await two()
    const dir = c.paths.dataDir
    const want = dump(c, ['app_settings'])
    const files = tree(c.paths.searchText)
    c.close()
    const old = checkout('5dfa463')
    const at = <T>(path: string): Promise<T> => import(/* @vite-ignore */ join(old, 'src/main', path)) as Promise<T>
    const { Core: OldCore } = await at<typeof import('../../../src/main/core')>('core.ts')
    const { DataPaths: OldPaths } = await at<typeof import('../../../src/main/db/paths')>('db/paths.ts')
    const core = await OldCore.open(new OldPaths('', dir), { userName: '시험' })
    expect(dump(core as never, ['app_settings'])).toEqual(want)
    core.close()
    expect(tree(join(dir, 'SearchText'))).toEqual(files)
    const again = await openCore(dir)
    expect(dump(again, ['app_settings'])).toEqual(want)
  }, 60_000)
})

describe('녹음에서 비슷한 말', () => {
  it('받아쓴 글에서 비슷하게 적힌 줄을 시각과 함께 찾는다. 그대로 적힌 줄과 다른 자막 파일은 빼놓는다', async () => {
    const c = await openCore()
    const vtt = (text: string): string => `WEBVTT\n\n00:00:03.000 --> 00:00:05.000\n${text}\n`
    const { id } = attach(c, 'voice_20261226_140003_ab12cd34.vtt', vtt('설비 접검은 내일입니다'))
    attach(c, 'voice_20261226_150003_ab12cd35.vtt', vtt('설비 점검은 내일입니다'), '그대로')
    attach(c, 'movie.vtt', vtt('설비 접검 자막'), '자막')
    await batch(c)
    const api = findApi(c, () => 'docs')
    const got = await api.files({ text: '설비 점검', archiveMode: 'active', near: true })
    expect(got.hits.map((h) => [h.attachmentId, h.at.row, h.at.terms])).toEqual([[id, 3, ['설비 접검']]])
    // 뜻이 없는 짧은 말은 비슷한 말을 찾지 않는다
    expect((await api.files({ text: '설비', archiveMode: 'active', near: true })).hits).toEqual([])
  })
})
