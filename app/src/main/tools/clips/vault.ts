/**
 * 클립보드 모음의 열쇠와 암호. 무작위 32바이트 열쇠를 운영체제의 암호(safeStorage)로 감싸 `key`에 두고,
 * 적는 것은 AES-256-GCM으로 바꾼다. 같은 사용자로 도는 다른 프로그램은 막지 못한다
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/** 운영체제의 암호. 시험에서 바꿔 끼운다 */
export interface KeyGuard {
  available(): Promise<boolean>
  wrap(plain: string): Promise<Buffer>
  /** rewrap이면 운영체제의 열쇠가 바뀌어 다시 감싸야 한다 */
  unwrap(data: Buffer): Promise<{ value: string; rewrap: boolean }>
}

export const KEY_FILE = 'key'
const [KEY, IV, TAG] = [32, 12, 16]

async function keep(dir: string, guard: KeyGuard, key: Buffer): Promise<void> {
  const file = join(dir, KEY_FILE)
  // 감싸지 못하면 폴더도 만들지 않는다
  const wrapped = await guard.wrap(key.toString('base64'))
  await mkdir(dir, { recursive: true })
  await writeFile(`${file}.tmp`, wrapped, { flush: true })
  await rename(`${file}.tmp`, file)
}

export class Vault {
  private constructor(private readonly key: Buffer) {}

  /**
   * 있던 열쇠. 'none'은 열쇠 파일이 없는 것이고, 'shut'은 있는데 이번에는 풀지 못한 것이다.
   * 키체인 물음을 한 번 거절한 것일 수 있으므로 'shut'이라고 지우지 않는다
   */
  static async read(dir: string, guard: KeyGuard): Promise<Vault | 'none' | 'shut'> {
    let wrapped: Buffer
    try {
      wrapped = await readFile(join(dir, KEY_FILE))
    } catch (e) {
      return (e as NodeJS.ErrnoException).code === 'ENOENT' ? 'none' : 'shut'
    }
    try {
      const { value, rewrap } = await guard.unwrap(wrapped)
      const key = Buffer.from(value, 'base64')
      if (key.length !== KEY) return 'shut'
      // 다시 감싸지 못해도 열쇠는 맞다. 다음에 다시 해 본다
      if (rewrap) await keep(dir, guard, key).catch(() => {})
      return new Vault(key)
    } catch {
      return 'shut'
    }
  }
  static async create(dir: string, guard: KeyGuard): Promise<Vault> {
    const key = randomBytes(KEY)
    await keep(dir, guard, key)
    return new Vault(key)
  }

  /** name은 담는 파일의 이름이다. 다른 파일로 옮겨 놓으면 풀리지 않는다 */
  seal(data: Uint8Array, name: string): Buffer {
    const iv = randomBytes(IV)
    const cipher = createCipheriv('aes-256-gcm', this.key, iv).setAAD(Buffer.from(name))
    const body = Buffer.concat([cipher.update(data), cipher.final()])
    return Buffer.concat([iv, cipher.getAuthTag(), body])
  }
  /** 바뀌었거나 다른 열쇠로 적은 것이면 던진다 */
  open(data: Buffer, name: string): Buffer {
    const decipher = createDecipheriv('aes-256-gcm', this.key, data.subarray(0, IV), { authTagLength: TAG })
      .setAAD(Buffer.from(name)).setAuthTag(data.subarray(IV, IV + TAG))
    return Buffer.concat([decipher.update(data.subarray(IV + TAG)), decipher.final()])
  }
}
