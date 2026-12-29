/** 색인의 ref가 가리키는 디스크의 파일. 읽기 전후로 같은 파일인지 본다 */
import { statSync } from 'node:fs'
import { join } from 'node:path'
import { resolver } from '../data/source'
import { stampOf } from './reconcile'

/** ref는 NFC로 적는다. 윈도우에서 풀어 쓴 이름(NFD)으로 저장된 파일은 이름을 찾아야 열린다 */
export function found(root: string, ref: string): string {
  try {
    return resolver(root).resolvePath(ref) ?? join(root, ...ref.split('/'))
  } catch {
    return join(root, ...ref.split('/'))
  }
}

/** 읽은 파일이 그대로인지. 없으면 changed, 알 수 없으면 unknown */
export function after(path: string, file: { size: number; mtime: number }): 'same' | 'changed' | 'unknown' {
  try {
    const stat = statSync(path, { throwIfNoEntry: false })
    if (!stat) return 'changed'
    const now = stampOf(stat)
    return now.size === file.size && now.mtime === file.mtime ? 'same' : 'changed'
  } catch {
    return 'unknown'
  }
}
