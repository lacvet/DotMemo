/** 첨부를 운영체제로 열기 전의 안전 판단. Electron에 의존하지 않는다. */
import { realpathSync, statSync } from 'node:fs'
import { extname } from 'node:path'
import type { Core } from '../core'
import { isInside } from '../db/paths'

/** 열면 코드가 실행되거나 다른 대상으로 이어질 수 있는 형식 */
const RUNNABLE = new Set(
  `.exe .msi .msix .appx .msp .bat .cmd .com .scr .pif .cpl .ps1 .psm1 .vbs .vbe .js .jse .mjs .wsf .wsh .hta .reg .inf .lnk .url .scf .gadget .jar .jnlp .chm .hlp .application .appref-ms .settingcontent-ms .library-ms .search-ms .iso .img .vhd .vhdx
  .app .command .tool .sh .bash .zsh .csh .workflow .scpt .scptd .applescript .action .terminal .webloc .fileloc .inetloc .pkg .mpkg .dmg .desktop .appimage .run .deb .rpm .py .pyw .rb .pl .php
  .xlsm .xlsb .xltm .xlam .docm .dotm .pptm .potm .ppam .ppsm .sldm .xla .xll .ppa .iqy .slk .msc .ws .diagcab .appinstaller .rdp`.split(/\s+/)
)

/** 첨부 id 또는 본문의 참조 → 첨부 폴더 안의 실제 파일. 심볼릭 링크로 밖을 가리키면 null */
export function attachmentFile(core: Core, refOrId: string, entryId?: string): string | null {
  const a = core.attachments.get(refOrId)
  const file = core.attachments.resolvePath(a ? a.filePath : refOrId, a?.entryId ?? entryId)
  return file ? insideReal(core.paths.attachments, file) : null
}

/** 링크를 푼 자리가 root 안의 파일이면 그 경로 */
export function insideReal(root: string, file: string): string | null {
  try {
    const real = realpathSync(file)
    return statSync(real).isFile() && isInside(realpathSync(root), real) ? real : null
  } catch {
    return null
  }
}

/** 실행될 수 있는 파일은 직접 열지 않고 폴더에서 보여 준다 */
export function canOpen(file: string, mode?: number): boolean {
  const ext = extname(file).toLowerCase()
  // Windows에서 'a.exe.'나 'a.exe '는 a.exe로 열린다
  if (!ext || RUNNABLE.has(ext) || /[. ]$/.test(file)) return false
  return process.platform === 'win32' || ((mode ?? statSync(file).mode) & 0o111) === 0
}
