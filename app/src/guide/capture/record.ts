/** 장마다 앱을 새로 켜서 찍는다. 다른 장의 결과에 기대지 않으므로 하나만 다시 만들 수 있다 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from '@playwright/test'
import { CHAPTERS } from '../chapters'
import { FILES } from '../data/files'
import { COMPUTERS } from '../data/work'
import type { Chapter } from '../script'
import { draw } from './draw'
import { Recorder } from './recorder'
import { openPc, secrets, type Pc, SIZE, fix } from './stage'
import { FAILED, FRESH, SEED, SHELL, WORK } from './places'
import { Verifier } from './verify'

const usesTwo = (c: Chapter): boolean => JSON.stringify(c).includes('"do":"pc"')

/** 오래 걸리는 장부터 찍어야 여럿을 함께 찍을 때 일찍 끝난다 */
const work = (c: Chapter): number => JSON.stringify(c.scenes).length * (usesTwo(c) ? 2 : 1)

for (const chapter of [...CHAPTERS].sort((a, b) => work(b) - work(a)))
  test(`${chapter.id} ${chapter.title}`, async () => {
    mkdirSync(WORK, { recursive: true })
    const root = mkdtempSync(join(WORK, `${chapter.id}-`))
    const pcs = new Map<string, Pc>()
    try {
      const shared = join(root, 'shared')
      const backup = join(root, 'backup')
      for (const d of [shared, backup]) mkdirSync(d)
      for (const [key, computer] of Object.entries(COMPUTERS)) {
        if (key !== 'office' && !usesTwo(chapter)) continue
        const data = join(root, key)
        if (chapter.start === 'work') cpSync(SEED, data, { recursive: true })
        else mkdirSync(data)
        pcs.set(key, await openPc({ data, shared, backup, computer, first: chapter.start === 'empty' }))
      }
      const { app } = pcs.get('office')!
      for (const [name, x] of Object.entries(FILES)) writeFileSync(join(root, name), 'svg' in x ? await draw(app, x.svg, x.size, name.endsWith('.webp') ? 'image/webp' : 'image/png') : x.text)
      const file = (name: string): string => {
        const at = { shared, backup }[name] ?? join(root, name)
        if (!existsSync(at)) throw new Error(`고를 파일이 없습니다: ${name}`)
        return at
      }
      const verifier = new Verifier(test.info(), chapter.id)
      const recorder = new Recorder({ pcs, file, secrets: secrets([root]), ended: async (scene, page, end) => {
        // 모니터가 낮아 창이 줄어 있으면, 크기를 다시 정하지 않은 화면은 창의 크기로 찍힌다
        // 따로 뜬 창(편집 창)은 지금 이름에 정한 크기(견줄 자리의 크기)로 되돌린다. 한 창이 이름을 바꿔 크기를 바꾸기도 한다
        const pc = [...pcs.values()].find((x) => x.page === page)
        if (pc && !end.alone) await fix(pc.app, page, end.clip ? [end.clip[2], end.clip[3]] : SIZE)
        await verifier.keep(scene, page, end)
      } })
      const clip = await recorder.run(chapter)
      await verifier.compare(app, clip, readFileSync(SHELL, 'utf8'), root)
      mkdirSync(FRESH, { recursive: true })
      writeFileSync(join(FRESH, `${chapter.id}.json`), JSON.stringify(clip))
    } catch (e) {
      // 어디서 멈췄는지 볼 수 있게 그때의 화면을 남긴다
      mkdirSync(FAILED, { recursive: true })
      for (const [key, p] of pcs) if (!p.page.isClosed()) writeFileSync(join(FAILED, `${chapter.id}-${key}.png`), await p.page.screenshot({ scale: 'css' }))
      throw e
    } finally {
      for (const a of new Set([...pcs.values()].map((p) => p.app))) await a.close()
      rmSync(root, { recursive: true, force: true })
    }
  })
