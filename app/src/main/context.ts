import type { DataScope } from '../shared/api'
import type { DataPaths } from './db/paths'
import type { Sqlite } from './db/sqlite'

/** 서비스 전역 컨텍스트. DB 교체(복원/가져오기) 시 db가 바뀌므로 항상 ctx.db로 접근한다. */
export interface AppContext {
  db: Sqlite
  paths: DataPaths
  userName: string
  /** 데이터 변경을 모든 창에 알린다 */
  changed(scope: DataScope, ids?: string[]): void
  /**
   * DB 연결을 닫고 fn 실행 후 다시 연다(마이그레이션 포함).
   * 복원/전체 교체처럼 파일 자체를 바꿀 때만 사용한다.
   */
  withClosedDb<R>(fn: () => Promise<R> | R): Promise<R>
}
