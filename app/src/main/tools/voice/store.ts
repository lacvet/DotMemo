/**
 * 녹음 파일을 어디에 둘지는 여기서만 정한다.
 * 녹음하는 동안에는 media 폴더에 쓰고, 끝나면 기록의 첨부로 옮긴다. 어느 단계에서 꺼져도 소리는 한 벌 넘게 남고, 다시 켜면 남은 단계부터 이어 간다.
 *   쓰는 중 → 시각을 넣어 옮겨 적은 것에 제 이름 → 표에 다 썼다고 적기 → 첨부 폴더로 복사 → 첨부와 표에 함께 적기 → media의 것 지우기
 */
import { rm, stat } from 'node:fs/promises'
import { basename } from 'node:path'
import { isVoiceName, type Voice, voiceTime } from '../../../shared/tools/voice'
import { readTag, writeTag } from '../../../shared/tools/voice-tag'
import { digest } from '../../../shared/voice-lines'
import type { Core } from '../../core'
import type { VoiceRow } from '../../repos/voice'
import { flushed, type MediaFile, type MediaFiles } from '../common/media-files'
import { readTagText } from './tag-file'

/** 시험이 이 자리에서 멈춘다 */
export type Step = 'named' | 'done' | 'copied' | 'flushed' | 'attached' | 'removed'
export interface Settled {
  id: string | null
  entryId: string | null
  duration: number
  where: 'note' | 'media'
  file: string | null
}
const PART = /^\.쓰는중-/
export const nameOf = (part: string): string => part.replace(PART, '')
/** 이보다 짧고 작은 채로 읽을 수 없으면 아무것도 녹음되지 않은 것이다. 말소리는 2초에 8KB쯤이다 */
const NOTHING = { long: 2000, bytes: 8 * 1024 }

export class VoiceStore {
  /** 태그가 없는 것으로 본 첨부. 기록을 열 때마다 다시 읽지 않는다 */
  private readonly plain = new Set<string>()
  /** 첨부로 옮기는 중인 녹음 */
  private readonly moving = new Map<string, Promise<Settled>>()

  constructor(private core: Core, private files: MediaFiles, private step: (s: Step) => void = () => {}) {}

  /** 소리 파일에 곁들일 시각과 숫자. 기록이 없어졌으면 null */
  tag(id: string, duration: number): string | null {
    const row = this.core.voices.get(id)
    const entry = row && this.core.entries.get(row.entryId)
    if (!entry) return null
    const marks = this.core.voices.marks(entry.id).filter((m) => m.voice === id)
    return writeTag({ startedAt: row.startedAt, duration, body: digest(entry.content), levels: row.levels ?? new Uint8Array(), marks })
  }
  /** 다 쓴 녹음에 제 이름이 붙었다. id: 기록이 없어졌으면 null · raw: 옮겨 적기 전의 것. 새것이 제자리에 있으므로 치운다 */
  async keep(id: string | null, name: string, raw: string | null, duration: number): Promise<Settled> {
    this.step('named')
    if (id !== null) this.core.voices.done(id, name, duration)
    this.step('done')
    if (raw) await this.files.abandon(raw)
    return id === null ? { id: null, entryId: null, duration, where: 'media', file: name } : this.settle(id, name, duration)
  }
  /** 옮겨 적지 못한 것을 그대로 둔다. 읽을 것이 없으면 치우고 null을 준다 */
  async keepRaw(id: string | null, raw: string, duration: number): Promise<Settled | null> {
    const row = id === null ? null : this.core.voices.get(id)
    // 기록이 없어졌으면 길이를 적어 둔 표도 없다. 파일의 크기까지 보고 정한다
    const few = !duration && (row?.duration ?? 0) < NOTHING.long && (await stat(this.files.path(raw))).size < NOTHING.bytes
    if (few) {
      await this.files.abandon(raw)
      if (row) this.core.voices.remove(row.id)
      return null
    }
    return this.keep(id, await this.files.rescue(raw), null, duration || (row?.duration ?? 0))
  }

  // ── 첨부로 ──
  private settle(id: string, name: string, duration: number): Promise<Settled> {
    const going = this.moving.get(id)
    if (going) return going
    const work = this.move(id, name, duration).finally(() => this.moving.delete(id))
    this.moving.set(id, work)
    return work
  }
  private async move(id: string, name: string, duration: number): Promise<Settled> {
    const { core } = this
    const row = core.voices.get(id)
    const left: Settled = { id: row && id, entryId: row?.entryId ?? null, duration, where: 'media', file: name }
    // 기록을 여는 일과 되살리는 일이 겹쳤다. 먼저 한 쪽이 옮겼다
    if (row && row.attachmentId !== null && core.voices.sound(row) !== null) return { ...left, where: 'note', file: null }
    // 휴지통에 있는 기록이면 되살린 뒤에 붙인다. 영구 삭제하면 첨부까지 지워지기 때문이다
    if (!row || !core.entries.get(row.entryId) || core.entries.get(row.entryId)!.deletedAt) return left
    let safe = false
    const made = await core.attachments.bring(row.entryId, this.files.path(name), async (to) => {
      this.step('copied')
      safe = await flushed(to)
      this.step('flushed')
    }, (a) => core.voices.attach(id, a.id, a.fileName)).catch((e: unknown) => {
      // 복사하는 사이에 기록이 지워졌다. 소리는 media에 그대로 있다
      if (core.entries.get(row.entryId)) throw e
      return null
    })
    if (!made) return { ...left, id: null, entryId: null }
    this.step('attached')
    // 디스크에 다 내렸는지 모르면 둘 다 둔다
    if (safe) await this.files.remove(name)
    this.step('removed')
    return { id, entryId: row.entryId, duration, where: 'note', file: null }
  }

