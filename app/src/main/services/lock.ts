/**
 * 화면 잠금. 구버전과 같은 encryption.dat(salt 16 + PBKDF2-SHA256 100,000회 32바이트)을 그대로 읽고 쓴다.
 * 비밀번호 확인용이며 기록 자체를 암호화하지 않는다. Electron에 의존하지 않는다.
 */
import { pbkdf2, randomBytes, timingSafeEqual } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import type { LockState } from '../../shared/types'
import { syncFile } from './data/files'
import { tr } from '../../shared/i18n'

const derive = promisify(pbkdf2)
const SALT = 16
const HASH = 32
const ITERATIONS = 100_000
export const MIN_PASSWORD = 4

export const hashPassword = (password: string, salt: Buffer): Promise<Buffer> => derive(Buffer.from(password, 'utf8'), salt, ITERATIONS, HASH, 'sha256')

export async function writeLockFile(path: string, password: string): Promise<void> {
  const salt = randomBytes(SALT)
  const tmp = `${path}.tmp`
  // macOS와 Windows에서 같은 글자가 다른 바이트가 되지 않도록 완성형(NFC)으로 맞춘다
  await writeFile(tmp, Buffer.concat([salt, await hashPassword(password.normalize('NFC'), salt)]), { mode: 0o600 })
  await syncFile(tmp)
  await rename(tmp, path)
}
export async function verifyLockFile(path: string, password: string): Promise<boolean> {
  const data = await readFile(path)
  if (data.length !== SALT + HASH) throw new Error(tr('잠금 파일(encryption.dat)이 손상되어 비밀번호를 확인할 수 없습니다. 백업에서 이 파일을 되돌리세요.'))
  const salt = data.subarray(0, SALT)
  const want = data.subarray(SALT)
  let ok = false
  for (const p of new Set([password.normalize('NFC'), password])) ok = timingSafeEqual(await hashPassword(p, salt), want) || ok
  return ok
}

export class LockService {
  private locked: boolean
  private failures = 0
  private blockedUntil = 0
  private turn: Promise<unknown> = Promise.resolve()

  constructor(
    private paths: { encryption: string },
    private onChange: (s: LockState) => void,
    private now: () => number = Date.now
  ) {
    this.locked = this.enabled
  }
  private get enabled(): boolean {
    return existsSync(this.paths.encryption)
  }
  isLocked(): boolean {
    return this.locked && this.enabled
  }
  state(): LockState {
    return { enabled: this.enabled, unlocked: !this.isLocked() }
  }
  private set(locked: boolean): void {
    this.locked = locked
    this.onChange(this.state())
  }

  /** 한 번에 하나씩 확인한다. 동시에 여러 번 보내 지연을 피할 수 없게 한다. */
  private verify(password: string): Promise<boolean> {
    const run = this.turn.then(async () => {
      const wait = this.blockedUntil - this.now()
      if (wait > 0) throw new Error(tr('비밀번호를 여러 번 잘못 입력했습니다. {n}초 뒤에 다시 시도하세요.', { n: Math.ceil(wait / 1000) }))
      if (await verifyLockFile(this.paths.encryption, password)) {
        this.failures = 0
        return true
      }
      // 다섯 번째부터 5초, 10초, 20초 … 최대 5분
      if (++this.failures >= 5) this.blockedUntil = this.now() + Math.min(300_000, 5000 * 2 ** (this.failures - 5))
      return false
    })
    this.turn = run.catch(() => {})
    return run
  }

  async unlock(password: string): Promise<boolean> {
    if (!this.isLocked()) return true
    if (!(await this.verify(password))) return false
    this.set(false)
    return true
  }
  lockNow(): void {
    if (this.enabled && !this.locked) this.set(true)
  }
  async enable(password: string): Promise<void> {
    if (this.enabled) throw new Error(tr('이미 잠금 비밀번호가 설정되어 있습니다.'))
    check(password)
    await writeLockFile(this.paths.encryption, password)
    this.failures = 0
    this.set(false)
  }
  async change(oldPassword: string, newPassword: string): Promise<boolean> {
    if (!this.enabled) throw new Error(tr('잠금 비밀번호가 설정되어 있지 않습니다.'))
    check(newPassword)
    if (!(await this.verify(oldPassword))) return false
    await writeLockFile(this.paths.encryption, newPassword)
    return true
  }
  async disable(password: string): Promise<boolean> {
    if (!this.enabled) return true
    if (!(await this.verify(password))) return false
    await rm(this.paths.encryption)
    this.set(false)
    return true
  }
}

function check(password: string): void {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) throw new Error(tr('비밀번호는 {MIN_PASSWORD}자 이상이어야 합니다.', { MIN_PASSWORD }))
}
