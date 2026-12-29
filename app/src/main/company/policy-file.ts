/** 관리자가 둔 정책 파일을 읽는다. 읽는 곳이 둘이면 둘 다 읽어 더 엄한 쪽을 따른다(shared/company의 mergeRules) */
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { OLD_NAME } from '../../shared/app-name'
import type { PolicySource } from '../../shared/company'
import { tr } from '../../shared/i18n'

const MAX = 64 * 1024

/**
 * 첫째는 보통 관리자만 쓸 수 있는 자리다. 환경 변수는 사용자가 바꿀 수 있어 쓰지 않는다.
 * 윈도우는 앱의 예전 이름으로 둔 것도 본다. 회사가 이미 나누어 준 정책이 이름 때문에 풀리면 안 된다.
 * 다음은 실행 파일 옆이다. 무설치판은 압축을 푼 임시 폴더가 아니라 내려받은 파일이 있는 곳을 본다.
 */
export function policyPaths(o: { platform: string; execPath: string; portableDir: string | undefined; extra?: string | undefined }): string[] {
  const admin =
    o.platform === 'win32' ? ['C:\\Program Files\\DotMemo\\policy.json', `C:\\Program Files\\${OLD_NAME}\\policy.json`] : o.platform === 'darwin' ? ['/Library/Application Support/SNotion/policy.json'] : []
  // 맥은 실행 파일이 앱 묶음 안에 있다. 묶음 옆을 본다
  const beside = o.platform === 'darwin' ? join(dirname(o.execPath), '../../..') : (o.portableDir ?? dirname(o.execPath))
  return [...admin, join(beside, 'snotion-policy.json'), ...(o.extra ? [o.extra] : [])]
}

export async function readPolicies(paths: readonly string[], read: (path: string) => Promise<Buffer> = (p) => readFile(p)): Promise<PolicySource[]> {
  const found = await Promise.all(
    paths.map(async (path): Promise<PolicySource | null> => {
      let data: Buffer
      try {
        data = await read(path)
      } catch (e) {
        const code = (e as NodeJS.ErrnoException).code
        if (code === 'ENOENT' || code === 'ENOTDIR') return null
        return {
          path,
          policy: null,
          error: tr('파일을 열지 못했습니다 ({code})', { code: code ?? tr('알 수 없음') }),
          unknown: []
        }
      }
      try {
        if (data.length > MAX) throw new Error(tr('파일이 너무 큽니다'))
        // 메모장은 UTF-8 파일 앞에 BOM을 붙이기도 한다
        return {
          path,
          error: null,
          ...((await import('./policy-schema')).parsePolicy(data.toString('utf8').replace(/^\uFEFF/, '')))
        }
      } catch (e) {
        return {
          path,
          policy: null,
          error: e instanceof SyntaxError ? tr('JSON 형식이 아닙니다') : (e as Error).message,
          unknown: []
        }
      }
    })
  )
  return found.filter((x) => x !== null)
}
