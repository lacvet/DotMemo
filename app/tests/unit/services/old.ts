/** 이미 나간 버전의 코드를 git에서 꺼내 실제로 돌린다. 이력이 없는 곳(압축으로 받은 소스)에서는 has가 false다 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterAll } from 'vitest'
import { tempDir } from './helpers'

const APP = resolve(__dirname, '../../..')
const git = (...a: string[]): void => { execFileSync('git', a, { cwd: APP, stdio: 'ignore' }) }
export const has = (commit: string): boolean => {
  try {
    git('cat-file', '-e', `${commit}^{commit}`)
    return true
  } catch {
    return false
  }
}
const made: string[] = []
afterAll(() => { for (const d of made) rmSync(d, { recursive: true, force: true }) })
/** 앱 폴더 안에 풀어야 지금의 node_modules를 쓴다. out은 git이 보지 않는다 */
export function checkout(commit: string): string {
  mkdirSync(join(APP, 'out'), { recursive: true })
  const dir = mkdtempSync(join(APP, 'out', 'old-'))
  made.push(dir)
  const tar = join(tempDir(), 'old.tar')
  git('archive', '-o', tar, commit, 'src/main', 'src/shared')
  execFileSync('tar', ['-xf', tar, '-C', dir])
  return dir
}
