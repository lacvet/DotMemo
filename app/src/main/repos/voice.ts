/** 회의 녹음과 줄의 시각. 본문에는 아무것도 적지 않고, 본문이 바뀔 때마다 같은 트랜잭션에서 줄 번호를 고친다 */
import { tr } from '../../shared/i18n'
import { randomUUID } from 'node:crypto'
import { bare } from '../../shared/line-pairs'
import { carry, digest, follow, linesOf, settle, single, Texts, type VoiceMark } from '../../shared/voice-lines'
import type { AppContext } from '../context'
import type { Row, Sqlite } from '../db/sqlite'

export interface VoiceRow {
  id: string
  entryId: string
  /** 소리 파일이 첨부에 있으면 그 id. 없으면 아직 media 폴더에 있다 */
  attachmentId: string | null
  fileName: string
  startedAt: number
  /** ms */
  duration: number
  state: 'live' | 'done'
  /** 소리의 크기. 1초에 10개 */
  levels: Uint8Array | null
}
export interface OwnMark extends VoiceMark {
  voice: string
}
/** 화면이 알려 준 줄. null이면 화면에서 어느 줄에도 없는 시각이다 */
export type Placed = Pick<OwnMark, 'voice' | 'at' | 'kind' | 'line'>
type Seated = Placed & { line: number }
/** edited: 이 컴퓨터에서 고쳤다 · received: 다른 컴퓨터의 본문을 받았다 · replaced: 낱말만 바꿔 줄 수가 같으면 줄도 같다 */
type How = 'edited' | 'received' | 'replaced'

/** 이른 녹음부터, 그 안에서는 이른 시각부터. 두 시각이 한 줄에 모이면 앞의 것이 남는다 */
const MARKS = `SELECT m.voice_id AS voice, m.at_ms AS at, m.kind, m.line, m.hash FROM v5_voice_marks m JOIN v5_voice v ON v.id = m.voice_id
  WHERE v.entry_id = ? ORDER BY v.started_at, v.id, m.at_ms, m.kind`
const LIST = 'SELECT id, body FROM v5_voice WHERE entry_id = ?'
/** 첨부 a가 녹음이다. 다른 컴퓨터에서 첨부만 와서 아직 표에 없는 것은 이름으로 안다 */
export const IS_VOICE = "(a.file_name GLOB 'voice_[0-9]*_*.m4a' OR a.id IN (SELECT attachment_id FROM v5_voice))"
interface Head { id: string; body: number | null }
interface Heir { id: string; sound: string; name: string }

/**
 * 본문이 바뀐 만큼 시각의 줄 번호를 고친다. 녹음이 없는 기록이면 한 번 찾아보고 끝난다. 본문을 쓴 트랜잭션 안에서 부른다.
 * 시각을 고치지 못해도 본문은 저장되어야 한다. 그때는 줄 번호를 믿지 않는다고 적어 두고, 보일 때 하나뿐인 글로 맞춘다
 */
