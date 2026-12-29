import { fileURLToPath } from 'node:url'

/** 이 주소가 앱에 든 화면 파일인지. 주소의 글자를 그대로 견주면 '~'나 '['가 든 폴더(윈도우의 짧은 이름 ABCDEF~1)에서 어긋나므로 경로로 바꿔 견준다 */
export function isOwnPage(url: string, file: string, win = process.platform === 'win32'): boolean {
  try {
    const u = new URL(url)
    if (u.protocol !== 'file:') return false
    const path = fileURLToPath(u, { windows: win })
    return win ? path.toLowerCase() === file.toLowerCase() : path === file
  } catch {
    return false
  }
}
