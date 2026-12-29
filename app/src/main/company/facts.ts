/** 보안 요약에 쓰는 사실: 실행 파일의 지문과 저장하는 곳 */
import { createHash } from 'node:crypto'
import { app } from 'electron'
import { createReadStream, existsSync } from 'original-fs'
import { basename, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import type { CompanyFacts, ReportPlace } from '../../shared/company-report'
import type { AppStatus } from '../../shared/types'
import { sharedFolder } from '../platform/shared-folder'
import { tr } from '../../shared/i18n'

export interface FactsHost {
  version: string
  install: AppStatus['install']
  os: string
  dataDir: string
  /** 앱의 파일이 있는 곳 가운데 데이터 폴더 말고 정한 것 */
  folders: ReportPlace[]
  /** 이어 둔 AI 서버의 주소 */
  ai(): Promise<string | null>
  google(): Promise<boolean>
}

/** 큰 파일이므로 흘려 읽는다. asar를 폴더로 보지 않게 original-fs를 쓴다 */
async function sha256(file: string): Promise<string> {
  const hash = createHash('sha256')
  await pipeline(createReadStream(file), hash)
  return hash.digest('hex')
}

export async function companyFacts(h: FactsHost): Promise<CompanyFacts> {
  // 무설치판은 받은 파일이 스스로 풀려 실행된다. 담당자가 가진 것은 받은 파일이다
  const exe = process.env['PORTABLE_EXECUTABLE_FILE'] ?? process.execPath
  // 앱의 코드는 실행 파일 옆의 app.asar에 있다
  const files = [exe, ...(app.isPackaged ? [join(process.resourcesPath, 'app.asar')] : [])].filter((f) => existsSync(f))
  const places: ReportPlace[] = [{ label: tr('기록과 첨부'), path: h.dataDir }, { label: tr('창 상태, 도구의 최근 작업, 로그'), path: app.getPath('userData') }, ...h.folders]
  const [hashes, shared] = await Promise.all([
    Promise.all(files.map(async (f) => ({ name: basename(f), sha256: await sha256(f) }))),
    Promise.all(places.map((p) => sharedFolder(p.path).catch(() => null)))
  ])
  return {
    at: new Date().toISOString(),
    version: h.version,
    install: h.install,
    os: h.os,
    exe,
    ai: await h.ai(),
    google: await h.google(),
    hashes,
    places: places.map((p, i) => ({ ...p, shared: shared[i] ?? null }))
  }
}
