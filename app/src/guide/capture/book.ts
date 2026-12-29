/** 장의 자료를 재생기 안에 넣고 꺼낸다. 화면은 압축해서 담고, 볼 때 장마다 푼다(player/library.ts) */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import pkg from '../../../package.json' with { type: 'json' }
import type { Clip, Edition } from '../format'
import { BLOCK, shelve, unshelve } from '../shelf'
import { GUIDE_LICENSES } from '../licenses/list'
import { fontsFor } from './fonts'
import { APP } from './places'

/** player/index.html에서 자료가 들어갈 자리 */
const PLACE = '<!-- 자료 -->'

/** 스크립트 안에 넣어도 태그로 읽히지 않게 한다 */
const json = (v: unknown): string => JSON.stringify(v).replaceAll('<', '\\u003c')
const small = (s: string): string => gzipSync(s, { level: 9 }).toString('base64')
const block = (id: string, v: string): string => `<script type="text/plain" id="${id}">${v}</script>`
/** 파일 안에 담긴 글 하나 */
export const inside = (html: string, id: string): string =>
  new RegExp(`<script type="text/plain" id="${id}">([^<]*)</script>`).exec(html)?.[1] ?? ''
const large = (s: string): string => gunzipSync(Buffer.from(s, 'base64')).toString()

export async function bind(clips: readonly Clip[], shell: string): Promise<string> {
  const edition: Edition = { version: pkg.version, tracks: clips.map((c) => c.track) }
  const { reels, shared } = shelve(Object.fromEntries(clips.map((c) => [c.track.id, c.reel])))
  const fonts = await fontsFor(json(edition) + shell + Object.values(reels).join(''))
  const licenses = GUIDE_LICENSES.map(({ name, file }) => ({ name, text: readFileSync(join(APP, file), 'utf8').trim() }))
  const blocks = [
    block(BLOCK.edition, json(edition)), block(BLOCK.licenses, json(licenses)),
    block(BLOCK.fonts, json(fonts)), block(BLOCK.shared, small(JSON.stringify(shared))),
    ...Object.entries(reels).map(([id, reel]) => block(BLOCK.reel(id), small(reel)))
  ]
  if (!shell.includes(PLACE)) throw new Error('재생기에 자료를 넣을 자리가 없습니다.')
  return shell.replace(PLACE, () => blocks.join('\n'))
}
/** 이미 만든 설명서에서 장의 자료를 꺼낸다 */
export function unbind(html: string): Clip[] {
  const edition = JSON.parse(inside(html, BLOCK.edition) || '{"tracks":[]}') as Edition
  if (!edition.tracks.length) return []
  const shared = JSON.parse(large(inside(html, BLOCK.shared))) as string[]
  return edition.tracks.map((track) => ({ track, reel: unshelve(large(inside(html, BLOCK.reel(track.id))), shared) }))
}
