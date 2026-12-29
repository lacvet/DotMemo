/** 녹화한 영상과 아직 첨부로 옮기지 않은 녹음의 주소. 화면은 경로를 모르고 snotion-file://media/<이름>으로 읽는다 */
import { existsSync } from 'node:fs'
import { basename, join } from 'node:path'

const HOST = 'media'
/** 영상 폴더 바로 아래의 MP4와 M4A만 연다 */
export function mediaFile(dir: string, url: string): string | null {
  const u = new URL(url)
  if (u.host !== HOST) return null
  let name = ''
  try {
    name = decodeURIComponent(u.pathname.slice(1))
  } catch {
    return null
  }
  const ok = /\.(?:mp4|m4a)$/i.test(name) && basename(name) === name && !/[\\/\0]/.test(name)
  const path = join(dir, name)
  return ok && existsSync(path) ? path : null
}