export function followVoices(db: Sqlite, entryId: string, before: string, after: string, how: How = 'edited'): void {
  const voices = db.all<Head>(LIST, [entryId])
  if (!voices.length || before === after) return
  try {
    db.tx(() => move(db, entryId, voices, before, after, how))
  } catch (e) {
    if (!db.inTx) throw e
    console.error('녹음의 시각을 옮기지 못했습니다', e)
    db.run('UPDATE v5_voice SET body = NULL WHERE entry_id = ?', [entryId])
  }
}
function move(db: Sqlite, entryId: string, voices: readonly Head[], before: string, after: string, how: How): void {
  const [was, now] = [digest(before), digest(after)]
  /**
   * 그대로 둘 녹음. 시각이 본문보다 먼저 왔으면 이미 새 본문의 줄 번호다.
   * 받은 본문도 앞의 본문도 아닌 것의 줄 번호면 고칠 수 없다. 적힌 그대로 두고 보일 때 맞춘다
   */
  const still = new Set(voices.filter((v) => v.body !== was && (v.body === now || how === 'received')).map((v) => v.id))
  const marks = db.all<OwnMark>(MARKS, [entryId])
  const mine = refit(marks.filter((m) => !still.has(m.voice)), voices, was, before)
  const same = how === 'replaced' && linesOf(before).length === linesOf(after).length
  write(db, marks, same ? carry(mine, after, (l) => l) : follow(mine, before, after))
  for (const v of voices) if (!still.has(v.id)) db.run('UPDATE v5_voice SET body = ? WHERE id = ?', [now, v.id])
}
/** 다른 본문의 줄 번호로 적힌 시각을 이 본문에 맞춘다 */
function refit(marks: readonly OwnMark[], voices: readonly Head[], body: number, content: string): OwnMark[] {
  const far = new Set(voices.filter((v) => v.body !== body).map((v) => v.id))
  const old = marks.filter((m) => far.has(m.voice))
  if (!old.length) return [...marks]
  const settled = new Map(settle(old, content).map((m) => [keyOf(m), m]))
  return single(marks.map((m) => settled.get(keyOf(m)) ?? m))
}
const count = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0
const kinds = (k: unknown): boolean => k === 'line' || k === 'flag'
const keyOf = (m: Pick<OwnMark, 'voice' | 'at' | 'kind'>): string => `${m.voice} ${m.at} ${m.kind}`
/** 휴지통에서 되찾을 때 같은 이름이 있으면 뒤에 번호가 붙는다 */
const sameName = (name: string): ((other: string) => boolean) => {
  const dot = name.lastIndexOf('.')
  const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, '']
  return (other) => other === name || (other.startsWith(`${stem}_`) && other.endsWith(ext) && /^\d+$/.test(other.slice(stem.length + 1, other.length - ext.length)))
}
/** 달라진 시각만 적는다 */
function write(db: Sqlite, was: readonly OwnMark[], next: readonly OwnMark[]): void {
  const old = new Map(was.map((m) => [keyOf(m), m]))
  for (const m of next) {
    const o = old.get(keyOf(m))
    if (o && (o.line !== m.line || o.hash !== m.hash)) db.run('UPDATE v5_voice_marks SET line = ?, hash = ? WHERE voice_id = ? AND at_ms = ? AND kind = ?', [m.line, m.hash, m.voice, m.at, m.kind])
  }
}

export class VoiceRepo {
  constructor(private ctx: AppContext) {}

