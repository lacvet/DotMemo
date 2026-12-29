/**
 * 여러 컴퓨터가 함께 쓰는 폴더인지 알아본다. Electron에 의존하지 않는다.
 * SQLite(WAL)는 한 컴퓨터에서만 안전하다. 동기화 프로그램이 앱이 켜진 채로 DB 파일만 옮기면 기록이 사라진다.
 */
import { execFile } from 'node:child_process'
import { existsSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { type Msg, same, tr, trLater } from '../../shared/i18n'

/** 폴더 이름으로 알아보는 동기화 서비스. 이름 전체가 맞을 때만 본다 */
const NAMES: readonly [RegExp, Msg][] = [
  [/^onedrive( - .+)?$/i, same('OneDrive')], [/^dropbox( \(.+\))?$/i, same('Dropbox')], [/^(google ?drive|googledrive-.+|my drive|내 드라이브)$/i, same('Google Drive')],
  [/^(synology ?drive|synologydrive-.+|cloudstation)$/i, same('Synology Drive')], [/^(icloud ?drive|com~apple~clouddocs|mobile documents)$/i, same('iCloud Drive')],
  [/^(naver )?mybox$/i, same('MYBOX')], [/^nextcloud$/i, same('Nextcloud')], [/^owncloud$/i, same('ownCloud')], [/^box( sync)?$/i, same('Box')], [/^pcloud ?drive$/i, same('pCloud')], [/^cloudstorage$/i, trLater('클라우드')]
]
/** 동기화 프로그램이 최상위 폴더에 만드는 숨은 표시 */
const MARKS: readonly [string, string][] = [
  ['.SynologyWorkingDirectory', 'Synology Drive'], ['.dropbox', 'Dropbox'], ['.dropbox.cache', 'Dropbox'], ['.stfolder', 'Syncthing'], ['.owncloudsync.log', 'Nextcloud']
]

export interface SharedHost {
  platform: NodeJS.Platform
  env: Record<string, string | undefined>
  home: string
  exists(path: string): boolean
  /** 심볼릭 링크와 Windows의 네트워크 드라이브 문자를 푼 경로 */
  real(path: string): string
  /** macOS의 네트워크 볼륨 위치 */
  networkMounts(): Promise<string[]>
}

const mounts = (): Promise<string[]> =>
  new Promise((done) => execFile('/sbin/mount', { timeout: 3000 }, (error, out) => {
    done(error ? [] : [...out.matchAll(/^.+? on (.+) \((smbfs|nfs|afpfs|webdav|cifs)\b/gm)].map((m) => m[1]!))
  }))

const host: SharedHost = {
  platform: process.platform, env: process.env, home: homedir(), exists: existsSync, networkMounts: mounts,
  real: (p) => {
    for (let at = p; ; at = dirname(at)) {
      try {
        return resolve(realpathSync.native(at), p.slice(at.length).replace(/^[\\/]+/, ''))
      } catch {
        if (dirname(at) === at) return p
      }
    }
  }
}

/** 함께 쓰는 폴더면 서비스 이름, 아니면 null */
export async function sharedFolder(dir: string, h: SharedHost = host): Promise<string | null> {
  const win = h.platform === 'win32'
  const norm = (p: string): string => (win ? p.replaceAll('/', '\\').toLowerCase() : p)
  const inside = (root: string, p: string): boolean => norm(p) === norm(root) || norm(p).startsWith(norm(root).replace(/[\\/]$/, '') + (win ? '\\' : '/'))
  for (const p of new Set([dir, h.real(dir)])) {
    if (win) {
      if (/^\\\\(?![.?]\\)/.test(p) || /^\\\\\?\\UNC\\/i.test(p)) return tr('네트워크 폴더')
      for (const k of ['OneDrive', 'OneDriveCommercial', 'OneDriveConsumer']) if (h.env[k] && inside(h.env[k], p)) return 'OneDrive'
    }
    // 홈 폴더 위쪽의 이름(사용자 계정 이름 등)은 보지 않는다
    const tail = inside(h.home, p) ? p.slice(h.home.length) : p
    for (const part of tail.split(/[\\/]/).reverse()) for (const [re, name] of NAMES) if (re.test(part)) return tr(name)
    for (let at = p; ; at = dirname(at)) {
      for (const [mark, name] of MARKS) if (norm(at) !== norm(h.home) && h.exists(join(at, mark))) return name
      if (dirname(at) === at) break
    }
  }
  if (h.platform === 'darwin') {
    const p = h.real(dir)
    if ((await h.networkMounts()).some((m) => inside(m, p))) return tr('네트워크 폴더')
  }
  return null
}
