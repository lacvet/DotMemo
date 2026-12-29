/**
 * 끝내지 않은 절차 기록. 하나가 폴더 하나다: StepDrafts/<번호>/
 *   doc.json       단계의 차례, 글, 누른 자리. 임시 파일에 다 쓴 뒤 바꿔치기한다
 *   <그림>.png     찍은 그대로. 한 번 쓰면 고치지 않는다
 *   <그림>.small   목록에 보일 작은 그림
 *   <단계>.marks   얹은 주석
 *   made/          기록으로 만드는 동안 넘겨받은 그림
 * 가리기 전의 그림이 들어 있다. 기록을 만들었거나 사용자가 버릴 때만 지우고, 오래됐다고 저절로 지우지 않는다. 백업, 맞추기, 데이터 폴더 옮기기에 넣지 않는다
 */
import { randomUUID } from 'node:crypto'
import { readdirSync } from 'node:fs'
import { mkdir, readdir, readFile, rename, rm, rmdir, stat, statfs, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tr } from '../../shared/i18n'
import { isStepId, type StepDoc, stepDocOf, type StepsLeft } from '../../shared/tools/steps'

type Bytes = Uint8Array<ArrayBuffer>
const DOC = 'doc.json'
const MADE = 'made'
const PICTURE = '.png'
const SMALL = '.small'
const MARKS = '.marks'
/** 이만큼은 남겨 둔다. 디스크가 가득 차면 기록도 저장하지 못한다 */
const SPARE = 500 * 1024 * 1024
const isMissing = (e: unknown): boolean => (e as NodeJS.ErrnoException).code === 'ENOENT'
const orNull = async (file: string): Promise<Bytes | null> => {
  try {
    return new Uint8Array(await readFile(file))
  } catch (e) {
    if (isMissing(e)) return null
    throw e
  }
}
/** 다 쓴 뒤에 제자리에 놓는다. 쓰다가 꺼져도 앞의 것이 남는다 */
async function swap(file: string, data: Uint8Array | string): Promise<void> {
  await writeFile(`${file}.tmp`, data, { flush: true })
  await rename(`${file}.tmp`, file)
}

export class StepDrafts {
  /** 초안마다 앞의 쓰기가 끝난 뒤에 하나씩 쓴다 */
  private readonly tails = new Map<string, Promise<unknown>>()

  constructor(private dir: () => string) {}

  private folder(id: string): string {
    if (!isStepId(id)) throw new Error(tr('절차 기록의 번호가 맞지 않습니다.'))
    return join(this.dir(), id)
  }
  private file(id: string, name: string, kind: string): string {
    if (!isStepId(name)) throw new Error(tr('절차 기록의 번호가 맞지 않습니다.'))
    return join(this.folder(id), name + kind)
  }
  private queue<R>(id: string, work: () => Promise<R>): Promise<R> {
    const next = (this.tails.get(id) ?? Promise.resolve()).then(work)
    const tail = next.catch(() => {})
    this.tails.set(id, tail)
    void tail.then(() => { if (this.tails.get(id) === tail) this.tails.delete(id) })
    return next
  }
  /** 쓰던 것을 다 쓸 때까지 기다린다 */
  async rest(): Promise<void> {
    while (this.tails.size) await Promise.all(this.tails.values())
  }