  private get db(): Sqlite {
    return this.ctx.db
  }
  private readonly row = (r: Row): VoiceRow => ({
    id: r['id'], entryId: r['entry_id'], attachmentId: r['attachment_id'], fileName: r['file_name'], startedAt: r['started_at'], duration: r['duration_ms'],
    state: r['state'] === 'live' ? 'live' : 'done', levels: r['levels'] ?? null
  })
  list(entryId: string): VoiceRow[] {
    return this.db.all('SELECT * FROM v5_voice WHERE entry_id = ? ORDER BY started_at, id', [entryId]).map(this.row)
  }
  /** 이 기록에 들을 녹음이 있는지. 지운 것은 세지 않고, 다른 컴퓨터에서 첨부만 와서 아직 표에 없는 것은 센다 */
  any(entryId: string): boolean {
    return !!this.db.get(`SELECT 1 AS x FROM v5_voice v WHERE v.entry_id = :id AND (v.attachment_id IS NULL OR EXISTS (SELECT 1 FROM attachments a WHERE a.id = v.attachment_id))
      UNION ALL SELECT 1 FROM attachments WHERE entry_id = :id AND (file_name GLOB 'voice_[0-9]*_*.m4a' OR file_name GLOB 'voice_[0-9]*_*.vtt') LIMIT 1`, { id: entryId })
  }
  /** 이 기록들의 녹음이 든 첨부. null이면 휴지통에 있는 기록까지 모두 */
  sounds(entryIds: readonly string[] | null): { id: string; bytes: number }[] {
    const [where, params] = entryIds ? ['a.entry_id IN (SELECT value FROM json_each(?)) AND ', [JSON.stringify(entryIds)]] : ['', []]
    return this.db.all(`SELECT a.id, a.file_size AS bytes FROM attachments a WHERE ${where}${IS_VOICE}`, params)
  }
  /** 이 기록들의 받아쓴 글이 든 첨부. null이면 휴지통에 있는 기록까지 모두 */
  transcripts(entryIds: readonly string[] | null): { id: string; bytes: number }[] {
    const [where, params] = entryIds ? ['entry_id IN (SELECT value FROM json_each(?)) AND ', [JSON.stringify(entryIds)]] : ['', []]
    return this.db.all(`SELECT id, file_size AS bytes FROM attachments WHERE ${where}file_name GLOB 'voice_[0-9]*_*.vtt'`, params)
  }
  get(id: string): VoiceRow | null {
    const r = this.db.get('SELECT * FROM v5_voice WHERE id = ?', [id])
    return r ? this.row(r) : null
  }
  /**
   * 소리가 든 첨부의 지금 id. 지웠으면 null.
   * 다른 프로그램에서 고쳤거나 휴지통에서 되찾았으면 id가 바뀌어 이름으로 찾는다. 같은 이름이 둘이거나 다른 녹음의 소리면 짐작하지 않는다
   */
  sound(v: Pick<VoiceRow, 'entryId' | 'attachmentId' | 'fileName'>): string | null {
    if (v.attachmentId === null) return null
    if (this.db.get('SELECT 1 AS x FROM attachments WHERE id = ? AND entry_id = ?', [v.attachmentId, v.entryId])) return v.attachmentId
    const mine = sameName(v.fileName)
    const taken = new Set(this.db.all('SELECT attachment_id AS id FROM v5_voice WHERE entry_id = ?', [v.entryId]).map((r) => r['id'] as string | null))
    const found = this.db.all<{ id: string; name: string }>('SELECT id, file_name AS name FROM attachments WHERE entry_id = ?', [v.entryId]).filter((a) => mine(a.name) && !taken.has(a.id))
    const heirs = this.db.all<Heir>('SELECT id, attachment_id AS sound, file_name AS name FROM v5_voice WHERE entry_id = ? AND attachment_id IS NOT NULL', [v.entryId])
      .filter((r) => r.name === v.fileName && !this.db.get('SELECT 1 AS x FROM attachments WHERE id = ?', [r.sound]))
    return found.length === 1 && heirs.length <= 1 ? found[0]!.id : null
  }
  /** 이 첨부의 녹음이 이미 표에 있는지. 이름만 같고 제 소리가 따로 있는 녹음은 다른 녹음이다 */
  knows(entryId: string, attachment: { id: string; fileName: string }): boolean {
    return this.list(entryId).some((v) => v.attachmentId === attachment.id || (sameName(v.fileName)(attachment.fileName) && (v.attachmentId === null || this.sound(v) === attachment.id)))
  }
  /** 끝맺지 못한 것 */
  open(): VoiceRow[] {
    return this.db.all("SELECT * FROM v5_voice WHERE state = 'live' OR attachment_id IS NULL ORDER BY started_at, id").map(this.row)
  }
  named(fileName: string): VoiceRow[] {
    return this.db.all('SELECT * FROM v5_voice WHERE file_name = ?', [fileName]).map(this.row)
  }
  private content(entryId: string): string | null {
    return this.db.get('SELECT content FROM entries WHERE id = ?', [entryId])?.['content'] ?? null
  }
  /** 지금 본문을 줄인 수 */
  body = (entryId: string): number => digest(this.content(entryId) ?? '')
  /** 지금 본문에 맞춘 시각들. 앞 버전에서 고쳤거나 본문이 아직 오지 않았으면 보일 것만 계산하고 적지는 않는다 */
  marks(entryId: string): OwnMark[] {
    const voices = this.db.all<Head>(LIST, [entryId])
    if (!voices.length) return []
    const content = this.content(entryId) ?? ''
    return refit(this.db.all<OwnMark>(MARKS, [entryId]), voices, digest(content), content)
  }

