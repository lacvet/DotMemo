/** 모니터를 덮고 찍을 곳을 고르는 화면. 빨리 떠야 해서 React 없이 그린다 */
import type { Choice, Plan } from '../../../../../../shared/tools/capture-modes'
import { resolveTheme } from '../../../../../../shared/settings'
import { api } from '../../../../lib/api'
import { loadAppFont, shownFont } from '../../../../lib/app-font'
import s from '../cover/cover.module.css'
import { h } from '../cover/dom'
import { lens as lensOf } from '../cover/lens'
import { PICKERS } from '../cover/modes'
import { closeMenu, menuOpen, palette } from '../cover/palette'
import type { Picker, Stage } from '../cover/stage'
import { drawCursor } from '../cursor'
import { fitOf, step, toPicture } from '../model'
import { toPixels } from '../../common/raw'
import { tr } from '../../../../../../shared/i18n'

/** 앱과 같은 테마와 글꼴 */
function dress(settings: Record<string, string>): void {
  const root = document.documentElement
  root.dataset['theme'] = resolveTheme(settings, matchMedia('(prefers-color-scheme: dark)').matches)
  const font = shownFont(settings['v5_ui_font'])
  if (font) root.style.setProperty('--font-ui', `'${font}', ${getComputedStyle(root).getPropertyValue('--font-ui')}`)
}
const view = (): { width: number; height: number } => ({ width: innerWidth, height: innerHeight })

export async function mount(root: HTMLElement): Promise<void> {
  document.title = tr('찍을 곳 고르기')
  root.className = s['root']!
  loadAppFont()
  // 미리 만든 창은 여기서 쓸 때까지 기다린다. 팔레트와 설정은 그때의 것을 읽어야 해서 그 뒤에 청한다
  const frozen = await api.capture.frame()
  const [first, settings] = await Promise.all([api.capture.palette(), api.settings.all()])
  dress(settings)
  const { width, height, active } = frozen
  // 처음 초점은 화면에 둔다. 막대가 받으면 화살표가 겨눈 점 대신 막대에서 움직인다
  const canvas = h('canvas', { class: s['screen']!, width, height, tabindex: 0, role: 'application', 'aria-label': tr('얼린 화면. 화살표로 옮기고 Enter로 고릅니다.') })
  const pixels = new ImageData(toPixels(frozen).data, width, height)
  const c = canvas.getContext('2d')!
  /** 커서를 넣기로 했으면 고르는 동안에도 보여 준다 */
  const paint = (cursor: boolean): void => {
    c.putImageData(pixels, 0, 0)
    if (cursor && frozen.cursor) drawCursor(c, { ...frozen.cursor, scale: frozen.scale })
  }
  const lens = lensOf(canvas)
  const said = h('p', { class: s['said']!, role: 'status' })
  root.append(canvas, ...lens.els, said)

  let sent = false
  let waiting = false
  let picker: Picker
  const st: Stage = {
    root, active, palette: first,
    fit: fitOf(frozen, view()),
    at: { x: Math.round(width / 2), y: Math.round(height / 2) },
    here: active,
    later() {
      if (waiting) return
      waiting = true
      requestAnimationFrame(() => {
        waiting = false
        draw()
      })
    },
    say: (text) => { said.textContent = text },
    warn(text) {
      st.say(text)
      const help = bar?.el.querySelector('p')
      if (help) help.textContent = text
    },
    send(choice: Choice) {
      if (sent) return
      sent = true
      void api.capture.choose(choice).catch((e) => {
        sent = false
        // 고르던 것을 치우고 막대를 다시 보여야 까닭을 읽고 바로 다시 고를 수 있다
        enter()
        st.later()
        st.warn(e instanceof Error ? e.message : String(e))
      })
    },
    busy: (on) => { root.dataset['busy'] = String(on) }
  }
  const draw = (): void => {
    const text = picker.draw()
    lens.show(st.here && picker.lens, st.at, st.fit, text)
  }
  const cancel = (): void => void api.capture.cancel().catch(() => {})

  // ── 팔레트 ──
  const apply = (next: typeof first): void => {
    const was = st.palette
    st.palette = next
    if (was.cursor !== next.cursor) paint(next.cursor)
    if (was.mode !== next.mode) enter()
    bar?.update()
    st.later()
  }
  const tune = (change: Partial<Omit<Plan, 'last'>>): void => void api.capture.tune(change).then(apply, (e) => console.error(e))
  const bar = active ? palette(st, tune, cancel) : null
  const enter = (): void => {
    picker?.leave()
    st.busy(false)
    picker = PICKERS[st.palette.mode](st)
    root.dataset['aim'] = String(picker.lens)
    // 방식이 그린 것보다 팔레트가 위에 있어야 한다
    if (bar) {
      root.append(bar.el)
      bar.el.querySelector('p')!.textContent = picker.help
    }
  }
  api.on('tool:changed', () => void api.capture.palette().then(apply, () => {}))

  // ── 마우스 ──
  /** 팔레트나 목록 위인지. 그 위에서는 화면을 고르지 않는다 */
  const onUi = (e: Event): boolean => !!(e.target as Element | null)?.closest?.('[data-ui]')
  let down = false
  addEventListener('pointerdown', (e) => {
    if (onUi(e)) return
    if (e.button !== 0) return cancel()
    // 펼침을 닫으려고 누른 것이다
    if (menuOpen()) return closeMenu()
    canvas.focus()
    root.setPointerCapture(e.pointerId)
    down = true
    st.here = true
    st.at = toPicture({ x: e.clientX, y: e.clientY }, st.fit)
    picker.down?.()
    st.later()
  })
  addEventListener('pointermove', (e) => {
    st.here = down || !onUi(e)
    st.at = toPicture({ x: e.clientX, y: e.clientY }, st.fit)
    if (down) picker.move?.()
    st.later()
  })
  addEventListener('pointerup', (e) => {
    if (e.button !== 0 || !down) return
    down = false
    st.at = toPicture({ x: e.clientX, y: e.clientY }, st.fit)
    picker.up?.()
    st.later()
  })
  document.addEventListener('pointerleave', () => { if (!down) { st.here = false; st.later() } })
  addEventListener('contextmenu', (e) => e.preventDefault())
  addEventListener('resize', () => {
    st.fit = fitOf(frozen, view())
    bar?.place()
    st.later()
  })

  // ── 키 ──
  canvas.addEventListener('focus', () => picker.focus?.())
  const key = (e: KeyboardEvent): boolean => {
    if (e.target instanceof HTMLInputElement && e.key !== 'Escape') return true
    if (bar?.key(e)) return false
    if (e.key === 'Escape') cancel()
    else if (e.key === 'Tab' || (onUi(e) && (e.key === 'Enter' || e.code === 'Space'))) return true
    else if (picker.key?.(e)) return false
    else if (e.key === 'Enter') {
      st.here = true
      picker.enter?.()
    } else {
      const to = step(st.at, e.key, e.shiftKey, st.fit)
      if (!to) return true
      st.here = true
      st.at = to
      picker.move?.()
      st.later()
    }
    return false
  }
  addEventListener('keydown', (e) => { if (!e.isComposing && !key(e)) e.preventDefault() })

  paint(first.cursor)
  enter()
  bar?.update()
  if (!document.activeElement?.closest('[data-ui]')) canvas.focus()
  draw()
  // 그림이 화면에 올라간 뒤에 창을 보인다. 숨은 창에서는 rAF가 돌지 않으므로 바로 알린다
  await api.capture.painted()
}
