// 설치본(.app)에서 버전, 실행 파일, asar 안의 파일을 읽는다
import { execFileSync } from 'node:child_process'
import { closeSync, existsSync, openSync, readSync } from 'node:fs'
import { join, resolve } from 'node:path'

export function bundle(path) {
  const app = resolve(path)
  const plist = join(app, 'Contents/Info.plist')
  if (!existsSync(plist)) throw new Error(`앱이 아닙니다: ${path}`)
  const read = (key) => execFileSync('/usr/bin/plutil', ['-extract', key, 'raw', '-o', '-', plist]).toString().trim()
  return { app, version: read('CFBundleShortVersionString'), bin: join(app, 'Contents/MacOS', read('CFBundleExecutable')), asar: join(app, 'Contents/Resources/app.asar') }
}

/** 버전 a가 b와 같거나 뒤인지. 5.x 다음이 1.0.0이라, 1.x부터는 앞자리를 5만큼 올려 견준다 */
export const atLeast = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split(/[.-]/).map(Number)).map(([major, ...rest]) => [major < 5 ? major + 5 : major, ...rest])
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0)
  return true
}

/** asar를 연다. 머리말은 [4][머리말 크기][..][JSON 길이][JSON]이고 그 뒤에 파일이 이어진다 */
export function openAsar(file) {
  const fd = openSync(file, 'r')
  const at = (pos, length) => { const b = Buffer.alloc(length); readSync(fd, b, 0, length, pos); return b }
  const head = at(0, 16), base = 8 + head.readUInt32LE(4)
  const tree = JSON.parse(at(16, head.readUInt32LE(12)).toString())
  const node = (path) => path.split('/').reduce((n, part) => n?.files?.[part], tree)
  return {
    size: (path) => node(path)?.size,
    read: (path) => { const n = node(path); if (!n) throw new Error(`asar에 없습니다: ${path}`); return at(base + Number(n.offset), n.size) },
    close: () => closeSync(fd)
  }
}
