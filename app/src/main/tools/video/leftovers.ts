/** 저장 폴더에 만들던 파일의 자리를 적어 둔다. 갑자기 꺼지면 다음에 켤 때 치운다. 적어 둔 것만 지운다 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

const PART = /\.part$/

export class Leftovers {
  private readonly now = new Set<string>()
  private last: Promise<void> = Promise.resolve()

  constructor(private file: () => string) {}

  private next(work: () => Promise<void>): Promise<void> {
    // 적지 못해도 영상은 만든다. 치울 것을 잊을 뿐이다
    this.last = this.last.then(work).catch((e: unknown) => console.error('만들던 파일의 자리를 적지 못했습니다', e))
    return this.last
  }
  private write = async (): Promise<void> => {
    await mkdir(dirname(this.file()), { recursive: true })
    await writeFile(this.file(), JSON.stringify([...this.now]))
  }
  /** 앞서 켰을 때 남은 것을 치운다 */
  sweep = (): Promise<void> => this.next(async () => {
    const all = await readFile(this.file(), 'utf8').then((t) => JSON.parse(t) as unknown, () => null)
    if (!Array.isArray(all)) return
    for (const p of all) if (typeof p === 'string' && PART.test(p) && !this.now.has(p)) await rm(p, { force: true }).catch(() => {})
    await this.write()
  })
  add(path: string): Promise<void> {
    this.now.add(path)
    return this.next(this.write)
  }
  drop(path: string): Promise<void> {
    if (!this.now.delete(path)) return this.last
    return this.next(this.write)
  }
}
