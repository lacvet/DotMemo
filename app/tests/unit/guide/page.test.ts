/** 만들어 둔 움직이는 설명서 파일이 온전한지. 자막이나 장을 고치고 다시 만들지 않으면 여기서 알린다(pnpm guide) */
import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { unbind } from '../../../src/guide/capture/book'
import { CHAPTERS } from '../../../src/guide/chapters'

const file = resolve(import.meta.dirname, '../../../src/renderer/public/moving-guide.html')
const html = readFileSync(file, 'utf8')
const clips = unbind(html)
const tracks = clips.map((c) => c.track)

describe('설명서 파일', () => {
  it('5.1 MB보다 작고, 파일 하나로 열리며, 바깥 연결을 막아 둔다', () => {
    // 5.32.0에서 5.0 MB에서 올렸다. 까닭은 Docs/20261228_v5.32.0_Format_Zoom.md
    expect(statSync(file).size).toBeLessThan(5.1e6)
    const page = html.replace(/<script[^>]*>[\s\S]*?<\/script>/g, '')
    expect(page).toContain("default-src 'none'")
    expect(page).not.toMatch(/<link|<img|<iframe|\ssrc=|@import|https?:/)
    expect(html).not.toMatch(/<script[^>]*\ssrc=/)
  })
  it('들어 있는 오픈소스의 라이선스를 담는다', () => {
    const text = /id="licenses">([^<]*)</.exec(html)![1]!
    const names = (JSON.parse(text) as { name: string; text: string }[]).map((x) => [x.name.split(' ')[0], /Permission|SIL Open Font/.test(x.text)])
    expect(names).toEqual([['rrweb', true], ['rrweb에', true], ['tinykeys', true], ['Lucide', true], ['IBM', true]])
  })
  it('모든 장과 자막이 지금 장면 파일과 같다', () => {
    const now = CHAPTERS.map((c) => ({ id: c.id, title: c.title, say: c.scenes.map((s) => s.say) }))
    expect(tracks.map((t) => ({ id: t.id, title: t.title, say: t.scenes.map((s) => s.say) }))).toEqual(now)
  })
  it('장마다 30초에서 1분이고, 시각이 차례대로다', () => {
    for (const { track: t, reel } of clips) {
      expect(t.length, t.id).toBeGreaterThan(28_000)
      expect(t.length, t.id).toBeLessThan(62_000)
      const lists = [t.moves, t.views, t.keys, t.names, t.typing, t.presses, t.carets].map((l) => l.map((x) => x[0]))
      lists.push(t.scenes.map((s) => s.at), t.carries.map((c) => c.at), ...Object.values(reel).map((l) => l.map((e) => e.timestamp)))
      for (const at of lists) {
        expect(at, t.id).toEqual([...at].sort((a, b) => a - b))
        expect(at.at(-1) ?? 0, t.id).toBeLessThanOrEqual(t.length)
      }
    }
  })
  it('화면마다 처음 모습이 있고, 이름과 겹쳐 보일 창이 모두 있다', () => {
    for (const { track, reel } of clips) {
      for (const events of Object.values(reel)) expect(events.slice(0, 2).map((e) => e.type), track.id).toEqual([4, 2])
      const names = new Set(track.names.map(([, name]) => name))
      for (const name of [...names]) for (const under of track.windows?.[name]?.over ?? []) names.add(under)
      // 앱의 첫 화면은 보이지 않아도 있다
      if (names.size) expect([...names.add(Object.keys(reel)[0]!)].sort(), track.id).toEqual(Object.keys(reel).sort())
      else expect(Object.keys(reel), track.id).toHaveLength(1)
    }
  })
  it('커서와 누르는 자리가 화면 안에 있고, 커서가 닿은 뒤에 누른다', () => {
    for (const t of tracks) {
      const [w, h] = t.size
      for (const [, , x, y] of t.moves) expect(x >= 0 && x <= w && y >= 0 && y <= h, t.id).toBe(true)
      for (const [at, , [x, y, rw, rh]] of t.presses) {
        const move = t.moves.findLast((m) => m[0] < at)!
        expect(move[0] + move[1], t.id).toBeLessThanOrEqual(at)
        const inside = move[2] >= x - 1 && move[2] <= x + rw + 1 && move[3] >= y - 1 && move[3] <= y + rh + 1
        expect(inside, `${t.id} ${at}`).toBe(true)
      }
    }
  })
  it('옮기는 끌기에만 따라가는 그림이 있다. 그림의 크기를 바꾸는 끌기에는 없다', () => {
    expect(tracks.filter((t) => t.carries.length).map((t) => [t.id, t.carries.length])).toEqual([['tasks', 1], ['organize', 1], ['calendar', 1]])
  })
  it('화면에 보이지 않는 글에도 이 컴퓨터의 경로나 앱 안의 주소가 없다', () => {
    expect(JSON.stringify(clips)).not.toMatch(/\/Users\/|\/private\/|\.local\b|file:\/\/\/|snotion-file:/)
  })
})
