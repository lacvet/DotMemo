/** 재생기를 파일 하나로 묶고, 찍은 장을 넣어 설명서를 만든다 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { CHAPTERS } from '../chapters'
import type { Clip } from '../format'
import { BLOCK } from '../shelf'
import { bind, inside, unbind } from './book'
import { APP, FRESH, PAGE } from './places'

/** 자료가 비어 있는 재생기. 스크립트와 꾸미기가 모두 안에 들어 있다 */
export async function player(): Promise<string> {
  const made = await build({
    root: join(APP, 'src/guide/player'), configFile: false, logLevel: 'warn', plugins: [viteSingleFile({ removeViteModuleLoader: true })],
    // 어느 명령으로 만들어도 같은 결과가 나오게 배포용으로 정해 둔다
    define: { 'process.env.NODE_ENV': '"production"' },
    build: { write: false, target: 'chrome111', minify: true, modulePreload: false }
  })
  const files = [made].flat().flatMap((r) => ('output' in r ? r.output : []))
  const html = files.find((f) => f.fileName === 'index.html')
  if (html?.type !== 'asset' || files.length !== 1) throw new Error(`재생기를 파일 하나로 묶지 못했습니다: ${files.map((f) => f.fileName).join(', ')}`)
  return String(html.source)
}

/** 새로 찍은 장은 바꾸고, 찍지 않은 장은 전에 만든 것을 그대로 쓴다 */
export async function writePage(): Promise<string[]> {
  const old = existsSync(PAGE) ? unbind(readFileSync(PAGE, 'utf8')) : []
  const fresh = (existsSync(FRESH) ? readdirSync(FRESH) : []).map((f) => JSON.parse(readFileSync(join(FRESH, f), 'utf8')) as Clip)
  const clips = CHAPTERS.flatMap(({ id }) => fresh.find((c) => c.track.id === id) ?? old.find((c) => c.track.id === id) ?? [])
  const html = await bind(clips, await player())
  writeFileSync(PAGE, html)

  const kb = (n: number): string => `${Math.round(n / 1024).toLocaleString()} KB`
  const seconds = (ms: number): string => `${Math.round(ms / 1000)}초`
  const missing = CHAPTERS.filter((c) => !clips.some((x) => x.track.id === c.id))
  return [
    ...clips.map(({ track }) => {
      const state = fresh.some((f) => f.track.id === track.id) ? '새로 찍음' : '그대로   '
      return `${state}  ${seconds(track.length).padStart(4)}  ${kb(inside(html, BLOCK.reel(track.id)).length).padStart(7)}  ${track.title}`
    }),
    `${clips.length}장, ${seconds(clips.reduce((n, c) => n + c.track.length, 0))}, 파일 ${kb(Buffer.byteLength(html))}`,
    ...(missing.length ? [`아직 찍지 않은 장: ${missing.map((c) => c.title).join(', ')}`] : [])
  ]
}
