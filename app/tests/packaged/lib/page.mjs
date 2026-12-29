// 여러 확인이 화면에 같은 것을 시킬 때 쓰는 것
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { nap } from './apps.mjs'

export const version = (w) => w.evaluate(() => window.snotion.app.info().then((x) => x.version))
export const settle = (w) => w.evaluate(async () => {
  let s
  for (let i = 0; i < 40; i++) {
    s = await window.snotion.sync.runNow()
    if (s.status === 'ok' && !s.pending && i > 1) break
    await new Promise((r) => setTimeout(r, 300))
  }
  return [s.status, s.pending]
})
export const enable = (w, shared) => w.evaluate((d) => window.snotion.sync.enable(d), shared)
export const backup = (w, zip) => w.evaluate((z) => window.snotion.backup.create(z), zip)
export async function restore(w, zip) {
  const report = await w.evaluate((z) => window.snotion.backup.restore(z).catch((e) => String(e)), zip)
  await nap(1500)
  return report
}
export const content = (w, id) => w.evaluate((id) => window.snotion.entries.get(id).then((e) => e?.content), id)
export const save = (w, id, before, after) => w.evaluate(([id, a, b]) => window.snotion.entries.saveContent(id, a, b), [id, before, after])
export const titles = (w) => w.evaluate(async () => (await window.snotion.entries.list({})).map((e) => e.title).sort())

/** 동영상 프로젝트 파일. 앱을 켜지 않고 읽는다 */
export function videoProjects(dataDir) {
  const at = join(dataDir, 'media/video')
  if (!existsSync(at)) return []
  return readdirSync(at).filter((x) => existsSync(join(at, x, 'project.json'))).sort().map((x) => {
    const q = JSON.parse(JSON.parse(readFileSync(join(at, x, 'project.json'), 'utf8')).project)
    return { id: x, file: join(at, x, 'project.json'), name: q.name, v: q.version ?? q.v, styles: q.styles, clips: q.tracks.flatMap((t) => t.clips) }
  })
}
export const brief = (list) => list.map((p) => `${p.id.slice(0, 8)} ${p.name} v${p.v} 조각${p.clips.length}`)

export const editorReady = async (s, url) => { const w = await s.find(url); await w.waitForFunction(() => window.videoRig?.state.getState().ready); return w }
export const drawn = (w) => w.waitForFunction(() => document.querySelector('canvas[data-drawn]') && window.videoRig.state.getState().busy === null, null, { timeout: 30_000 })
export const seek = (w, seconds) => w.evaluate((t) => window.videoRig.screen.seek(t), seconds * 90_000)