  start(v: Pick<VoiceRow, 'id' | 'entryId' | 'fileName' | 'startedAt'>): void {
    const content = this.content(v.entryId)
    if (content === null) throw new Error(tr('기록을 찾을 수 없습니다.'))
    this.db.run("INSERT INTO v5_voice (id, entry_id, file_name, started_at, state, body) VALUES (?,?,?,?,'live',?)", [v.id, v.entryId, v.fileName, v.startedAt, digest(content)])
  }
  /** 녹음하는 동안 길이와 소리의 크기를 적는다. 기록이 없어졌으면 false */
  grow(id: string, duration: number, levels: Uint8Array): boolean {
    return !!this.db.run('UPDATE v5_voice SET duration_ms = ?, levels = ? WHERE id = ?', [duration, levels, id])
  }
  done(id: string, fileName: string, duration: number): boolean {
    return !!this.db.run("UPDATE v5_voice SET state = 'done', file_name = ?, duration_ms = ? WHERE id = ?", [fileName, duration, id])
  }
  attach(id: string, attachmentId: string | null, fileName: string): boolean {
    return !!this.db.run('UPDATE v5_voice SET attachment_id = ?, file_name = ? WHERE id = ?', [attachmentId, fileName, id])
  }
  remove(id: string): void {
    this.db.run('DELETE FROM v5_voice WHERE id = ?', [id])
  }

