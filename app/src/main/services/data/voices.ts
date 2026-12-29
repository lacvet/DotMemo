/** 다른 자료에서 들여온 기록에 녹음의 시각을 옮긴다. 소리는 첨부라 첨부와 함께 온다 */
import { randomUUID } from 'node:crypto'
import { digest } from '../../../shared/voice-lines'
import type { Sqlite } from '../../db/sqlite'

/**
 * where: src의 기록을 고르는 조건(s.entry_id) · entryOf: 들여온 기록의 id · soundOf: 들여온 첨부의 id. 첨부를 찾지 못했으면 있던 그대로 적고 이름으로 찾는다.
 * 녹음하던 중에 만든 백업에는 소리가 없어 그 녹음은 옮기지 않는다
 */
export function bringVoices(db: Sqlite, where: string, entryOf: (id: string) => string, soundOf: (id: string) => string): void {
  // 이 표가 생기기 전의 자료
  if (!db.get("SELECT 1 AS x FROM src.sqlite_master WHERE type = 'table' AND name = 'v5_voice_marks'")) return
  for (const v of db.all(`SELECT * FROM src.v5_voice s WHERE s.state = 'done' AND s.attachment_id IS NOT NULL AND ${where} ORDER BY s.started_at, s.id`)) {
    const entry = entryOf(v['entry_id'])
    const id = db.get('SELECT 1 AS x FROM main.v5_voice WHERE id = ?', [v['id']]) ? randomUUID() : v['id']
    // 첨부의 주소만 바꾼 본문이면 줄은 그대로다
    const [was, now] = [db.get('SELECT content FROM src.entries WHERE id = ?', [v['entry_id']]), db.get('SELECT content FROM main.entries WHERE id = ?', [entry])]
    if (!was || !now) continue
    const body = v['body'] === digest(was['content']) ? digest(now['content']) : v['body']
    db.run('INSERT INTO main.v5_voice (id,entry_id,attachment_id,file_name,started_at,duration_ms,state,levels,body) VALUES (?,?,?,?,?,?,?,?,?)',
      [id, entry, soundOf(v['attachment_id']), v['file_name'], v['started_at'], v['duration_ms'], 'done', v['levels'], body])
    db.run('INSERT INTO main.v5_voice_marks (voice_id,at_ms,kind,line,hash) SELECT ?, at_ms, kind, line, hash FROM src.v5_voice_marks WHERE voice_id = ?', [id, v['id']])
  }
}
