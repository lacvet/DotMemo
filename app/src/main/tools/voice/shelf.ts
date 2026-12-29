/** 기록에 있는 녹음: 보이고, 줄을 맞추고, 파일로 저장하고, 지운다 */
import { tr, trLater } from '../../../shared/i18n'
import { readFileSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { basename, dirname } from 'node:path'
import type { BrowserWindow } from 'electron'
import { clipUrl } from '../../../shared/tools/media-url'
import { isTranscriptName, readTranscript, type Transcript } from '../../../shared/tools/transcript'
import { isVoiceName, type OwnVoiceMark, type PlacedMark, type Voice, type Voices, type Tossed, type VoiceSaved } from '../../../shared/tools/voice'
import type { AttachmentUndo } from '../../../shared/types'
import type { VoiceRow } from '../../repos/voice'
import type { ToolHost } from '../common/host'
import type { MediaFiles } from '../common/media-files'
import type { Saver } from './save'
import type { VoiceStore } from './store'
import { pairOf, textOnly, textsOf } from './transcript'

const LOST = trLater('소리 파일을 찾을 수 없습니다.')

export class VoiceShelf {
  /** 지운 녹음을 되돌리는 자료. 지운 차례대로 쌓는다. 앱을 끄면 첨부 휴지통에서 되살린다 */
  private readonly undos = new Map<string, AttachmentUndo[][]>()
  /** 파일로 저장한 자리 */
  private readonly saved = new Map<string, string>()

  /** busy: 지금 녹음하는 것의 id */
  constructor(private host: ToolHost, private files: MediaFiles, private store: VoiceStore, private saver: Saver, private busy: () => string | null) {}

  private get core(): ToolHost['core'] {
    return this.host.core
  }
  private row(id: string): VoiceRow {
    const row = this.core.voices.get(String(id))
    if (!row) throw new Error(tr('녹음을 찾을 수 없습니다.'))
    if (row.id === this.busy()) throw new Error(tr('녹음하는 중입니다. 끝낸 뒤에 하세요.'))
    return row
  }
  async list(entryId: string): Promise<Voices> {
    // 붙이지 못한 것이 있어도 나머지는 보인다
    await this.store.fill(entryId, this.busy()).catch((e: unknown) => console.error('[voice] 채우기', e))
    const attachments = this.core.attachments.list(entryId)
    const textOf = (name: string): string | null => pairOf(attachments, name)?.id ?? null
    const known = (await Promise.all(this.core.voices.list(entryId).map((v) => this.voice(v, textOf(v.fileName))))).filter((v) => v !== null)
    const late = this.store.late(entryId).map((v) => ({ ...v, transcript: textOf(v.name) }))
    const written = textOnly(attachments, [...known, ...late].map((v) => v.name))
    const voices = [...known, ...late, ...written].sort((a, b) => a.startedAt - b.startedAt)
    const shown = new Set(voices.map((v) => v.id))
    return { voices, marks: this.core.voices.marks(entryId).filter((m) => shown.has(m.voice)), body: this.core.voices.body(entryId) }
  }
  /** 소리를 지웠고 받아쓴 글도 없으면 null */
  private async voice(v: VoiceRow, transcript: string | null): Promise<Voice | null> {
    const one = { id: v.id, name: v.fileName, startedAt: v.startedAt, duration: v.duration, levels: v.levels, transcript }
    if (v.id === this.busy()) return { ...one, bytes: 0, url: null }
    const sound = this.core.voices.sound(v)
    if (v.attachmentId !== null && sound === null) return transcript === null ? null : { ...one, bytes: 0, url: null }
    const path = await this.store.file(v)
    const size = path === null ? null : await stat(path).then((s) => s.size, () => null)
    const url = size === null ? null : sound === null ? clipUrl(v.fileName) : (this.core.attachments.get(sound)?.url ?? null)
    return { ...one, bytes: size ?? 0, url, ...(url === null && { lost: true }) }
  }
  place(entryId: string, body: number, known: PlacedMark[], fresh: PlacedMark[]): OwnVoiceMark[] | null {
    if (!this.core.voices.place(entryId, body, known, fresh)) return null
    const marks = this.core.voices.marks(entryId)
    if (fresh.length) this.host.announce('voice:marks', { entryId, body, marks })
    return marks
  }
  async save(owner: BrowserWindow | null, id: string): Promise<VoiceSaved | null> {
    const row = this.row(id)
    const from = await this.store.file(row)
    if (from === null) throw new Error(tr(LOST))
    const title = this.core.entries.get(row.entryId)?.title.trim() || tr('회의 녹음')
    const at = new Date(row.startedAt)
    const two = (n: number): string => String(n).padStart(2, '0')
    const name = `${title} ${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}${two(at.getMinutes())}.m4a`
    const path = await this.saver.save(owner, { voice: row.id, from, name })
    if (path === null) return null
    this.saved.set(row.id, path)
    return { file: basename(path), folder: basename(dirname(path)) }
  }
  /** 화면이 보일 받아쓴 글. 없거나 읽지 못하면 null */
  text(id: string): Transcript | null {
    const row = this.core.voices.get(String(id))
    const own = row ? pairOf(this.core.attachments.list(row.entryId), row.fileName) : this.core.attachments.get(String(id))
    if (!own || !isTranscriptName(own.fileName)) return null
    const path = this.core.attachments.resolvePath(own.filePath, own.entryId)
    try {
      return path === null ? null : readTranscript(readFileSync(path, 'utf8'))
    } catch {
      return null
    }
  }
  toss(id: string, what: Tossed = 'sound'): void {
    const undos = this.aimed(String(id), what).map((x) => this.core.attachments.remove(x)).filter((u) => u !== null)
    if (undos.length) this.undos.set(String(id), [...(this.undos.get(String(id)) ?? []), undos])
  }
  /** 지울 첨부. 글만 있는 녹음은 id가 그 글의 첨부다 */
  private aimed(id: string, what: Tossed): string[] {
    const alone = this.core.voices.get(id) ? null : this.core.attachments.get(id)
    if (alone && isTranscriptName(alone.fileName)) return textsOf(this.core.attachments.list(alone.entryId), alone.fileName).map((a) => a.id)
    const row = this.row(id)
    const sound = what === 'text' ? null : this.core.voices.sound(row)
    const texts = what === 'sound' ? [] : textsOf(this.core.attachments.list(row.entryId), row.fileName).map((a) => a.id)
    const aimed = [...(sound === null ? [] : [sound]), ...texts]
    if (!aimed.length) throw new Error(tr(LOST))
    return aimed
  }
  untoss(id: string): void {
    const undos = this.undos.get(String(id))?.pop()
    if (!undos) throw new Error(tr('되돌릴 녹음이 없습니다. 첨부 휴지통에서 되살릴 수 있습니다.'))
    for (const undo of undos.toReversed()) this.core.attachments.undoRemove(undo)
  }
  async reveal(id: string): Promise<void> {
    const path = this.saved.get(String(id)) ?? (await this.store.file(this.row(id)))
    if (path === null) throw new Error(tr(LOST))
    this.host.showFile(path)
  }
  /** 기록이 없어져 media 폴더에 남긴 것 */
  async revealLeft(name: string): Promise<void> {
    if (!isVoiceName(String(name)) || !(await this.files.list('.m4a')).some((f) => f.name === name)) throw new Error(tr(LOST))
    this.host.showFile(this.files.path(name))
  }
}
