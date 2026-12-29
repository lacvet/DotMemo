/** 그림 편집의 속도. SNOTION_PERF=1일 때만 돈다. 부하가 코어 수보다 높을 때 잰 것은 참고만 한다 */
import { loadavg } from 'node:os'
import { expect, test } from '@playwright/test'
import { create, paintTests, w } from './paint-rig'

test.skip(process.env['SNOTION_PERF'] !== '1', 'SNOTION_PERF=1로 잰다')

/** 4K 그림에 가득 찬 레이어 10장 */
async function fill(): Promise<void> {
  await create(3840, 2160)
  await w.evaluate(async () => {
    const { paint, state } = window.paintRig
    for (let i = 0; i < 9; i++) await paint.layers.copy(1)
    const { layers } = await new Promise<NonNullable<ReturnType<typeof state.getState>['doc']>>((r) => setTimeout(() => r(state.getState().doc!), 200))
    for (const l of layers.slice(1)) await paint.layers.patch(l.id, { opacity: 0.6 }, '투명도', 'blend')
  })
}
const middle = (a: number[]): number => a.toSorted((x, y) => x - y)[a.length >> 1]!
const top = (a: number[]): number => a.toSorted((x, y) => x - y)[Math.floor(a.length * 0.95)]!
const show = (name: string, a: number[]): void => {
  const [mid, late, worst] = [middle(a), top(a), Math.max(...a)].map((n) => n.toFixed(1))
  console.log(`${name}: 가운데 ${mid} ms, 95% ${late} ms, 가장 김 ${worst} ms (${a.length}번, 부하 ${loadavg()[0]!.toFixed(0)})`)
}

for (const [name, args] of [['GPU 켬', []], ['GPU 끔', ['--disable-gpu']]] as const) {
  test.describe(name, () => {
    paintTests([...args])
    test('붓과 끌기', async () => {
      test.setTimeout(120_000)
      await fill()
      const got = await w.evaluate(async () => {
        const { paint } = window.paintRig
        const brush: number[] = []
        const point = (i: number): { x: number; y: number; pressure: number; type: string } =>
          ({ x: 400 + i * 12, y: 1000 + Math.sin(i / 9) * 500, pressure: 0.5, type: 'mouse' })
        await paint.draw.begin({ tip: 'brush', ink: '#e5484d', size: 60, hard: 0.6, opacity: 1, steady: 0 }, point(0))
        for (let i = 1; i < 240; i++) {
          const t = performance.now()
          await paint.draw.move([point(i)])
          brush.push(performance.now() - t)
          await new Promise(requestAnimationFrame)
        }
        const t = performance.now()
        await paint.draw.end('붓', 'brush')
        const end = performance.now() - t
        await new Promise((r) => setTimeout(r, 1500))
        const fade: number[] = []
        let last = await paint.read.frame()
        for (let i = 0; i < 60; i++) {
          void paint.send.layers.peek(5, { opacity: 0.3 + (i % 30) / 60 })
          const now = await paint.read.frame()
          fade.push((now - last) / 2)
          last = now
        }
        return { brush, end, fade }
      })
      show(`${name}, 붓 한 번`, got.brush)
      show(`${name}, 투명도 끌기 한 화면`, got.fade)
      console.log(`${name}, 붓을 뗀 뒤: ${got.end.toFixed(1)} ms`)
      expect(middle(got.brush)).toBeLessThan(16)
    })
    test('효과의 미리 보기와 적용', async () => {
      test.setTimeout(240_000)
      await create(3840, 2160)
      // 온통 한 색이면 실제보다 빠를 수 있다. 잡티를 흩뿌린다
      await w.evaluate(async () => {
        const { paint } = window.paintRig
        const c = new OffscreenCanvas(3840, 2160)
        const g = c.getContext('2d')!
        const image = g.createImageData(3840, 2160)
        const v = new Uint32Array(image.data.buffer)
        for (let i = 0; i < v.length; i++) v[i] = 0xff000000 | ((i * 2654435761) >>> 8)
        g.putImageData(image, 0, 0)
        await paint.files.layer('잡티', new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()), { x: 1920, y: 1080 })
        // 비치는 곳이 있으면 테두리와 돌리는 흐림이 할 일이 늘어난다
        await paint.select.shape({ type: 'oval', x: 900, y: 500, w: 2000, h: 1100 }, 'replace', '고르기', 'x')
        await paint.select.erase()
        await paint.select.none()
      })
      const list = await w.evaluate(async () => {
        const { paint } = window.paintRig
        const out: { id: string; open: number; drag: number[]; apply: number }[] = []
        for (const { id, params } of await paint.fx.table()) {
          const at = (i: number): { n: Record<string, number>; curve: [number, number][]; ink: string } => ({
            n: Object.fromEntries(params.map((p) => [p.key, p.min + ((p.max - p.min) * (20 + (i % 10))) / 60])),
            curve: [[0, 0], [100, 80 + i], [255, 255]], ink: '#e5484d'
          })
          const from = performance.now()
          await paint.fx.open(id, at(0), null)
          const open = performance.now() - from
          const drag: number[] = []
          for (let i = 1; i < 24; i++) {
            const t = performance.now()
            await paint.fx.set(at(i))
            drag.push(performance.now() - t)
            await new Promise(requestAnimationFrame)
          }
          const t = performance.now()
          await paint.fx.apply('효과', 'sparkles')
          out.push({ id, open, drag, apply: performance.now() - t })
          await paint.files.undo()
        }
        return out
      })
      for (const { id, open, drag, apply } of list) show(`${name}, ${id} (열기 ${open.toFixed(0)} ms, 4K 적용 ${apply.toFixed(0)} ms), 끌기`, drag)
      // GPU가 없으면 같은 작업자가 화면까지 그린다. 한 번 기다리는 시간에 그것이 함께 든다
      for (const { id, drag } of list) expect(middle(drag), id).toBeLessThan(args.length ? 25 : 16)
      expect(list.find((x) => x.id === 'blur')!.apply).toBeLessThan(1000)
    })
  })
}
