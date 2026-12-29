/** 아무렇게나 고치기. 고치기 전마다 그림의 점을 줄인 값을 돌려준다 */
import { w } from './paint-rig'

/** 씨앗이 같으면 늘 같은 일을 한다 */
const EDITS = `
  const { paint, state } = window.paintRig
  let n = seed
  const rnd = (m) => (n = (n * 48271) % 2147483647) % m
  const marks = []
  // 잠겼거나 글 레이어라 안 되는 일은 넘어간다
  const may = (p) => p.catch((e) => { if (e.name !== 'Refusal') throw e })
  for (let i = 0; i < count; i++) {
    marks.push(await paint.read.digest())
    const { w, h, layers: ids } = await new Promise((r) => setTimeout(() => r(state.getState().doc)))
    const l = ids[rnd(ids.length)]
    const kind = rnd(more ? 16 : 10)
    if (kind === 10) {
      const shape = { type: ['rect', 'oval'][rnd(2)], x: rnd(w), y: rnd(h), w: 20 + rnd(w), h: 20 + rnd(h) }
      await paint.select.shape(shape, ['replace', 'add', 'subtract'][rnd(3)], '고르기', 'x')
    }
    else if (kind === 11) {
      const at = await paint.move.handles(false)
      if (at) {
        const p = { ...at.pose, x: at.pose.x + rnd(99) - 50, y: at.pose.y + rnd(99) - 50 }
        const by = at.even ? 1.2 : 1
        await may(paint.move.to(p))
        await may(paint.move.to(rnd(2) ? p : { ...p, w: p.w * 1.2, h: p.h * (at.even ? by : 0.7), turn: p.turn + rnd(90) }))
        await paint.move.end('옮기기', 'move')
      }
    } else if (kind === 12) await may(paint.pour.fill(rnd(w), rnd(h), '#30a46c', 0.8, rnd(90), rnd(2) === 0))
    else if (kind === 13) {
      await may(paint.pour.blend({ from: { x: rnd(w), y: rnd(h) }, to: { x: rnd(w), y: rnd(h) }, start: '#e5484d', end: '#0090ff00', round: rnd(2) === 0 }))
      await may(paint.pour.end())
    } else if (kind === 14) {
      const what = rnd(4)
      if (what === 0) await paint.page.turn(1 + rnd(3))
      else if (what === 1) await paint.page.flip(rnd(2) === 0)
      else if (what === 2 && w > 700 && h > 500) await paint.page.crop({ x: rnd(80), y: rnd(80), w: w - 90, h: h - 90 })
      else await paint.page.canvas(w + 30, h + 20, [0.5, 0.5])
    } else if (kind === 15) await paint.notes.add({ kind: 'box', ink: '#111113', size: 1, x: rnd(w), y: rnd(h), w: 200, h: 90 }, 1, '도형', 'shapes')
    else if (kind < 6) {
      const tip = ['brush', 'pencil', 'eraser', 'stamp'][rnd(4)]
      const at = () => ({ x: rnd(w), y: rnd(h), pressure: 0.5, type: 'mouse' })
      const from = { x: rnd(200) - 100, y: rnd(200) - 100 }
      const ink = '#' + (rnd(0xffffff)).toString(16).padStart(6, '0')
      await may(paint.draw.begin({ tip, ink, size: 2 + rnd(120), hard: rnd(101) / 100, opacity: (1 + rnd(100)) / 100, steady: rnd(3) * 20, from }, at()))
      for (let j = rnd(5); j >= 0; j--) await may(paint.draw.move([at(), at()]))
      await may(paint.draw.end('긋기', 'brush'))
    } else if (kind === 6 && ids.length < 6) await paint.layers.add()
    else if (kind === 7) await paint.layers.patch(l.id, { opacity: (20 + rnd(80)) / 100, blend: ['normal', 'multiply', 'screen'][rnd(3)] }, '섞기', 'blend')
    else if (kind === 8) await paint.layers.shift(l.id, rnd(ids.length))
    else if (ids.length > 3) await paint.layers.mergeDown(ids[1 + rnd(ids.length - 1)].id)
    else await paint.layers.copy(l.id)
    await paint.layers.pick(l.id)
  }
  marks.push(await paint.read.digest())
  return marks
`
export const edit = (seed: number, count: number, more = false): Promise<string[]> =>
  w.evaluate(
    ([code, s, c, m]) => new Function('seed', 'count', 'more', `return (async () => {${code}})()`)(s, c, m) as Promise<string[]>,
    [EDITS, seed, count, more] as const
  )
