/** 빌드가 모은 라이선스 목록(build/licenses)을 화면이 열 때만 읽는다 */
import { app, shell } from 'electron'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { type LicenseItem, namedLicenses, tidyLicenses } from '../../shared/licenses'
import { tr } from '../../shared/i18n'

const isMac = process.platform === 'darwin'
/** Electron과 Chromium의 고지는 묶음 밖에 파일로 들어 있다. 설치하지 않고 켠 맥에서는 Electron.app 옆에 있다 */
const noticeDir = (): string =>
  !isMac ? dirname(process.execPath) : app.isPackaged ? process.resourcesPath : join(dirname(process.execPath), '../../..')
const chromium = (): string => join(noticeDir(), 'LICENSES.chromium.html')

/** renderer: 화면 파일이 있는 폴더. 개발 서버로 켜면 목록이 아직 없을 수 있다 */
export async function listLicenses(renderer: string): Promise<LicenseItem[]> {
  const read = (file: string): Promise<LicenseItem[]> =>
    readFile(file, 'utf8').then(
      (s) => JSON.parse(s) as LicenseItem[],
      () => []
    )
  const [main, screen, electron] = await Promise.all([
    read(join(renderer, '../main/licenses.json')),
    read(join(renderer, 'licenses.json')),
    readFile(join(noticeDir(), app.isPackaged ? 'LICENSE.electron.txt' : 'LICENSE'), 'utf8').catch(() => '')
  ])
  return tidyLicenses([
    ...namedLicenses([...main, ...screen]),
    {
      name: 'Electron',
      version: process.versions.electron,
      license: 'MIT',
      text: electron
    },
    {
      name: 'Chromium',
      version: process.versions.chrome,
      license: tr('BSD-3-Clause 외'),
      text: tr('Chromium과 그 안에 든 라이브러리(FFmpeg, V8, Skia 등)의 고지는 양이 많아 파일로 함께 들어 있습니다.'),
      file: 'chromium'
    }
  ])
}
/** 앱과 함께 깔린 파일을 기본 브라우저로 연다 */
export async function openChromiumLicenses(): Promise<void> {
  const error = process.env['SNOTION_E2E'] ? '' : await shell.openPath(chromium())
  if (error) throw new Error(tr('파일을 열지 못했습니다.'))
}