  // ── 다시 켰을 때 ──
  /** 끝맺지 못한 것을 이어서 한다. left: 옮겨 적어야 하는 것. 화면이 한다. busy: 지금 녹음하는 것은 건드리지 않는다 */
  async recover(busy: string | null = null): Promise<{ left: { raw: string; id: string | null }[]; settled: Settled[] }> {
    const { voices } = this.core
    const rows = voices.open().filter((v) => v.id !== busy)
    const whole = new Map((await this.whole()).map((f) => [f.name, f]))
    const left: { raw: string; id: string | null }[] = []
    for (const f of await this.files.unfinished('.m4a')) {
      const name = nameOf(f.name)
      const row = rows.find((v) => v.fileName === name) ?? null
      // 옮겨 적은 것이 제 이름으로 있으면 다 옮긴 것이다. 이름은 디스크에 다 내린 뒤에 붙는다
      if (whole.has(name) || (row && this.attached(row))) await this.files.abandon(f.name)
      else left.push({ raw: f.name, id: row?.id ?? null })
    }
    const settled: Settled[] = []
    for (const row of rows) {
      if (left.some((x) => x.id === row.id)) continue
      const at = this.attached(row)
      if (whole.has(row.fileName)) settled.push(await this.keep(row.id, row.fileName, null, row.duration))
      else if (at) {
        voices.done(row.id, at.fileName, row.duration)
        voices.attach(row.id, at.id, at.fileName)
      } else if (!row.duration) voices.remove(row.id)
      // 소리 파일을 누가 지웠다. 적어 둔 시각은 남긴다
      else voices.done(row.id, row.fileName, row.duration)
    }
    for (const f of await this.whole()) await this.spare(f)
    return { left, settled }
  }
  /** 첨부에 적은 뒤, 치우기 전에 꺼졌다. 첨부에 똑같은 것이 온전히 있을 때만 치운다 */
  private async spare(f: MediaFile): Promise<void> {
    for (const row of this.core.voices.named(f.name)) {
      const at = row.attachmentId === null ? null : await this.file(row)
      if (at && (await stat(at).catch(() => null))?.size === f.bytes && (await flushed(at))) return this.files.remove(f.name)
    }
  }
  private attached(v: VoiceRow): { id: string; fileName: string } | null {
    return this.core.attachments.list(v.entryId).find((a) => a.fileName === v.fileName && a.url) ?? null
  }
  /** media에 제 이름으로 남아 있는 녹음 */
  private whole = async (): Promise<MediaFile[]> => (await this.files.list('.m4a')).filter((f) => isVoiceName(f.name))

  // ── 기록을 열 때 ──
  /** 표에 없는 소리 첨부가 있으면 그 파일에 적힌 시각으로 채운다. 휴지통에서 되살린 기록이면 남겨 둔 소리를 붙인다 */
  async fill(entryId: string, busy: string | null = null): Promise<void> {
    const { voices, attachments } = this.core
    const rows = voices.list(entryId)
    const waiting = rows.filter((v) => v.id !== busy && v.state === 'done' && v.attachmentId === null)
    if (waiting.length && !this.core.entries.get(entryId)?.deletedAt) {
      const whole = new Set((await this.whole()).map((f) => f.name))
      for (const v of waiting) if (whole.has(v.fileName)) await this.settle(v.id, v.fileName, v.duration)
    }
    for (const a of attachments.list(entryId)) {
      if (!isVoiceName(a.fileName) || this.plain.has(a.id) || voices.knows(entryId, a)) continue
      const file = attachments.resolvePath(a.filePath, entryId)
      // 맞추기에서 파일이 아직 오지 않았다. 다음에 열 때 다시 본다
      if (!file) continue
      const tag = readTag(await readTagText(file).catch(() => null))
      if (!tag) this.plain.add(a.id)
      else voices.adopt({ entryId, attachmentId: a.id, fileName: a.fileName, startedAt: tag.startedAt, duration: tag.duration, levels: tag.levels }, tag.body, tag.marks)
    }
  }
  /** 첨부는 적혀 있는데 소리 파일이 아직 오지 않은 녹음. 파일이 와야 표에 적는다(fill) */
  late(entryId: string): Voice[] {
    return this.core.attachments.list(entryId).filter((a) => a.url === null && isVoiceName(a.fileName) && !this.core.voices.knows(entryId, a))
      .map((a) => ({ id: a.id, name: a.fileName, startedAt: voiceTime(a.fileName), duration: 0, bytes: 0, url: null, levels: null, transcript: null }))
  }
  /** 이 녹음의 소리 파일. 없으면 null */
  async file(v: VoiceRow): Promise<string | null> {
    const id = this.core.voices.sound(v)
    const a = id === null ? null : this.core.attachments.get(id)
    if (a) return this.core.attachments.resolvePath(a.filePath, a.entryId)
    if (v.attachmentId !== null) return null
    const path = this.files.path(v.fileName)
    return (await stat(path).catch(() => null)) ? path : null
  }
  /** 저장하려고 잠시 만든 파일을 치운다 */
  tidy = (path: string): Promise<void> => (basename(path).startsWith('.만드는중-') ? rm(path, { force: true }) : Promise.resolve())
}
