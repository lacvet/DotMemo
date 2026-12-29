/**
 * 모은 것의 파일과 지우기. <날짜>.clips는 그날 것을 하나씩 덧붙이고, pins.clips는 고정한 것, <번호>.pic은 그림이다. 모두 암호로 적는다.
 * 열쇠를 못 쓰거나 기간이 '앱을 끌 때까지'면 파일을 만들지 않고 메모리에만 둔다. 백업, 맞추기, 데이터 폴더 옮기기에 넣지 않는다
 */
import { createHash, randomUUID } from 'node:crypto'
import { appendFile, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { readMark } from './mark'
import { type Clip, CLIP_LIMITS, type ClipPeriod, DEFAULT_PERIOD, type NewClip, type Picture } from '../../../shared/tools/clips'
import { decode, fileOf, later, namesIn, OURS, overdue, pastDay, picName, PINS, readRecords, RECORDS, sized } from './records'
import { KEY_FILE, type KeyGuard, Vault } from './vault'

export interface StoreOptions {
  dir: () => string
  guard: KeyGuard
  now: () => number
  newId?: () => string
  /** 그림 모두의 바이트 한도 */
  imageBytes?: number
  /** 이 컴퓨터의 표시와 같아야 하는 설정의 번호 */
  mark?: () => string | undefined
}
/** 'shut'은 모아 둔 것이 있는데 열지 못한 것이다. 파일은 그대로 두고 메모리에만 모은다 */
export type OpenProblem = 'unavailable' | 'lost' | 'shut'

export class ClipStore {
  /** 새것부터 */
  private items: Clip[] = []
  /** 파일을 만들지 않는 동안의 그림 */
  private readonly pictures = new Map<string, Picture>()
  private vault: Vault | null = null
  private period: ClipPeriod = DEFAULT_PERIOD
  private usable = false
  private unopened = false
  /** 연 때의 표시가 설정과 달랐다. 'off'는 지우다 만 것이다. 이때는 아무 파일도 읽거나 지우지 않는다 */
  stranger: 'off' | 'other' | null = null
  /** 잠겨 읽은 것과 열쇠를 버렸다. 이때는 아무것도 적지 않는다. 적으면 새 열쇠가 있던 것을 덮는다 */
  private closed = false
  private tail: Promise<unknown> = Promise.resolve()
  /** 적지 못해 메모리와 어긋났거나 끝이 잘렸을 수 있는 파일. 덧붙이지 않고 통째로 다시 적는다 */
  private readonly torn = new Set<string>()
  /** 지워야 하는데 아직 남았을 수 있는 그림 파일 */
  private readonly junk = new Set<string>()
  /** 지웠는데 어느 파일에 아직 남았을 수 있는 것. 그 사이에 다시 읽어도 살리지 않는다 */
  private readonly erased = new Set<string>()

  constructor(private readonly o: StoreOptions) {}

  /** 파일로 남기는지 */
  get files(): boolean { return this.usable && this.period !== 'quit' }
  /** 모아 둔 것을 열지 못했다. retry로 다시 열거나 reset으로 비운다 */
  get shut(): boolean { return this.unopened }
  list(): Clip[] { return this.items.map((c) => ({ ...c })) }

  /** 하던 것을 마저 적을 때까지 */
  async idle(): Promise<void> { await this.tail }
  /** 끝내기 전에 한 번 더 맞춘다. 막혀 있어도 던지지 않는다 */
  settle(): Promise<void> { return this.run(async () => {}) }
  /**
   * 잠글 때. 파일에 있는 것은 메모리에 푼 글과 열쇠를 버리고 true를 돌려준다. 풀면 open으로 다시 읽는다.
   * 파일 없이 메모리에만 있는 것은 버리면 되살릴 수 없어 두고 false를 돌려준다
   */
  close(): Promise<boolean> {
    return this.run(async () => {
      if (!this.files) return false
      this.closed = true
      this.items = []
      this.vault = null
      return true
    })
  }
  /** 하나씩 한다. 일하기 전에 지난번에 맞추지 못한 것을 먼저 맞춘다 */
  private run<R>(work: () => Promise<R>): Promise<R> {
    const next = this.tail.then(async () => {
      await this.mend()
      return work()
    })
    this.tail = next.catch(() => {})
    return next
  }
  /** 메모리와 어긋난 파일을 다시 맞춘다. 하나가 막혀도 나머지는 한다. 처음 걸린 까닭을 돌려준다 */
  private async mend(): Promise<unknown> {
    // 잠겼거나 열지 못한 동안의 메모리로는 파일을 고치지 않는다
    if (!this.files || this.closed || this.unopened) return undefined
    let failed: unknown
    const note = (e: unknown): void => { failed ??= e }
    for (const name of [...this.torn]) await this.rewrite(name).catch(note)
    for (const name of [...this.junk]) await rm(this.path(name), { force: true }).then(() => { this.junk.delete(name) }, note)
    if (!this.torn.size) this.erased.clear()
    return failed
  }
  private path(name: string): string { return join(this.o.dir(), name) }
  /** 우리가 만든 것이 남았는지. 폴더를 읽지 못하면 남았다고 본다 */
  left(): Promise<boolean> {
    return namesIn(this.o.dir()).then((found) => found.some((n) => OURS.test(n)), () => true)
  }
  /** 모은 것이 파일로 남아 있다. 열쇠만 있는 것은 아니다. 읽지 못하면 있다고 본다 */
  holds(): Promise<boolean> {
    return namesIn(this.o.dir()).then((found) => found.some((n) => OURS.test(n) && !n.startsWith(KEY_FILE)), () => true)
  }
  /** 열쇠부터 지운다. 파일 조각이 남아도 읽을 수 없다 */
  private async wipe(): Promise<void> {
    // 열쇠 파일을 지우지 못하면 열쇠를 그대로 쓴다
    await rm(this.path(KEY_FILE), { force: true })
    this.vault = null
    for (const name of await namesIn(this.o.dir())) if (OURS.test(name)) await rm(this.path(name), { force: true })
    this.torn.clear()
    this.junk.clear()
    this.erased.clear()
  }
  /** 버리는 것을 적어 둔다. 파일에서 빼지 못해도 다음에 다시 한다 */
  private forsake(out: readonly Clip[]): void {
    for (const c of out) {
      this.pictures.delete(c.id)
      if (!this.files) continue
      this.erased.add(c.id)
      this.torn.add(fileOf(c))
      if (c.picture) this.junk.add(picName(c.id)).add(`${picName(c.id)}.tmp`)
    }
  }

  open(period: ClipPeriod): Promise<{ problem?: OpenProblem }> {
    return this.run(async () => {
      this.period = period
      this.closed = false
      this.unopened = false
      this.usable = false
      this.items = []
      this.pictures.clear()
      return this.attempt()
    })
  }
  /** 여는 길은 모두 여기를 거친다. 표시를 먼저 견준 뒤에야 파일에 손댄다 */
  private async attempt(): Promise<{ problem?: OpenProblem }> {
    if (!(await this.own())) return { problem: 'shut' }
    if (this.period !== 'quit') return this.unlock()
    await this.wipe().catch(later)
    this.unopened = false
    return {}
  }
  /** 이 폴더가 지금 설정의 것인지. 표시를 읽지 못해도 아니라고 한다 */
  private async own(): Promise<boolean> {
    this.stranger = null
    let mark: string | null | undefined
    try {
      mark = await readMark(this.o.dir())
    } catch (e) {
      later(e)
    }
    const want = this.o.mark?.()
    if (mark !== undefined && want !== undefined && mark !== want) this.stranger = mark === 'off' ? 'off' : 'other'
    const yes = mark !== undefined && !this.stranger
    if (!yes) this.unopened = true
    return yes
  }
  /** 있던 것을 연다. 열지 못하면 아무 파일도 건드리지 않는다 */
  private async unlock(): Promise<{ problem?: OpenProblem }> {
    // 보안 프로그램이 잠깐 잠근 파일이 하나라도 있으면 아무것도 건드리지 않는다. 일부만 읽고 다시 적으면 나머지를 잃는다
    let found: string[]
    let records: Map<string, Buffer>
    try {
      found = await namesIn(this.o.dir())
      records = await readRecords(this.o.dir(), found)
    } catch (e) {
      later(e)
      this.unopened = true
      return { problem: 'shut' }
    }
    const usable = await this.o.guard.available().catch(() => false)
    const vault = usable ? await Vault.read(this.o.dir(), this.o.guard) : 'shut'
    if (vault === 'shut') {
      this.unopened = found.includes(KEY_FILE)
      return { problem: this.unopened ? 'shut' : 'unavailable' }
    }
    this.usable = true
    this.unopened = false
    if (vault !== 'none') {
      this.vault = vault
      await this.load(vault, found, records)
      await this.trim().catch(later)
      return {}
    }
    // 열쇠가 없으면 남은 파일은 풀 수 없다
    const lost = found.some((n) => RECORDS.test(n))
    await this.wipe()
    try {
      this.vault = await Vault.create(this.o.dir(), this.o.guard)
    } catch {
      this.usable = false
      return { problem: 'unavailable' }
    }
    return lost ? { problem: 'lost' } : {}
  }
  /** 열지 못한 동안 메모리에 모은 것을 파일에 적는다. 새것부터인 차례를 지킨다. 먼저 모두 목록에 두어 적다가 실패해도 사라지지 않는다 */
  private async adopt(held: readonly Clip[], pictures: ReadonlyMap<string, Picture>): Promise<void> {
    for (const [id, picture] of pictures) this.pictures.set(id, picture)
    this.items = [...held, ...this.items].sort((a, b) => b.at - a.at)
    try {
      for (const clip of [...held].reverse()) {
        const picture = this.pictures.get(clip.id)
        if (picture) await this.keepPicture(clip.id, picture)
        await this.append(clip)
      }
    } catch (e) {
      // 적지 못한 것은 그 파일을 다음에 통째로 다시 적을 때 함께 적는다
      for (const clip of held) this.torn.add(fileOf(clip))
      throw e
    }
    await this.trim()
  }
  /** 그사이 메모리에 모은 것을 떼어 두고 다시 연 뒤 합친다. 열리면 true. 어디에서 실패해도 모은 것은 목록에 남는다 */
  private async carry(open: () => Promise<unknown>): Promise<boolean> {
    const held = this.items
    const pictures = new Map(this.pictures)
    const back = (): void => {
      this.items = held
      for (const [id, picture] of pictures) this.pictures.set(id, picture)
    }
    this.items = []
    this.pictures.clear()
    try {
      await open()
    } catch (e) {
      // 열지 못한 때로 되돌린다. 있던 파일은 다음에 다시 읽는다
      this.vault = null
      this.usable = false
      this.unopened = true
      back()
      throw e
    }
    if (!this.files) {
      back()
      return false
    }
    await this.adopt(held, pictures)
    return true
  }
  /** 열지 못한 것을 다시 연다. 열리면 그사이 모은 것을 합치고 true */
  retry(): Promise<boolean> {
    return this.run(async () => !this.unopened || this.carry(() => this.attempt()))
  }
  /** 열지 못한 것을 사용자가 버린다. 그사이 메모리에 모은 것은 새 열쇠로 적는다 */
  reset(): Promise<void> {
    return this.run(async () => {
      // 남의 것이거나 지우다 만 것이면 여기서 비우지 않는다
      if (!this.unopened || !(await this.own())) return
      await this.carry(async () => {
        await this.wipe()
        await this.attempt()
      })
    })
  }

  /** 읽은 것을 풀고, 잘리거나 깨진 것은 버리고 다시 적는다. 짝이 없는 그림과 임시 파일을 지운다 */
  private async load(vault: Vault, names: readonly string[], records: ReadonlyMap<string, Buffer>): Promise<void> {
    const { found, broken } = decode(vault, records)
    for (const id of this.erased) {
      const clip = found.get(id)
      if (!clip) continue
      found.delete(id)
      broken.add(fileOf(clip))
    }
    const pics = new Set(names.filter((n) => n.endsWith('.pic')))
    for (const clip of found.values()) {
      if (clip.kind === 'image' && !pics.has(picName(clip.id))) {
        found.delete(clip.id)
        broken.add(fileOf(clip))
      }
    }
    // 파일에는 오래된 것부터 적혀 있다. 시각이 같으면 뒤의 것이 새것이다
    this.items = [...found.values()].reverse().sort((a, b) => b.at - a.at)
    for (const name of broken) await this.rewrite(name).catch(later)
    for (const name of names) {
      const orphan = name.endsWith('.pic') && !found.has(name.slice(0, -4))
      if (orphan || (name.endsWith('.tmp') && OURS.test(name))) await rm(this.path(name), { force: true }).catch(later)
    }
  }

  private async keyed(): Promise<Vault> {
    this.vault ??= await Vault.create(this.o.dir(), this.o.guard)
    return this.vault
  }
  private async record(clip: Clip, name: string): Promise<Buffer> {
    return sized((await this.keyed()).seal(Buffer.from(JSON.stringify(clip)), name))
  }
  private async append(clip: Clip): Promise<void> {
    if (!this.files) return
    const name = fileOf(clip)
    if (this.torn.has(name)) return this.rewrite(name)
    const data = await this.record(clip, name)
    try {
      await appendFile(this.path(name), data, { flush: true })
    } catch (e) {
      this.torn.add(name)
      throw e
    }
  }
  /** 그 파일에 담을 것을 다시 적어 바꿔치기한다. 담을 것이 없으면 지운다 */
  private async rewrite(name: string): Promise<void> {
    if (!this.files) return
    // 다시 적지 못하면 잘린 끝이 남았을 수 있다. 다음에도 덧붙이지 않고 통째로 적는다
    this.torn.add(name)
    const own = this.items.filter((c) => fileOf(c) === name).reverse()
    // 앞서 적지 못해 메모리에 남은 그림이 있으면 먼저 적는다
    for (const clip of own) {
      const waiting = this.pictures.get(clip.id)
      if (waiting) await this.keepPicture(clip.id, waiting)
    }
    if (own.length) {
      const records: Buffer[] = []
      for (const clip of own) records.push(await this.record(clip, name))
      await writeFile(this.path(`${name}.tmp`), Buffer.concat(records), { flush: true })
      await rename(this.path(`${name}.tmp`), this.path(name))
    } else {
      await rm(this.path(name), { force: true })
      await rm(this.path(`${name}.tmp`), { force: true })
    }
    this.torn.delete(name)
  }
  private async keepPicture(id: string, picture: Picture): Promise<void> {
    if (!this.files) {
      this.pictures.set(id, picture)
      return
    }
    const vault = await this.keyed()
    const body = Buffer.concat([sized(Buffer.from(picture.png)), picture.thumb])
    await writeFile(this.path(`${picName(id)}.tmp`), vault.seal(body, picName(id)), { flush: true })
    await rename(this.path(`${picName(id)}.tmp`), this.path(picName(id)))
    this.pictures.delete(id)
  }
  private async readPicture(clip: Clip): Promise<Picture | undefined> {
    const kept = this.pictures.get(clip.id)
    if (kept || !this.vault || !clip.picture) return kept
    try {
      const body = this.vault.open(await readFile(this.path(picName(clip.id))), picName(clip.id))
      const end = 4 + body.readUInt32LE(0)
      return { png: new Uint8Array(body.subarray(4, end)), thumb: new Uint8Array(body.subarray(end)), width: clip.picture.width, height: clip.picture.height }
    } catch {
      return undefined
    }
  }
  picture(id: string): Promise<Picture | undefined> {
    return this.run(async () => {
      const clip = this.items.find((c) => c.id === id)
      return clip ? this.readPicture(clip) : undefined
    })
  }

  /** 이때보다 앞서 복사한 것은 기간이 지났다. 고른 날수에 24시간을 곱한다 */
  private cutoff(period: ClipPeriod): number {
    return period === 'quit' ? 0 : this.o.now() - Number(period) * 86_400_000
  }
  /** 모은 수와 고정한 수, 글과 그림의 크기 */
  usage(): { count: number; pins: number; bytes: number } {
    const bytes = this.items.reduce((n, c) => n + Buffer.byteLength(c.text) + Buffer.byteLength(c.html ?? '') + (c.picture?.bytes ?? 0), 0)
    return { count: this.items.length, pins: this.items.filter((c) => c.pinned).length, bytes }
  }
  /** 기간을 그렇게 바꾸면 바로 지워질 수 */
  expiring(period: ClipPeriod): number {
    const cutoff = this.cutoff(period)
    return this.items.filter((c) => !c.pinned && c.at < cutoff).length
  }
  /** 기간, 개수, 그림의 합계를 넘은 것을 지운다 */
  private async trim(): Promise<void> {
    await this.drop(overdue(this.items, this.cutoff(this.period), this.o.imageBytes ?? CLIP_LIMITS.images))
  }
  private async drop(ids: ReadonlySet<string>): Promise<void> {
    const out = this.items.filter((c) => ids.has(c.id))
    if (!out.length) return
    this.items = this.items.filter((c) => !ids.has(c.id))
    this.forsake(out)
    const failed = await this.mend()
    if (failed) throw failed
  }

  /**
   * 열쇠 없이 기간 지키기: 그날이 다 지난 날짜 파일을 이름만 보고 지운다. 막혔거나 열지 못해 읽지 않는 동안에도 지킨다.
   * 고정한 것(pins)과 그림은 열어야 가를 수 있어 둔다. 남은 그림은 다음에 열 때 지운다
   */
  sweep(period: ClipPeriod): Promise<void> {
    return this.run(async () => {
      const cutoff = this.cutoff(period)
      for (const name of await namesIn(this.o.dir())) {
        if (pastDay(name, cutoff)) await rm(this.path(name), { force: true }).catch(later)
      }
    })
  }

  /** 새것을 넣는다. 바로 앞의 것과 같으면 시각만 새로 고친다 */
  add(clip: NewClip, picture?: Picture): Promise<Clip | undefined> {
    return this.run(async () => {
      if (this.closed) return undefined
      const at = this.o.now()
      const hash = picture && createHash('sha256').update(picture.png).digest('hex')
      const last = this.items[0]
      let added: Clip
      if (last && last.kind === clip.kind && last.text === clip.text && last.html === clip.html && last.picture?.hash === hash) {
        const from = fileOf(last)
        const before = last.at
        last.at = at
        // 날짜가 바뀌면 새 파일에 먼저 적는다. 그사이 꺼져도 남는다. 적지 못하면 옛 시각으로 둔다
        if (fileOf(last) !== from) await this.append(last).catch((e: unknown) => { last.at = before; throw e })
        await this.rewrite(from)
        added = last
      } else {
        added = { id: (this.o.newId ?? randomUUID)(), at, kind: clip.kind, text: clip.text }
        if (clip.html) added.html = clip.html
        if (clip.masked) added.masked = true
        if (picture) {
          added.picture = { width: picture.width, height: picture.height, bytes: picture.png.length + picture.thumb.length, hash: hash! }
          // 그림을 먼저 적는다. 기록만 남고 그림이 없는 일이 없게 한다
          await this.keepPicture(added.id, picture)
        }
        this.items.unshift(added)
        await this.append(added)
      }
      await this.trim()
      return this.items.includes(added) ? { ...added } : undefined
    })
  }
  /** 앞서 복사한 것을 그 시각의 자리에 넣는다. 비밀번호로 보였던 것을 남길 때다 */
  insert(clip: NewClip, at: number): Promise<void> {
    return this.run(async () => {
      if (this.closed) return
      const added: Clip = { id: (this.o.newId ?? randomUUID)(), at, kind: clip.kind, text: clip.text }
      if (clip.masked) added.masked = true
      this.items = [added, ...this.items].sort((a, b) => b.at - a.at)
      await this.append(added)
      await this.trim()
    })
  }
  /** 기간이 지난 것을 지운다. 앱을 켠 뒤와 한 시간마다 부른다 */
  expire(): Promise<void> { return this.run(() => this.trim()) }
  remove(ids: readonly string[]): Promise<void> { return this.run(() => this.drop(new Set(ids))) }
  /** 그때부터 복사한 것. 고정한 것은 건드리지 않는다 */
  removeSince(at: number): Promise<void> {
    return this.run(() => this.drop(new Set(this.items.filter((c) => !c.pinned && c.at >= at).map((c) => c.id))))
  }
  /** 고정한 것까지 모두 지운다. 끄기와 회사 정책도 이것이다 */
  clear(): Promise<void> {
    return this.run(async () => {
      this.closed = false
      this.unopened = false
      this.stranger = null
      this.forsake(this.items)
      this.items = []
      this.pictures.clear()
      await this.wipe()
    })
  }
  /** 고정이 가득 차면 false */
  pin(id: string, on: boolean, name?: string): Promise<boolean> {
    return this.run(async () => {
      const clip = this.items.find((c) => c.id === id)
      if (!clip || (on && !clip.pinned && this.items.filter((c) => c.pinned).length >= CLIP_LIMITS.pins)) return false
      const from = fileOf(clip)
      // 옮기기 전에, 있던 곳에 적혀 있게 한다
      if (this.torn.has(from)) await this.rewrite(from)
      const { pinned, name: was } = clip
      const mark = (keep: boolean | undefined, label: string | undefined): void => {
        if (keep) clip.pinned = true
        else delete clip.pinned
        if (label) clip.name = label
        else delete clip.name
      }
      mark(on, on ? (name ?? was) : undefined)
      const to = fileOf(clip)
      try {
        // 옮길 곳에 먼저 적는다
        await this.rewrite(to)
        if (from !== to) await this.rewrite(from)
      } catch (e) {
        mark(pinned, was)
        // 새로 적은 쪽에 남은 것은 다음에 뺀다
        this.torn.add(to)
        throw e
      }
      return true
    })
  }
  /** '앱을 끌 때까지'에서 벗어날 때 메모리의 것을 모두 적는다 */
  private async writeAll(): Promise<void> {
    // '앱을 끌 때까지'로 열면 암호를 묻지 않았다
    this.usable = await this.o.guard.available().catch(() => false)
    if (!this.files) return
    // 그사이 지우지 못하고 남은 것이 섞이지 않게 비우고 적는다
    await this.wipe()
    for (const [id, picture] of this.pictures) await this.keepPicture(id, picture)
    for (const name of new Set(this.items.map(fileOf))) await this.rewrite(name)
  }
  setPeriod(period: ClipPeriod): Promise<void> {
    return this.run(async () => {
      const before = this.period
      if (period === 'quit' && this.files) {
        for (const c of this.items) {
          const picture = c.picture && (await this.readPicture(c))
          if (picture) this.pictures.set(c.id, picture)
        }
      }
      this.period = period
      const held = new Map(this.pictures)
      try {
        if (period === 'quit') {
          await this.wipe()
          // 지웠으니 열지 못한 것도 없다
          this.unopened = false
          return
        }
        if (before === 'quit') await this.writeAll()
      } catch (e) {
        this.period = before
        // '끌 때까지'였으면 적다 만 그림을 메모리에 돌려놓고, 아니었으면 지우다 만 것을 다시 적는다
        if (before === 'quit') for (const [id, picture] of held) this.pictures.set(id, picture)
        else for (const c of this.items) this.torn.add(fileOf(c))
        throw e
      }
      // 줄인 기간은 그대로 두고, 지우지 못한 것은 다음에 마저 지운다
      await this.trim().catch(later)
    })
  }
}