  // ── 적기 ──
  async create(from: string | null, now = new Date()): Promise<StepDoc> {
    const doc: StepDoc = { v: 1, id: randomUUID(), title: '', made: now.toISOString(), from, steps: [] }
    await mkdir(this.folder(doc.id), { recursive: true })
    await this.write(doc)
    return doc
  }
  write(doc: StepDoc): Promise<void> {
    const text = JSON.stringify(doc)
    return this.queue(doc.id, () => swap(join(this.folder(doc.id), DOC), text))
  }
  /** 찍은 그림. 이것이 디스크에 다 적힌 뒤에 doc.json에 단계를 더한다 */
  putShot(id: string, shot: string, png: Uint8Array, small: Uint8Array): Promise<void> {
    const [full, thumb] = [this.file(id, shot, PICTURE), this.file(id, shot, SMALL)]
    return this.queue(id, async () => {
      const { bavail, bsize } = await statfs(this.folder(id))
      if (bavail * bsize < SPARE + png.byteLength) throw new Error(tr('디스크의 남은 공간이 모자랍니다.'))
      await writeFile(full, png, { flush: true, flag: 'wx' })
      await writeFile(thumb, small)
    })
  }
  /** 그 단계의 주석. null이면 지운다 */
  putMarks(id: string, step: string, marks: Uint8Array | null): Promise<void> {
    const file = this.file(id, step, MARKS)
    return this.queue(id, () => (marks ? swap(file, marks) : rm(file, { force: true, maxRetries: 3 })))
  }

  // ── 읽기 ──
  async read(id: string): Promise<StepDoc> {
    const doc = await this.load(id)
    if (!doc) throw new Error(tr('파일이 깨져 이어서 할 수 없습니다.'))
    return doc
  }
  private async load(id: string): Promise<StepDoc | null> {
    const all = await orNull(join(this.folder(id), DOC))
    if (!all) return null
    try {
      const doc = stepDocOf(JSON.parse(Buffer.from(all).toString('utf8')))
      return doc?.id === id ? doc : null
    } catch {
      return null
    }
  }
  async picture(id: string, shot: string): Promise<Bytes> {
    const got = await orNull(this.file(id, shot, PICTURE))
    if (!got) throw new Error(tr('찍은 그림을 찾지 못했습니다.'))
    return got
  }
  small = (id: string, shot: string): Promise<Bytes | null> => orNull(this.file(id, shot, SMALL))
  /** 최근 작업이 작은 그림을 뽑을 자리 */
  pictureAt = (id: string, shot: string): string => this.file(id, shot, PICTURE)
  marks = (id: string, step: string): Promise<Bytes | null> => orNull(this.file(id, step, MARKS))

  /** 새것부터. 읽기만 한다. 막 만든 초안은 비어 있으므로 여기서 지우지 않는다(sweep) */
  async list(): Promise<StepsLeft[]> {
    const names = await readdir(this.dir(), { withFileTypes: true }).catch((e: unknown) => {
      if (isMissing(e)) return []
      throw e
    })
    const out: StepsLeft[] = []
    for (const { name: id } of names.filter((x) => x.isDirectory() && isStepId(x.name))) {
      try {
        const one = await this.look(id)
        if (one) out.push(one)
      } catch (e) {
        console.error('끝내지 않은 절차를 읽지 못했습니다', e)
      }
    }
    return out.sort((a, b) => b.at.localeCompare(a.at))
  }
  /** 남길 것이 없으면 null */
  private async look(id: string): Promise<StepsLeft | null> {
    const dir = this.folder(id)
    let bytes = 0
    let at = 0
    let pictures = 0
    for (const f of await readdir(dir, { recursive: true, withFileTypes: true })) {
      if (!f.isFile()) continue
      const { size, mtimeMs } = await stat(join(f.parentPath, f.name))
      bytes += size
      at = Math.max(at, mtimeMs)
      if (f.name.endsWith(PICTURE)) pictures++
    }
    const doc = await this.load(id)
    const kept = doc ? doc.steps.length > 0 || !!doc.title : pictures > 0
    if (!kept) return null
    const { birthtimeMs } = await stat(dir)
    return {
      id, title: doc?.title ?? '', made: doc?.made ?? new Date(birthtimeMs).toISOString(), at: new Date(at).toISOString(), count: doc?.steps.length ?? pictures, pictures: doc ? doc.steps.filter((s) => s.shot).length : pictures, bytes,
      first: doc?.steps.find((s) => s.shot)?.shot?.id ?? null, broken: !doc
    }
  }

