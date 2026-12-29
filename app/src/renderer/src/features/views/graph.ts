/** 그래프 배치와 그리기. React와 무관하게 캔버스 하나를 관리한다. */
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type Simulation, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force'
import { showTitle } from '../../../../shared/day-title'
import type { GraphData } from '../../lib/api'

export interface GNode extends SimulationNodeDatum {
  id: string
  title: string
  icon: string | null
  projectId: string | null
  degree: number
  r: number
}
type GLink = SimulationLinkDatum<GNode> & { source: GNode; target: GNode }
export const radius = (degree: number): number => Math.min(22, 4 + Math.sqrt(degree) * 3)

/** 연결된 기록 표. 양방향으로 본다 */
export function neighbors(edges: GraphData['edges']): Map<string, Set<string>> {
  const m = new Map<string, Set<string>>()
  const add = (a: string, b: string): void => { const s = m.get(a); if (s) s.add(b); else m.set(a, new Set([b])) }
  for (const e of edges) { add(e.source, e.target); add(e.target, e.source) }
  return m
}
export function visibleGraph(data: GraphData, isolated: boolean): GraphData {
  const linked = new Set(data.edges.flatMap((e) => [e.source, e.target]))
  const nodes = isolated ? data.nodes : data.nodes.filter((n) => linked.has(n.id))
  const ids = new Set(nodes.map((n) => n.id))
  return { nodes, edges: data.edges.filter((e) => ids.has(e.source) && ids.has(e.target)) }
}

const LABEL = 22
export class GraphCanvas {
  private nodes: GNode[] = []
  private links: GLink[] = []
  private byId = new Map<string, GNode>()
  private near = new Map<string, Set<string>>()
  private sim: Simulation<GNode, undefined> | null = null
  private ctx: CanvasRenderingContext2D
  private view = { x: 0, y: 0, k: 1 }
  private raf = 0
  private touched = false
  private colors = { text: '', muted: '', edge: '', hot: '', bg: '', none: '' }
  private projectColor: (id: string | null) => string | undefined = () => undefined
  selected: string | null = null
  private hover: string | null = null
  private match: ReadonlySet<string> | null = null
  private probe: HTMLElement
  private stops: (() => void)[] = []

