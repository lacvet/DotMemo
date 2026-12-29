import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { afterAll } from 'vitest'
import { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { type BackupHost, BackupService } from '../../../src/main/services/backup-service'
import { inlineRunner, type Runner } from '../../../src/main/services/jobs'
import { digest } from '../../../src/shared/voice-lines'

const roots: string[] = []
const cores: Core[] = []
afterAll(() => {
  for (const c of cores) c.close()
  for (const r of roots) rmSync(r, { recursive: true, force: true })
})
export function tempDir(): string {
  const d = mkdtempSync(join(tmpdir(), 'snotion-svc-'))
  roots.push(d)
  return d
}
export async function openCore(dir = tempDir(), notify?: (scope: string) => void): Promise<Core> {
  const c = await Core.open(new DataPaths('', dir), { userName: '시험', notify })
  cores.push(c)
  return c
}
export const COMPUTER = { id: 'abc123de-0000-4000-8000-000000000000', name: '회사 PC' }
export function service(core: Core, runner: Runner = inlineRunner, host: Partial<BackupHost> = {}): BackupService & { events: { task: string; percent: number }[] } {
  const events: { task: string; percent: number }[] = []
  const s = new BackupService(core, runner, { appVersion: '5.0.0-test', computer: COMPUTER, statusFile: null, progress: (task, percent) => events.push({ task, percent }), onError: (_w, e) => { throw e }, ...host })
  return Object.assign(s, { events })
}

export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

/** v5의 모든 표에 행이 있는 데이터 */
export function fill(c: Core): { a: string; b: string; project: string } {
  const project = c.projects.create({ name: '분기 과제', color: '#EF4444' })
  const child = c.projects.create({ name: '하위 과제', parentId: project.id })
  const a = c.entries.create({ title: '주간 회의', content: '# 회의\n\n- [ ] 보고서 >2026-04-10\n\n두 번째 문단', entryDate: '2026-04-08', projectId: project.id, tags: ['업무/회의', '중요'] })
  const b = c.entries.create({ title: '설계 문서', content: '[[주간 회의]] 참고', entryDate: '2026-04-09', projectId: child.id })
  c.entries.reorder([{ id: b.id, parentId: a.id, sortOrder: 2 }])
  const gone = c.entries.create({ title: '지운 기록', content: '휴지통', entryDate: '2026-04-01' })
  c.entries.remove([gone.id])
  c.attachments.addBytes(a.id, PNG, '그림 1.png', 'image/png')
  c.attachments.addBytes(b.id, Buffer.from('한글 텍스트'), '메모.txt', 'text/plain')
  c.snapshots.create(a.id)
  c.reminders.create({ entryId: a.id, title: '회의 준비', remindAt: '2026-04-08T00:00:00.000Z' })
  const t = c.templates.save({ name: '내 서식', content: '# {{날짜}}' })
  c.recurring.create({ templateId: t.id, projectId: project.id, recurType: 'weekly', recurDays: '1' })
  c.smartFolders.save({ name: '대기', filterProject: project.id, filterStatus: 'waiting' })
  const def = c.properties.saveDef({ name: '담당', type: 'text', projectId: project.id })
  c.properties.setValue(a.id, def.id, '홍길동')
  c.views.save({ scope: `project:${project.id}`, name: '표', type: 'table', config: {} })
  c.drafts.save(a.id, '초안', '저장 전 내용')
  c.settings.setMany({ theme: 'Nord' })
  c.snippets.save('sig', '드림')
  c.tasks.reorder([{ entryId: a.id, text: '보고서' }])
  // 5.19.0까지의 앱은 녹음을 모른다
  if ('voices' in c) {
    c.voices.start({ id: 'voice-1', entryId: a.id, fileName: 'voice_1.m4a', startedAt: 1 })
    c.voices.place(a.id, digest(a.content), [], [{ voice: 'voice-1', at: 1500, kind: 'line', line: 4 }, { voice: 'voice-1', at: 2500, kind: 'flag', line: 2 }])
    c.voices.grow('voice-1', 60_000, Uint8Array.from([0, 90, 255]))
    c.voices.done('voice-1', 'voice_1.m4a', 60_000)
  }
  return { a: a.id, b: b.id, project: project.id }
}

/** 기록이 든 페이지를 깨뜨린다. 앱은 열리지만 읽다가 오류가 난다 */
export function damagePages(c: Core): void {
  for (let i = 0; i < 5; i++) c.entries.create({ title: `기록 ${i}`, content: '', entryDate: '2026-01-01' })
  c.db.run('UPDATE entries SET content = ?', ['가'.repeat(20_000)])
  c.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
  const file = c.paths.db
  c.db.close()
  const b = readFileSync(file)
  const pages = b.length / 4096
  b.fill(0x5a, 4096 * Math.floor(pages * 0.5), 4096 * Math.floor(pages * 0.8))
  writeFileSync(file, b)
}

/** 색인을 뺀 모든 표의 내용 */
export function dump(c: Core, skip: string[] = []): Record<string, unknown[]> {
  const tables = c.db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'entries_fts%'").map((t) => t.name).filter((t) => !skip.includes(t))
  return Object.fromEntries(tables.map((t) => [t, c.db.all(`SELECT * FROM "${t}"`).map((r) => JSON.stringify(r)).sort()]))
}
/** 폴더의 모든 파일 해시와 수정 시각 */
export function tree(dir: string, withTime = false): Record<string, string> {
  const out: Record<string, string> = {}
  const walk = (d: string): void => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name)
      if (e.isDirectory()) walk(p)
      else out[relative(dir, p).normalize('NFC')] = createHash('sha256').update(readFileSync(p)).digest('hex') + (withTime ? `@${statSync(p).mtimeMs}` : '')
    }
  }
  if (existsSync(dir)) walk(dir)
  return out
}
export const copyTree = (from: string, to: string): void => cpSync(from, to, { recursive: true })
export function put(path: string, data: string | Buffer): string {
  mkdirSync(join(path, '..'), { recursive: true })
  writeFileSync(path, data)
  return path
}
/** 색인으로 찾은 제목. LIKE로 대신 찾지 않도록 FTS를 직접 조회한다. */
export const fts = (c: Core, word: string): string[] => c.db.all('SELECT e.title FROM entries_fts f JOIN entries e ON e.rowid = f.rowid WHERE entries_fts MATCH ? ORDER BY e.title', [`"${word}"`]).map((r) => r['title'])
