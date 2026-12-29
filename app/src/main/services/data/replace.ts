/** 전체 교체용 데이터 준비. 현재 데이터 폴더와 같은 볼륨의 stage 폴더에 완성된 데이터를 만든다. */
import { constants, mkdirSync } from 'node:fs'
import { copyFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { ImportReport } from '../../../shared/types'
import { applyPragmas } from '../../db/migrate'
import { Sqlite } from '../../db/sqlite'
import { snapshotDb, tableCounts } from './backup'
import { ensureSpace, layout, listFiles, moveFile, type ProgressFn, subProgress } from './files'
import { mergeInto } from './merge'
import { registerFiles, resolver, stageSource } from './source'
import type { SwapPlan } from './swap'
import { addVideos, videoNotes } from './videos'
import { targetPath } from './zip'
import { tr } from '../../../shared/i18n'

export interface Replacement {
  stageDir: string
  plan: SwapPlan
  report: ImportReport
}

export async function stageReplacement(a: { path: string; work: string; dataDir: string; password?: string }, progress: ProgressFn): Promise<Replacement | null> {
  const s = await stageSource(a.path, a.work, subProgress(progress, 0, 50), a.password)
  if (!s) return null
  const stageDir = join(a.work, 'stage')
  const stage = layout(stageDir)
  mkdirSync(stage.attachments, { recursive: true })

  if (s.origin === 'legacy-zip') {
    // 구버전 ZIP에는 기록·프로젝트·태그·첨부만 있다. 템플릿, 설정, 스마트 폴더는 현재 것을 남긴다.
    await snapshotDb(layout(a.dataDir).db, stage.db)
    const db = new Sqlite(stage.db)
    try {
      applyPragmas(db)
      db.tx(() => db.exec('DELETE FROM entries; DELETE FROM tags; DELETE FROM projects; DELETE FROM drafts;'))
    } finally {
      db.close()
    }
    const report = await mergeInto({ dataDir: stageDir, source: s, finalDir: a.dataDir }, subProgress(progress, 50, 100))
    flatten(stage.db)
    return { stageDir, plan: { attachments: 'replace', snippets: 'keep', encryption: 'keep' }, report }
  }

  if (s.attachments) {
    const files = await listFiles(s.attachments)
    const total = files.reduce((n, f) => n + f.size, 0)
    await ensureSpace(a.work, total)
    let done = 0
    for (const f of files) {
      const to = targetPath(stage.attachments, f.rel)
      mkdirSync(dirname(to), { recursive: true })
      await copyFile(f.path, to, constants.COPYFILE_FICLONE)
      done += f.size
      progress(50 + Math.round((45 * done) / Math.max(1, total)), tr('첨부 파일 복사 중'))
    }
    await registerFiles(s)
  }
  // 바꾼 뒤에 지금 있는 것과 견주어 더한다(BackupService.swap)
  const lostVideos = s.videos ? (await addVideos(s.videos, stageDir)).failed : 0
  if (s.snippets) await copyFile(s.snippets, stage.snippets)
  if (s.encryption) await copyFile(s.encryption, stage.encryption)
  await moveFile(s.db, stage.db)

  const db = new Sqlite(stage.db)
  try {
    applyPragmas(db)
    if (s.attachments) relocate(db, stage.attachments, layout(a.dataDir).attachments)
    const n = tableCounts(db)
    const warnings = [...s.warnings, ...videoNotes({ added: 0, beside: [], failed: lostVideos })]
    if (!s.attachments) warnings.push(tr('원본에 첨부 폴더가 없어 현재 첨부 파일을 그대로 두었습니다.'))
    if (s.encryption) warnings.push(tr('원본의 잠금 비밀번호도 함께 적용했습니다. 다음에 앱을 열 때 그 비밀번호를 입력해야 합니다.'))
    const report: ImportReport = { entries: n['entries']!, projects: n['projects']!, tags: n['tags']!, attachments: n['attachments']!, templates: n['templates']!, skipped: 0, warnings }
    db.exec('PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode = DELETE;')
    return { stageDir, plan: { attachments: s.attachments ? 'replace' : 'keep', snippets: s.snippets ? 'replace' : 'keep', encryption: s.encryption ? 'replace' : 'keep' }, report }
  } finally {
    db.close()
  }
}

/** 첨부 경로를 이 컴퓨터의 데이터 폴더 기준으로 다시 적는다. 구버전 앱은 이 경로를 그대로 연다. */
function relocate(db: Sqlite, from: string, to: string): void {
  const repo = resolver(from)
  db.tx(() => {
    for (const r of db.all('SELECT id, entry_id, file_path FROM attachments')) {
      const file = repo.resolvePath(r['file_path'], r['entry_id'])
      if (file) db.run('UPDATE attachments SET file_path = ? WHERE id = ?', [join(to, ...repo.toRef(file).split('/')), r['id']])
    }
  })
}

function flatten(path: string): void {
  const db = new Sqlite(path)
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode = DELETE;')
  } finally {
    db.close()
  }
}