  constructor(private el: HTMLCanvasElement, private on: { select: (id: string | null) => void; open: (id: string) => void }) {
    this.ctx = el.getContext('2d')!
    this.probe = document.createElement('span')
    this.probe.hidden = true
    el.parentElement!.append(this.probe)
    this.theme()
    const mo = new MutationObserver(() => this.theme())
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    const ro = new ResizeObserver(() => this.resize())
    ro.observe(el)
    this.stops.push(() => mo.disconnect(), () => ro.disconnect())
    this.listen('wheel', (e) => this.wheel(e), { passive: false })
    this.listen('pointerdown', (e) => this.down(e))
    this.listen('pointermove', (e) => { if (!e.buttons) this.setHover(this.hit(e.offsetX, e.offsetY)?.id ?? null) })
    this.listen('pointerleave', () => this.setHover(null))
    this.listen('dblclick', (e) => { const n = this.hit(e.offsetX, e.offsetY); if (n) on.open(n.id) })
    this.listen('keydown', (e) => this.key(e))
  }
  private listen<K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions): void {
    this.el.addEventListener(k, f, o)
    this.stops.push(() => this.el.removeEventListener(k, f))
  }
  destroy(): void {
    this.sim?.stop()
    cancelAnimationFrame(this.raf)
    this.stops.forEach((f) => f())
    this.probe.remove()
  }

  setData(data: GraphData, projectColor: (id: string | null) => string | undefined): void {
    this.projectColor = projectColor
    const old = this.byId
    const fresh = !old.size
    // 데이터가 갱신돼도 이미 놓인 자리는 유지한다
    this.nodes = data.nodes.map((n) => { const p = old.get(n.id); return { ...n, r: radius(n.degree), ...(p ? { x: p.x, y: p.y, fx: p.fx, fy: p.fy } : {}) } })
    this.byId = new Map(this.nodes.map((n) => [n.id, n]))
    this.links = data.edges.map((e) => ({ source: this.byId.get(e.source)!, target: this.byId.get(e.target)! }))
    this.near = neighbors(data.edges)
    const big = this.nodes.length > 1500
    this.sim?.stop()
    this.sim = forceSimulation(this.nodes)
      .force('link', forceLink<GNode, GLink>(this.links).distance((l) => 40 + l.source.r + l.target.r).strength(0.5))
      .force('charge', forceManyBody<GNode>().strength((n) => -60 - n.r * 6).theta(big ? 1.2 : 0.9).distanceMax(big ? 260 : 500))
      .force('x', forceX<GNode>().strength(big ? 0.06 : 0.04))
      .force('y', forceY<GNode>().strength(big ? 0.06 : 0.05))
      .force('collide', forceCollide<GNode>((n) => n.r + 3).iterations(1))
      .alphaDecay(big ? 0.05 : 0.025)
      .stop()
    if (fresh) {
      // 처음에는 어느 정도 펼친 모습부터 보여 준다
      const end = performance.now() + 120
      for (let i = 0; i < 120 && performance.now() < end; i++) this.sim.tick()
      this.fit()
    } else this.sim.alpha(0.3)
    this.loop()
  }
  private loop(): void {
    cancelAnimationFrame(this.raf)
    const step = (): void => {
      const s = this.sim
      if (!s) return
      const run = s.alpha() > s.alphaMin()
      if (run) {
        s.tick()
        if (!this.touched) this.fit(false)
      }
      this.draw()
      if (run) this.raf = requestAnimationFrame(step)
    }
    this.raf = requestAnimationFrame(step)
  }
  private heat(a: number): void {
    if (!this.sim) return
    this.sim.alpha(Math.max(this.sim.alpha(), a))
    this.loop()
  }

  highlight(match: ReadonlySet<string> | null): void { this.match = match; this.draw() }
  select(id: string | null, center = false): void {
    this.selected = id
    const n = id ? this.byId.get(id) : null
    if (center && n) {
      this.touched = true
      this.view.k = Math.max(this.view.k, 1)
      this.view.x = this.el.clientWidth / 2 - (n.x ?? 0) * this.view.k
      this.view.y = this.el.clientHeight / 2 - (n.y ?? 0) * this.view.k
    }
    this.draw()
  }
  zoom(f: number, cx = this.el.clientWidth / 2, cy = this.el.clientHeight / 2): void {
    this.touched = true
    const k = Math.max(0.08, Math.min(5, this.view.k * f))
    const r = k / this.view.k
    this.view = { k, x: cx - (cx - this.view.x) * r, y: cy - (cy - this.view.y) * r }
    this.draw()
  }
  fit(redraw = true): void {
    if (!this.nodes.length) { this.draw(); return }
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
    for (const n of this.nodes) { x0 = Math.min(x0, n.x! - n.r); y0 = Math.min(y0, n.y! - n.r); x1 = Math.max(x1, n.x! + n.r); y1 = Math.max(y1, n.y! + n.r) }
    const w = this.el.clientWidth
    const h = this.el.clientHeight
    const k = Math.max(0.08, Math.min(1.4, 0.88 * Math.min(w / (x1 - x0 + 40), h / (y1 - y0 + 60))))
    this.view = { k, x: w / 2 - ((x0 + x1) / 2) * k, y: h / 2 - ((y0 + y1) / 2) * k }
    if (redraw) { this.touched = false; this.draw() }
  }

  private wheel(e: WheelEvent): void {
    e.preventDefault()
    this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.offsetX, e.offsetY)
  }
  private hit(x: number, y: number): GNode | null {
    const { view: v } = this
    const gx = (x - v.x) / v.k
    const gy = (y - v.y) / v.k
    // 작은 점도 누르기 쉽도록 화면 기준 최소 10px까지 넓혀 본다
    const pad = 10 / v.k
    let best: GNode | null = null
    let dist = Infinity
    for (const n of this.nodes) {
      const d = Math.hypot(n.x! - gx, n.y! - gy)
      if (d < Math.max(n.r + 3 / v.k, pad) && d < dist) { best = n; dist = d }
    }
    return best
  }
  private setHover(id: string | null): void {
    if (this.hover === id) return
    this.hover = id
    this.el.dataset['hot'] = String(!!id)
    this.draw()
  }
  private down(e: PointerEvent): void {
    if (e.button !== 0) return
    const n = this.hit(e.offsetX, e.offsetY)
    const from = { x: e.offsetX, y: e.offsetY, vx: this.view.x, vy: this.view.y }
    let moved = false
    this.el.setPointerCapture(e.pointerId)
    const move = (m: PointerEvent): void => {
      const dx = m.offsetX - from.x
      const dy = m.offsetY - from.y
      if (!moved && Math.hypot(dx, dy) < 4) return
      moved = true
      this.touched = true
      this.el.dataset['drag'] = 'true'
      if (n) {
        n.fx = (m.offsetX - this.view.x) / this.view.k
        n.fy = (m.offsetY - this.view.y) / this.view.k
        this.heat(0.3)
      } else { this.view.x = from.vx + dx; this.view.y = from.vy + dy; this.draw() }
    }
    const up = (): void => {
      this.el.removeEventListener('pointermove', move)
      this.el.removeEventListener('pointerup', up)
      this.el.removeEventListener('pointercancel', up)
      this.el.dataset['drag'] = 'false'
      if (!moved) this.on.select(n?.id ?? null)
      // 놓은 자리에 고정하지 않고 다시 자연스럽게 섞이게 한다
      if (n) { n.fx = null; n.fy = null }
    }
    this.el.addEventListener('pointermove', move)
    this.el.addEventListener('pointerup', up)
    this.el.addEventListener('pointercancel', up)
  }
  private key(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const pan: Record<string, [number, number]> = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }
    const p = pan[e.key]
    if (p) { this.touched = true; this.view.x += p[0]; this.view.y += p[1]; this.draw() }
    else if (e.key === '+' || e.key === '=') this.zoom(1.25)
    else if (e.key === '-') this.zoom(0.8)
    else if (e.key === '0') this.fit()
    else if (e.key === 'Escape' && this.selected) this.on.select(null)
    else if (e.key === 'Enter' && this.selected) this.on.open(this.selected)
    else return
    e.preventDefault()
    e.stopPropagation()
  }

  private css(v: string): string {
    this.probe.style.color = v
    return getComputedStyle(this.probe).color
  }
  private paint = new Map<string, string>()
  private theme(): void {
    this.paint.clear()
    this.colors = { text: this.css('var(--text)'), muted: this.css('var(--text-muted)'), edge: this.css('var(--text-3)'), hot: this.css('var(--accent)'), bg: this.css('var(--bg)'), none: this.css('var(--text-3)') }
    this.draw()
  }
  private resize(): void {
    const d = window.devicePixelRatio || 1
    this.el.width = Math.round(this.el.clientWidth * d)
    this.el.height = Math.round(this.el.clientHeight * d)
    if (this.touched) this.draw()
    else this.fit()
  }
  private draw(): void {
    const { ctx, view: v, colors: c } = this
    const d = window.devicePixelRatio || 1
    const w = this.el.clientWidth
    const h = this.el.clientHeight
    ctx.setTransform(d, 0, 0, d, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const focus = this.hover ?? this.selected
    const near = focus ? this.near.get(focus) : null
    const lit = (id: string): boolean => (focus ? id === focus || !!near?.has(id) : this.match ? this.match.has(id) : true)
    ctx.translate(v.x, v.y)
    ctx.scale(v.k, v.k)

    ctx.lineWidth = 1 / v.k
    ctx.strokeStyle = c.edge
    ctx.globalAlpha = focus || this.match ? 0.15 : 0.45
    ctx.beginPath()
    for (const l of this.links) { ctx.moveTo(l.source.x!, l.source.y!); ctx.lineTo(l.target.x!, l.target.y!) }
    ctx.stroke()
    if (focus) {
      ctx.globalAlpha = 0.9
      ctx.strokeStyle = c.hot
      ctx.lineWidth = 1.5 / v.k
      ctx.beginPath()
      for (const l of this.links) if (l.source.id === focus || l.target.id === focus) { ctx.moveTo(l.source.x!, l.source.y!); ctx.lineTo(l.target.x!, l.target.y!) }
      ctx.stroke()
    }
    // 같은 색끼리 한 번에 칠한다
    for (const on of [false, true]) {
      ctx.globalAlpha = on ? 1 : 0.18
      const groups = new Map<string, GNode[]>()
      for (const n of this.nodes) {
        if (lit(n.id) !== on) continue
        const col = this.projectColor(n.projectId) ?? c.none
        const g = groups.get(col)
        if (g) g.push(n)
        else groups.set(col, [n])
      }
      for (const [col, list] of groups) {
        ctx.fillStyle = col
        ctx.beginPath()
        for (const n of list) { ctx.moveTo(n.x! + n.r, n.y!); ctx.arc(n.x!, n.y!, n.r, 0, Math.PI * 2) }
        ctx.fill()
      }
    }
    ctx.globalAlpha = 1
    const sel = this.selected ? this.byId.get(this.selected) : null
    if (sel) {
      ctx.strokeStyle = c.hot
      ctx.lineWidth = 2 / v.k
      ctx.beginPath()
      ctx.arc(sel.x!, sel.y!, sel.r + 3 / v.k, 0, Math.PI * 2)
      ctx.stroke()
    }

    ctx.setTransform(d, 0, 0, d, 0, 0)
    ctx.font = `12px ${getComputedStyle(this.el).fontFamily}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.lineWidth = 3
    ctx.strokeStyle = c.bg
    ctx.lineJoin = 'round'
    // 겹치는 이름표는 연결이 많은 쪽만 남긴다
    const used = new Set<string>()
    const list = this.nodes.filter((n) => { const x = n.x! * v.k + v.x; const y = n.y! * v.k + v.y; return x > -60 && x < w + 60 && y > -20 && y < h + 20 && (lit(n.id) || n.id === focus) })
    const strong = (n: GNode): number => (n.id === focus ? 1e6 : focus && near?.has(n.id) ? 1e5 : 0) + n.degree
    list.sort((a, b) => strong(b) - strong(a))
    let count = 0
    for (const n of list) {
      if (count > 250 || (strong(n) < 1e5 && !this.match && n.r * v.k < 5)) break
      const x = n.x! * v.k + v.x
      const y = (n.y! + n.r) * v.k + v.y + 4
      const text = `${n.icon ? `${n.icon} ` : ''}${showTitle(n.title)}`
      const label = text.length > LABEL ? `${text.slice(0, LABEL)}…` : text
      const tw = ctx.measureText(label).width
      const cells: string[] = []
      for (let i = Math.floor((x - tw / 2) / 24); i <= Math.floor((x + tw / 2) / 24); i++) cells.push(`${i}:${Math.floor(y / 16)}`, `${i}:${Math.floor((y + 14) / 16)}`)
      if (n.id !== focus && cells.some((k) => used.has(k))) continue
      cells.forEach((k) => used.add(k))
      ctx.fillStyle = n.id === focus || near?.has(n.id) ? c.text : c.muted
      ctx.strokeText(label, x, y)
      ctx.fillText(label, x, y)
      count++
    }
  }
}
