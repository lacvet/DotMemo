/**
 * 그림에 단 주석을 다시 고칠 수 있게 하는 레이어 자료. 첨부와 다른 폴더에 두고, 합친 그림의 내용(해시)을 파일 이름으로 삼아 짝을 찾는다.
 * 그림의 이름이 바뀌거나 휴지통에 다녀와도 짝이 맞고, 그림이 바뀌면 저절로 어긋나 합친 그림만 열린다.
 * 안에 무엇이 들었는지는 화면만 안다. 여기서는 깨졌는지만 본다.
 */
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { readdir, readFile, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'

const HEAD = Buffer.from('SNL1')
const SUM = 32
const EXT = '.layers'
const PICTURE = /\.(?:png|jpe?g|webp)$/i
/** 기억해 두는 그림의 수 */
const REMEMBER = 5000
const NAME = /^([0-9a-f]{64})-(\d+)\.layers$/

const sha = (b: Uint8Array): Buffer => createHash('sha256').update(b).digest()
const keyOf = (picture: Uint8Array): string => `${sha(picture).toString('hex')}-${picture.byteLength}`

export class ImageLayers {
  constructor(private dir: () => string) {}

  private fileOf(key: string): string {
    return join(this.dir(), key + EXT)
  }
  /** 합친 그림과 짝인 자료. 없거나 깨졌으면 null */
  read(picture: Uint8Array): Uint8Array<ArrayBuffer> | null {
    const file = this.fileOf(keyOf(picture))
    if (!existsSync(file)) return null
    try {
      const all = readFileSync(file)
      const body = all.subarray(HEAD.length + SUM)
      return all.subarray(0, HEAD.length).equals(HEAD) && sha(body).equals(all.subarray(HEAD.length, HEAD.length + SUM)) ? new Uint8Array(body) : null
    } catch (e) {
      console.error('레이어 자료를 읽지 못했습니다', e)
      return null
    }
  }
  /** 그림보다 먼저 적는다. 도중에 꺼지면 짝이 없는 자료가 남고, sweep이 치운다 */
  keep(picture: Uint8Array, layers: Uint8Array): void {
    mkdirSync(this.dir(), { recursive: true })
    const file = this.fileOf(keyOf(picture))
    const next = `${file}.${randomUUID()}.tmp`
    try {
      writeFileSync(next, Buffer.concat([HEAD, sha(layers), layers]), { flush: true })
      renameSync(next, file)
    } catch (e) {
      rmSync(next, { force: true })
      throw e
    }
  }

  /** 레이어를 모두 없앤 그림. 합친 그림이 전과 똑같으면 예전 자료가 되살아나므로 지운다 */
  clear(picture: Uint8Array): void {
    this.drop(keyOf(picture) + EXT)
  }
  /** 이 그림의 자료가 있으면 그 파일의 이름 */
  nameFor(picture: Uint8Array): string | null {
    const file = this.fileOf(keyOf(picture))
    return existsSync(file) ? basename(file) : null
  }
  /** 하나만 본다. 같은 그림이 다른 곳에 남아 있으면 두고, 아니면 지운다 */
  async forget(name: string, roots: readonly string[]): Promise<void> {
    for (const n of await this.lone([name], roots)) this.drop(n)
  }
  private drop(name: string): void {
    rmSync(join(this.dir(), name), { force: true, maxRetries: 3 })
  }

  private running: Promise<void> | null = null
  private again = false
  /** 짝인 그림이 어디에도 없는 자료를 모두 지운다. 그림을 어떤 길로 지웠든, 예전 버전으로 지웠어도 함께 사라진다 */
  sweep(roots: () => readonly string[]): Promise<void> {
    if (!existsSync(this.dir())) return Promise.resolve()
    if (this.running) {
      this.again = true
      return this.running
    }
    this.running = (async () => {
      do {
        this.again = false
        const names = await readdir(this.dir())
        for (const n of [...await this.lone(names.filter((x) => NAME.test(x)), roots()), ...names.filter((x) => x.endsWith('.tmp'))]) this.drop(n)
      } while (this.again)
    })().finally(() => { this.running = null })
    return this.running
  }
  private async lone(names: string[], roots: readonly string[]): Promise<string[]> {
    let left = names
    // 보는 사이에 휴지통으로 옮긴 그림을 놓칠 수 있어 한 번 더 본다
    for (let i = 0; i < 2 && left.length; i++) {
      const found = await this.present(roots, new Set(left.map((n) => Number(NAME.exec(n)![2]))))
      left = left.filter((n) => !found.has(n.slice(0, -EXT.length)))
    }
    return left
  }
  /** 한 번 읽은 그림은 바뀌지 않았으면 다시 읽지 않는다 */
  private readonly seen = new Map<string, { at: number; key: string }>()
  /** 이 크기의 그림이 가진 이름들. 크기가 같은 것만 읽는다. 폴더를 읽지 못하거나 첫째(첨부) 폴더가 없으면 던져서 아무것도 지우지 않는다 */
  private async present(roots: readonly string[], sizes: ReadonlySet<number>): Promise<Set<string>> {
    const out = new Set<string>()
    for (const [i, root] of roots.entries()) {
      // 첨부 폴더가 떼어 낸 드라이브에 있으면 그림이 없는 것처럼 보인다
      if (i > 0 && !existsSync(root)) continue
      for (const e of await readdir(root, { recursive: true, withFileTypes: true })) {
        if (!PICTURE.test(e.name) || e.isDirectory()) continue
        try {
          const key = await this.keyAt(join(e.parentPath, e.name), sizes)
          if (key) out.add(key)
        } catch (x) {
          // 그사이 옮긴 파일
          if ((x as NodeJS.ErrnoException).code !== 'ENOENT') throw x
        }
      }
    }
    return out
  }
  private async keyAt(file: string, sizes: ReadonlySet<number>): Promise<string | null> {
    const { size, mtimeMs } = await stat(file)
    if (!sizes.has(size)) return null
    const known = this.seen.get(file)
    if (known?.at === mtimeMs && known.key.endsWith(`-${size}`)) return known.key
    const key = keyOf(await readFile(file))
    if (this.seen.size >= REMEMBER) this.seen.clear()
    this.seen.set(file, { at: mtimeMs, key })
    return key
  }
}