  /**
   * 화면이 아는 줄을 적는다. 화면은 글자를 하나씩 따라가므로 앞뒤 본문을 견준 것보다 정확하다.
   * body: 화면이 줄 번호를 센 본문. 그사이 본문이 바뀌었으면 적지 않고 false를 준다
   */
  place(entryId: string, body: number, known: readonly Placed[], fresh: readonly Placed[]): boolean {
    return this.db.tx(() => {
      const content = this.content(entryId)
      if (content === null || digest(content) !== body) return false
      const lines = linesOf(content)
      const voices = this.db.all<Head>(LIST, [entryId])
      const ids = new Set(voices.map((v) => v.id))
      const fits = (p: Placed): p is Seated => ids.has(p.voice) && kinds(p.kind) && count(p.at) && count(p.line) && p.line < lines.length
      const text = new Texts(lines)
      const all = this.db.all<OwnMark>(MARKS, [entryId])
      const said = new Map(known.filter(fits).map((p) => [keyOf(p), p.line]))
      const dots = new Set(known.filter((p) => p.line === null).map(keyOf))
      const now = refit(all, voices, body, content).map((m): OwnMark => {
        const line = said.get(keyOf(m))
        return line === undefined ? m : { ...m, line, hash: text.own(line) }
      })
      // 화면이 아는 시각을 먼저 앉힌다. 짐작으로 붙인 시각이 그 줄에 있었으면 비킨다
      const sure = (m: OwnMark): boolean => said.has(keyOf(m))
      const kept = new Map(single([...now.filter(sure), ...now.filter((m) => !sure(m))]).map((m) => [keyOf(m), m]))
      const placed = now.map((m) => kept.get(keyOf(m))!)
      const had = new Set(all.map(keyOf))
      const full = new Set<number>()
      const add: OwnMark[] = []
      for (const p of fresh.filter(fits)) {
        // 화면이 같은 것을 다시 보냈다
        if (had.has(keyOf(p))) continue
        if (p.kind === 'line') {
          const here = placed.flatMap((m, i) => (m.kind === 'line' && m.line === p.line ? [i] : []))
          // 이미 시각이 있는 줄이다. 다만 화면에서는 어느 줄에도 없던 시각이면 짐작으로 붙인 것이라 비킨다
          if (!bare(lines[p.line]!) || full.has(p.line) || here.some((i) => !dots.has(keyOf(placed[i]!)))) continue
          for (const i of here) placed[i] = { ...placed[i]!, line: null, hash: null }
          full.add(p.line)
        }
        add.push({ voice: p.voice, at: p.at, kind: p.kind, line: p.line, hash: text.own(p.line) })
      }
      write(this.db, all, placed)
      for (const m of add) this.insert(m)
      this.db.run('UPDATE v5_voice SET body = ? WHERE entry_id = ? AND body IS NOT ?', [body, entryId, body])
      return true
    })
  }
  /** 줄마다 간 자리를 아는 때. marks는 본문을 쓰기 전에 읽어 둔 것이다 */
  put(entryId: string, marks: readonly OwnMark[], to: (line: number) => number | null): void {
    const content = this.content(entryId) ?? ''
    write(this.db, this.db.all<OwnMark>(MARKS, [entryId]), carry(marks, content, to))
    this.db.run('UPDATE v5_voice SET body = ? WHERE entry_id = ?', [digest(content), entryId])
  }
  /** 합친 기록에 녹음을 한 벌 더 적는다. at: 원래 본문의 첫 줄이 간 줄 · sound: 원래 첨부의 id를 새 첨부의 id로 바꾼다. 새 녹음의 id들을 준다 */
  copy(from: string, to: string, at: number, sound: (attachmentId: string) => string | undefined): string[] {
    const content = this.content(to) ?? ''
    const text = new Texts(linesOf(content))
    const source = linesOf(this.content(from) ?? '')
    const marks = Map.groupBy(this.marks(from), (m) => m.voice)
    return this.list(from).flatMap((v) => {
      const was = this.sound(v)
      const attachment = was === null ? undefined : sound(was)
      if (attachment === undefined) return []
      const seated = (marks.get(v.id) ?? []).map((m) => {
        if (m.line === null) return m
        // 빈 본문은 이을 때 빠지기도 한다. 글이 없는 줄에 붙은 표시는 자리를 믿지 않는다
        if (!bare(source[m.line] ?? '')) return { ...m, line: null, hash: null }
        return { ...m, line: m.line + at, hash: text.own(m.line + at) }
      })
      return [this.add({ ...v, entryId: to, attachmentId: attachment }, digest(content), seated)]
    })
  }
  /**
   * 소리 파일에 적힌 시각으로 표를 채운다. 다른 컴퓨터에서 녹음해 첨부만 온 때다.
   * 이 기록에 같은 녹음이 이미 있으면 이 컴퓨터의 것이 맞으므로 아무것도 하지 않는다
   */
  adopt(v: Omit<VoiceRow, 'id' | 'state'> & { attachmentId: string }, body: number, marks: readonly VoiceMark[]): boolean {
    return this.db.tx(() => {
      if (this.content(v.entryId) === null || this.knows(v.entryId, { id: v.attachmentId, fileName: v.fileName })) return false
      const none = (n: unknown): boolean => n === null || count(n)
      this.add(v, body, marks.filter((m) => count(m.at) && kinds(m.kind) && none(m.line) && none(m.hash)))
      return true
    })
  }
  private add(v: Omit<VoiceRow, 'id' | 'state'>, body: number, marks: readonly VoiceMark[]): string {
    const id = randomUUID()
    this.db.run("INSERT INTO v5_voice (id, entry_id, attachment_id, file_name, started_at, duration_ms, state, levels, body) VALUES (?,?,?,?,?,?,'done',?,?)",
      [id, v.entryId, v.attachmentId, v.fileName, v.startedAt, v.duration, v.levels, body])
    for (const m of marks) this.insert({ ...m, voice: id })
    return id
  }

  /** 같은 때에 다른 표시가 있으면 1ms 뒤에 둔다. 적은 때를 준다 */
  private insert(m: OwnMark): number {
    for (let at = m.at; at < m.at + 100; at++)
      if (this.db.run('INSERT OR IGNORE INTO v5_voice_marks (voice_id, at_ms, kind, line, hash) VALUES (?,?,?,?,?)', [m.voice, at, m.kind, m.line, m.hash])) return at
    return m.at
  }
  /** 줄에 붙지 않은 표시. 줄은 화면이 알려 준다(place) */
  flag(voice: string, at: number): number {
    return this.insert({ voice, at, kind: 'flag', line: null, hash: null })
  }
  unflag(voice: string, at: number): void {
    this.db.run("DELETE FROM v5_voice_marks WHERE voice_id = ? AND at_ms = ? AND kind = 'flag'", [voice, at])
  }
}