  // ── 기록으로 만들 그림 ──
  private madeFile(id: string, n: number, kind: string): string {
    if (!Number.isInteger(n) || n < 0 || n > 999) throw new Error(tr('절차 기록의 번호가 맞지 않습니다.'))
    return join(this.folder(id), MADE, `${n}${kind}`)
  }
  async putMade(id: string, n: number, png: Uint8Array, layers: Uint8Array | null): Promise<void> {
    await mkdir(join(this.folder(id), MADE), { recursive: true })
    await writeFile(this.madeFile(id, n, PICTURE), png)
    if (layers) await writeFile(this.madeFile(id, n, '.layers'), layers)
    else await rm(this.madeFile(id, n, '.layers'), { force: true })
  }
  async made(id: string, n: number): Promise<{ from: string; layers: Bytes | null }> {
    return { from: this.madeFile(id, n, PICTURE), layers: await orNull(this.madeFile(id, n, '.layers')) }
  }
  clearMade = (id: string): Promise<void> => rm(join(this.folder(id), MADE), { recursive: true, force: true, maxRetries: 3 })

  // ── 치우기 ──
  /** 단계에서 뺀 그림과 주석, 만들다 만 것을 지운다. 되돌릴 수 있는 동안에는 부르지 않는다. 처음 여는 때뿐이다 */
  async tidy(doc: StepDoc): Promise<void> {
    const keep = new Set([DOC, ...doc.steps.flatMap((s) => [`${s.id}${MARKS}`, ...(s.shot ? [s.shot.id + PICTURE, s.shot.id + SMALL] : [])])])
    await this.queue(doc.id, async () => {
      for (const f of await readdir(this.folder(doc.id), { withFileTypes: true })) {
        const ours = isStepId(f.name.slice(0, 36)) && [PICTURE, SMALL, MARKS, `${MARKS}.tmp`].includes(f.name.slice(36))
        if (f.isFile() && ours && !keep.has(f.name)) await rm(join(this.folder(doc.id), f.name), { force: true, maxRetries: 3 })
      }
      await this.clearMade(doc.id)
    })
  }
  /** 도구를 켤 때 한 번, 찍은 것도 제목도 없는 초안을 치운다. 부른 때 있던 것만 보므로 그 뒤에 만든 것은 두고 간다 */
  sweep(): Promise<void> {
    let names: string[]
    try {
      names = readdirSync(this.dir()).filter(isStepId)
    } catch (e) {
      if (!isMissing(e)) console.error('끝내지 않은 절차를 읽지 못했습니다', e)
      return Promise.resolve()
    }
    return Promise.all(names.map((id) => this.dropIfEmpty(id).catch((e: unknown) => console.error('빈 절차를 치우지 못했습니다', e)))).then(() => {})
  }
  /** 쓰던 것이 끝난 뒤에 비었는지 다시 보고, 비었을 때만 지운다 */
  dropIfEmpty(id: string): Promise<void> {
    const dir = this.folder(id)
    return this.queue(id, async () => {
      const left = await this.look(id).catch((e: unknown) => {
        if (isMissing(e)) return null
        throw e
      })
      if (!left) await this.erase(dir)
    })
  }
  /** 통째로 지운다. 그림부터 지우므로 도중에 실패하면 목록에 남아 다시 버릴 수 있다. 지우지 못하면 던진다: 가리기 전의 그림이 남았다는 뜻이다 */
  drop(id: string): Promise<void> {
    const dir = this.folder(id)
    return this.queue(id, () => this.erase(dir))
  }
  private async erase(dir: string): Promise<void> {
    const names = await readdir(dir).catch((e: unknown) => {
      if (isMissing(e)) return []
      throw e
    })
    for (const name of names.filter((n) => n !== DOC)) await rm(join(dir, name), { recursive: true, force: true, maxRetries: 3 })
    await rm(join(dir, DOC), { force: true, maxRetries: 3 })
    await rmdir(dir).catch((e: unknown) => { if (!isMissing(e)) throw e })
  }
}
