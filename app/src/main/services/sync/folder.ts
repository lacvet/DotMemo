/**
 * 컴퓨터들이 함께 보는 폴더. 동기화 프로그램(Synology Drive 등)이나 NAS, USB가 파일을 옮긴다.
 *
 *   snotion-sync.json                    이 폴더의 표시
 *   devices/<컴퓨터>/head.json           지금 유효한 묶음 번호
 *   devices/<컴퓨터>/items/<번호>.json.gz  바뀐 항목 묶음
 *   devices/<컴퓨터>/files/<앞 2자>/<sha256>  첨부 파일
 *
 * 각 컴퓨터는 자기 폴더에만 쓴다. 같은 파일을 둘이 고치는 일이 없어 동기화 프로그램의 충돌 파일이 생기지 않는다.
 * 묶음은 한 번 쓰면 바꾸지 않고, 덜 도착한 파일은 압축 검사에서 걸러져 다음에 다시 읽는다.
 */
import { createHash, randomUUID } from 'node:crypto'
import { constants, createReadStream, createWriteStream } from 'node:fs'
import { access, copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { promisify } from 'node:util'
import { gunzip, gzip } from 'node:zlib'
import { moveFile, sha256File } from '../data/files'
import { compare, type Fields, type Version } from './merge'
import { KINDS, type Kind } from './store'
import { tr, trLater } from '../../../shared/i18n'

const FORMAT = 1
const MARK = 'snotion-sync.json'
const ROOT_NAME = 'SNotion-Sync'
const DEVICE = /^[0-9a-f]{12}$/
const SHA = /^[0-9a-f]{64}$/
const pack = promisify(gzip)
const unpack = promisify(gunzip)

export interface Wire {
  kind: Kind
  id: string
  version: Version
  /** 지운 항목은 null */
  fields: Fields | null
  content?: string
  at: string
  created?: string
  updated?: string
  /** 이 컴퓨터가 고치기 전에 다른 컴퓨터와 같았던 내용. content가 없으면 위의 content와 같다 */
  base?: { version: Version; fields: Fields | null; content?: string }
}
/** 같은 항목의 여러 판 가운데 다른 판에 밀려나지 않은 것만 남긴다 */
export class Latest<T extends Pick<Wire, 'kind' | 'id' | 'version'>> {
  private readonly map = new Map<string, T[]>()
  /** 같거나 더 새 판이 이미 있으면 false */
  add(w: T): boolean {
    const key = `${w.kind}\n${w.id}`
    const have = this.map.get(key) ?? []
    if (have.some((x) => ['newer', 'same'].includes(compare(x.version, w.version)))) return false
    this.map.set(key, [...have.filter((x) => compare(x.version, w.version) !== 'older'), w])
    return true
  }
  all(): T[] {
    return [...this.map.values()].flat()
  }
}
export interface Head {
  format: number
  name: string
  platform: string
  live: number[]
  at: string
  /** 아는 값의 세대(items.ts의 KNOWS). 5.5까지는 적지 않았다 */
  knows: number
}
export interface Peer { device: string; head: Head }

const exists = (p: string): Promise<boolean> => access(p).then(() => true, () => false)
const readJson = async <R>(p: string): Promise<R | null> => {
  try {
    return JSON.parse(await readFile(p, 'utf8')) as R
  } catch {
    return null // 없거나 아직 덜 도착했다
  }
}
/** 다른 컴퓨터가 덜 쓰인 파일을 보지 않게 이름을 바꿔 내놓는다 */
async function put(file: string, data: string | Uint8Array): Promise<void> {
  await writeFile(`${file}.tmp`, data)
  await moveFile(`${file}.tmp`, file)
}
const TOO_NEW = trLater('다른 컴퓨터의 DotMemo가 더 새 버전입니다. 이 컴퓨터의 앱도 업데이트하세요.')

/** 고른 폴더에서 동기화에 쓸 위치. 이미 쓰던 폴더면 그대로, 아니면 안에 새로 만든다 */
export async function locate(picked: string): Promise<{ root: string; exists: boolean }> {
  for (const root of [picked, join(picked, ROOT_NAME)]) if (await exists(join(root, MARK))) return { root, exists: true }
  return { root: basename(picked) === ROOT_NAME ? picked : join(picked, ROOT_NAME), exists: false }
}

export class SyncFolder {
  private readonly own: string
  constructor(readonly root: string, readonly device: string) {
    this.own = join(root, 'devices', device)
  }

  /** 폴더를 처음 쓸 때만 표시를 만든다. 이미 있으면 그 표시를 돌려준다 */
  async create(): Promise<string> {
    const found = await readJson<{ format: number; id: string }>(join(this.root, MARK))
    if (found) {
      if (found.format > FORMAT) throw new Error(tr(TOO_NEW))
      return found.id
    }
    const id = randomUUID()
    await mkdir(this.root, { recursive: true })
    await put(join(this.root, MARK), JSON.stringify({ format: FORMAT, id }))
    return id
  }
  async mark(): Promise<string | null> {
    return (await readJson<{ id: string }>(join(this.root, MARK)))?.id ?? null
  }
  /** 폴더가 연결되어 있는지. NAS가 끊긴 자리에 새 폴더를 만들지 않도록 표시가 있을 때만 쓴다 */
  async check(id: string): Promise<void> {
    const found = await readJson<{ format: number; id: string }>(join(this.root, MARK))
    if (!found) throw new Error(tr('동기화 폴더를 찾을 수 없습니다. 드라이브나 동기화 프로그램이 연결되어 있는지 확인하세요.'))
    if (found.format > FORMAT) throw new Error(tr(TOO_NEW))
    if (found.id !== id) throw new Error(tr('동기화 폴더가 다른 것으로 바뀌었습니다. 동기화를 끄고 다시 연결하세요.'))
  }

  private async devices(): Promise<string[]> {
    return (await readdir(join(this.root, 'devices')).catch(() => [] as string[])).filter((d) => DEVICE.test(d))
  }
  async head(device = this.device): Promise<Head | null> {
    const h = await readJson<Head>(join(this.root, 'devices', device, 'head.json'))
    if (!h || !Array.isArray(h.live)) return null
    if (h.format > FORMAT) throw new Error(tr(TOO_NEW))
    return { ...h, live: h.live.filter((n) => Number.isSafeInteger(n) && n > 0), name: String(h.name), platform: String(h.platform), at: String(h.at), knows: Number.isSafeInteger(h.knows) ? h.knows : 0 }
  }
  async peers(): Promise<{ list: Peer[]; present: Set<string> }> {
    const present = new Set(await this.devices())
    const list: Peer[] = []
    for (const device of [...present].sort()) {
      if (device === this.device) continue
      const head = await this.head(device)
      if (head) list.push({ device, head })
    }
    return { list, present }
  }

  private batchFile(device: string, seq: number): string {
    return join(this.root, 'devices', device, 'items', `${String(seq).padStart(8, '0')}.json.gz`)
  }
  /** 아직 도착하지 않았거나 덜 도착했으면 null */
  async readBatch(device: string, seq: number): Promise<Wire[] | null> {
    try {
      const list = JSON.parse((await unpack(await readFile(this.batchFile(device, seq)))).toString('utf8')) as Wire[]
      return Array.isArray(list) ? list.filter(isWire) : null
    } catch {
      return null
    }
  }
  async writeBatch(seq: number, items: Wire[]): Promise<void> {
    await mkdir(join(this.own, 'items'), { recursive: true })
    await put(this.batchFile(this.device, seq), await pack(JSON.stringify(items)))
  }
  async writeHead(h: Omit<Head, 'format'>): Promise<void> {
    await mkdir(this.own, { recursive: true })
    await put(join(this.own, 'head.json'), JSON.stringify({ format: FORMAT, ...h }))
  }
  ownBatches(): Promise<Set<number>> {
    return this.batches(this.device)
  }
  async batches(device: string): Promise<Set<number>> {
    const names = await readdir(join(this.root, 'devices', device, 'items')).catch(() => [] as string[])
    return new Set(names.map((n) => /^(\d{8,})\.json\.gz$/.exec(n)?.[1]).filter(Boolean).map(Number))
  }
  dropBatch(seq: number): Promise<void> {
    return rm(this.batchFile(this.device, seq), { force: true })
  }
  /** 다른 자리를 지운다. 이 컴퓨터가 예전에 쓰던 자리이거나 더는 쓰지 않는 컴퓨터의 자리다 */
  async retire(device: string): Promise<void> {
    if (!DEVICE.test(device) || device === this.device) return
    const dir = join(this.root, 'devices', device)
    // 지우는 도중에 꺼지면 남은 목록이 없는 묶음을 가리킨다. 목록부터 지운다
    await rm(join(dir, 'head.json'), { force: true })
    await rm(dir, { recursive: true, force: true })
  }

  // ── 첨부 파일 ──
  async findFile(sha: string, size: number, skip?: string): Promise<string | null> {
    if (!SHA.test(sha)) return null
    for (const d of await this.devices()) {
      if (d === skip) continue
      const f = join(this.root, 'devices', d, 'files', sha.slice(0, 2), sha)
      if ((await stat(f).catch(() => null))?.size === size) return f
    }
    return null
  }
  /** 이 컴퓨터가 올린 파일인지 */
  isOwn(file: string): boolean {
    return file.startsWith(join(this.own, 'files'))
  }
  /** 이 파일들 가운데 폴더에 없는 것 */
  async lacking(files: { sha: string; size: number }[]): Promise<Set<string>> {
    const devices = await this.devices()
    const out = new Set<string>()
    for (const { sha, size } of files) {
      const found = await Promise.all(devices.map((d) => stat(join(this.root, 'devices', d, 'files', sha.slice(0, 2), sha)).catch(() => null)))
      if (!found.some((s) => s?.size === size)) out.add(sha)
    }
    return out
  }
  /** 복사하면서 재어, 이름이 늘 그 내용의 요약값이 되게 한다. 복사하는 동안에도 다른 프로그램이 고쳐 저장할 수 있다 */
  async putFile(expected: string, from: string): Promise<{ sha: string; size: number }> {
    const dir = (sha: string): string => join(this.own, 'files', sha.slice(0, 2))
    await mkdir(dir(expected), { recursive: true })
    const tmp = join(dir(expected), `${expected}.tmp`)
    const hash = createHash('sha256')
    let size = 0
    await pipeline(createReadStream(from, { highWaterMark: 1 << 20 }), async function* (chunks: AsyncIterable<Buffer>) {
      for await (const c of chunks) {
        hash.update(c)
        size += c.length
        yield c
      }
    }, createWriteStream(tmp))
    const sha = hash.digest('hex')
    await mkdir(dir(sha), { recursive: true })
    await moveFile(tmp, join(dir(sha), sha))
    return { sha, size }
  }
  /** 한 컴퓨터의 자리에 있는 파일의 이름. 올리다 꺼져 남은 조각(.tmp)도 들어 있다 */
  async filesOf(device: string): Promise<string[]> {
    const root = join(this.root, 'devices', device, 'files')
    const out: string[] = []
    for (const dir of await readdir(root).catch(() => [] as string[])) {
      const names = await readdir(join(root, dir)).catch(() => [] as string[])
      out.push(...names.filter((n) => n.startsWith(dir) && SHA.test(n.replace(/\.tmp$/, ''))))
    }
    return out
  }
  /** 한 컴퓨터가 목록을 적은 뒤에 이 자리에 온 파일. 목록이 없으면 모두다 */
  async newFiles(device: string): Promise<string[]> {
    const dir = join(this.root, 'devices', device)
    const at = (await stat(join(dir, 'head.json')).catch(() => null))?.mtimeMs ?? 0
    const out: string[] = []
    for (const n of await this.filesOf(device)) {
      const s = await stat(join(dir, 'files', n.slice(0, 2), n)).catch(() => null)
      if (s && s.mtimeMs > at) out.push(n)
    }
    return out
  }
  async fileIn(device: string, sha: string): Promise<{ path: string; size: number } | null> {
    const path = join(this.root, 'devices', device, 'files', sha.slice(0, 2), sha)
    const s = await stat(path).catch(() => null)
    return s && { path, size: s.size }
  }
  async dropFile(name: string): Promise<void> {
    await rm(join(this.own, 'files', name.slice(0, 2), name), { force: true })
  }
}

/** 첨부 폴더 이름으로도 쓰이는 id */
const PATHLESS = new Set<Kind>(['entry', 'attachment'])
/** 폴더에서 온 값은 믿지 않는다. 모양이 다른 항목은 버린다 */
function isWire(w: unknown): w is Wire {
  const x = w as Wire
  return !!x && (KINDS as readonly string[]).includes(x.kind) && typeof x.id === 'string' && !!x.id && !(PATHLESS.has(x.kind) && /[\\/:]|^\.+$/.test(x.id)) && !!x.version && typeof x.version === 'object' && Object.values(x.version).every((n) => Number.isSafeInteger(n)) &&
    (x.fields === null || (typeof x.fields === 'object' && !Array.isArray(x.fields))) && typeof x.at === 'string' && (x.content === undefined || typeof x.content === 'string')
}

/** 받은 첨부가 온전한지 확인하며 놓을 자리 옆에 복사한다. 온전하지 않으면 null */
export async function fetchBeside(from: string, to: string, sha: string): Promise<string | null> {
  const tmp = `${to}.sync-tmp`
  await copyFile(from, tmp, constants.COPYFILE_FICLONE)
  if ((await sha256File(tmp)) === sha) return tmp
  await rm(tmp, { force: true })
  return null
}
export async function fetchFile(from: string, to: string, sha: string): Promise<boolean> {
  const tmp = await fetchBeside(from, to, sha)
  if (tmp) await moveFile(tmp, to)
  return !!tmp
}
