/**
 * 오래 걸리는 데이터 작업 목록. worker에서 실행하며, 각 작업은 필요한 DB 연결을 직접 연다.
 * 인자와 결과는 worker 경계를 넘으므로 복사 가능한 값만 쓴다.
 */
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import type { ImportReport, LegacySource } from '../../shared/types'
import { applyPragmas } from '../db/migrate'
import { Sqlite } from '../db/sqlite'
import { probeNode } from '../net-guard/probe'
import { type BackupArgs, createBackup, extractBackup, prepareDb, quickCheck } from './data/backup'
import { layout, type ProgressFn, subProgress } from './data/files'
import { rebuildFts, runMaintenance } from './data/maintenance'
import { mergeInto } from './data/merge'
import { openPick, pickText, restorePick } from './data/pick'
import { checkBackup, findRescue, missingAttachments, previewBackup, rescue } from './data/recover'
import { inspectSource, resolver, stageSource } from './data/source'
import { stageReplacement, type Replacement } from './data/replace'
import { joinParts } from './data/split'
import { type AddedVideos, addVideos, videosDir } from './data/videos'
import { fileText, type FileTextArgs } from './file-search/batch'
import { fileTextSave, type FileTextSaveArgs } from './file-search/save'
import { inspectNotes } from './privacy'
import type { ReportArgs } from './stats/report-of'
import { review } from './stats/review'
import { wordFrequency } from './stats/words'
import { readTable } from './office/table-read'

export const jobs = {
  backup: (a: BackupArgs, p: ProgressFn) => createBackup(a, p),
  extractBackup: (a: { path: string; stageDir: string; password?: string }, p: ProgressFn) => extractBackup(a.path, a.stageDir, p, a.password),
  joinParts: (a: { path: string; target: string }, p: ProgressFn) => joinParts(a.path, a.target, p),
  /** .db 파일을 복원용으로 준비한다 */
  prepareDb: (a: { path: string }) => prepareDb(a.path),
  quickCheck: (a: { dataDir: string }) => quickCheck(layout(a.dataDir).db),
  previewBackup: (a: { path: string; work: string; password?: string }) => previewBackup(a),
  checkBackup: (a: { path: string; work: string; password?: string }, p: ProgressFn) => checkBackup(a, p),
  missingAttachments(a: { dataDir: string }) {
    const repo = resolver(layout(a.dataDir).attachments)
    return missingAttachments(a, (ref, id) => repo.resolvePath(ref, id))
  },
  openPick: (a: { path: string; work: string; dataDir: string; password?: string }) => openPick(a),
  pickText: (a: { work: string; id: string }) => pickText(a),
  restorePick: (a: { work: string; dataDir: string; ids: string[]; date: string; password?: string }, p: ProgressFn) => restorePick(a, p),
  findRescue: (a: { dataDir: string; extra: string[]; skip: string[] }) => findRescue(a),
  rescue: (a: { dataDir: string; path: string }) => rescue(a),
  inspect: (a: { path: string; work: string; password?: string }): Promise<LegacySource | null> => inspectSource(a.path, a.work, a.password),
  async merge(a: { path: string; work: string; dataDir: string; password?: string }, p: ProgressFn): Promise<ImportReport | null> {
    const source = await stageSource(a.path, a.work, subProgress(p, 0, 50), a.password)
    return source && mergeInto({ dataDir: a.dataDir, source }, subProgress(p, 50, 100))
  },
  stageReplacement: (a: { path: string; work: string; dataDir: string; password?: string }, p: ProgressFn): Promise<Replacement | null> => stageReplacement(a, p),
  /** 준비 폴더의 동영상 프로젝트를 데이터 폴더에 더한다 */
  addVideos: (a: { stageDir: string; dataDir: string }): Promise<AddedVideos> => addVideos(videosDir(a.stageDir), a.dataDir),
  maintenance: (a: { dataDir: string }, p: ProgressFn) => runMaintenance(a, p),
  /** 첨부에서 뽑은 글의 색인을 맞추고 이어 읽는다. 진행의 글은 지금 읽는 파일이다 */
  fileText: (a: FileTextArgs, p: ProgressFn) => fileText(a, p),
  /** 읽기 창이 읽은 그림의 글을 적는다 */
  fileTextSave: (a: FileTextSaveArgs) => fileTextSave(a),
  /** WAL에 쌓인 것을 본 파일로 옮긴다. 저장을 막지 않고, 읽는 중인 것은 다음에 옮긴다 */
  checkpoint(a: { dataDir: string }) {
    const db = new Sqlite(layout(a.dataDir).db)
    try {
      db.exec('PRAGMA busy_timeout = 1000; PRAGMA synchronous = NORMAL; PRAGMA wal_checkpoint(PASSIVE)')
    } finally {
      db.close()
    }
  },
  rebuildFts(a: { dataDir: string }) {
    const db = new Sqlite(layout(a.dataDir).db)
    try {
      applyPragmas(db)
      rebuildFts(db)
    } finally {
      db.close()
    }
  },
  wordFrequency(a: { dataDir: string; limit: number }) {
    const db = new Sqlite(layout(a.dataDir).db, { readOnly: true })
    try {
      return wordFrequency(db.all<{ title: string; content: string }>('SELECT title, content FROM entries WHERE deleted_at IS NULL').map((r) => `${r.title}\n${r.content}`), a.limit)
    } finally {
      db.close()
    }
  },
  /** 본문을 해석하는 부품은 이 작업에서만 불러온다 */
  report: async (a: ReportArgs): Promise<string> => (await import('./stats/report-of')).reportOf(a),
  /** 한 해의 본문을 모두 읽는다 */
  review(a: { dataDir: string; from: string; to: string; projects?: (string | null)[]; hide?: string[] }) {
    const db = new Sqlite(layout(a.dataDir).db, { readOnly: true })
    try {
      return review(db, a.from, a.to, a.projects, a.hide && new Set(a.hide))
    } finally {
      db.close()
    }
  },
  /** 내보낼 기록의 본문을 모두 읽는다. 찾은 값은 가린 모양으로만 돌려준다 */
  privacy(a: { dataDir: string; ids: string[] }) {
    const db = new Sqlite(layout(a.dataDir).db, { readOnly: true })
    try {
      return inspectNotes(db, a.ids)
    } finally {
      db.close()
    }
  },
  /** 가져올 Excel·CSV의 시트 하나 */
  readTable: (a: { path: string; sheet?: number }) => readTable(a.path, a.sheet),
  /** 작업 스레드에서도 연결 막기가 살아 있는지 본다 */
  probeNet: (_a: null) => probeNode(),
  removeDir: (a: { path: string }) => rmSync(join(a.path), { recursive: true, force: true })
}
export type Jobs = typeof jobs
export type JobName = keyof Jobs
export type JobArgs<N extends JobName> = Parameters<Jobs[N]>[0]
export type JobResult<N extends JobName> = Awaited<ReturnType<Jobs[N]>>

export interface Runner {
  run<N extends JobName>(name: N, args: JobArgs<N>, progress?: ProgressFn): Promise<JobResult<N>>
  /** 진행 중인 작업을 모두 멈춘다 */
  stop(): Promise<void>
}
/** 같은 스레드에서 실행한다. 테스트에서 쓴다. */
export const inlineRunner: Runner = {
  run: async (name, args, progress = () => {}) => (await (jobs[name] as (a: unknown, p: ProgressFn) => unknown)(args, progress)) as never,
  stop: async () => {}
}
