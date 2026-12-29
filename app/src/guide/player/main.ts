/** 움직이는 설명서의 시작점. 자료를 꺼내 재생기를 조립한다 */
import { Chapters } from './chapters'
import { caption } from './caption'
import { Controls } from './controls'
import { credits } from './credits'
import { el, iconButton, setIcon } from './dom'
import { Film } from './film'
import { listen } from './keys'
import { edition, reel, loadFonts } from './library'
import { Stage } from './stage'
import { lookAt } from './timeline'
import './style.css'

loadFonts('SNotion Guide KR')
const { tracks, version } = edition()
const film = new Film(tracks, () => update())

// ── 조립 ──
const cover = el('button', { type: 'button', class: 'cover', 'aria-label': '재생' }, el('span', { class: 'disc' }))
setIcon(cover.firstElementChild as HTMLElement, 'play')
cover.addEventListener('click', () => film.play())
const stage = new Stage(cover, () => draw())
const say = el('p', { class: 'say', 'aria-live': 'polite' })
const theater = el('main', { class: 'theater' })
const controls = new Controls(film, theater)
theater.append(stage.root, say, controls.root)
const list = (open: boolean): void => { shell.dataset['list'] = open ? 'open' : 'closed' }
const chapters = new Chapters(tracks, credits(), (i) => { film.open(i, true); list(false) })
const toggle = iconButton('list', '장 목록', () => list(shell.dataset['list'] !== 'open'))
toggle.classList.add('toggle')
const now = el('span', { class: 'now' })
const head = el('header', {}, toggle, el('h1', {}, 'DotMemo 움직이는 설명서'), now, el('span', { class: 'version' }, `버전 ${version}`))
const shell = el('div', { class: 'shell', 'data-list': 'closed' }, head, chapters.root, theater)
document.body.append(shell)
listen(film, () => controls.screen())

// ── 그리기 ──
/** 지금 무대에 올린 장. 장을 바꾸면 자료를 푸는 동안 앞의 화면을 둔다 */
let on = -1
let loading = -1
function prepare(i: number): boolean {
  if (on === i) return true
  if (loading === i) return false
  loading = i
  void reel(tracks[i]!.id).then((r) => {
    if (loading !== i) return
    stage.open(r, film.track.windows)
    on = i
    loading = -1
    update()
  })
  return false
}
function draw(): void {
  if (prepare(film.chapter)) stage.show(lookAt(film.track, film.shown), film.playing)
  controls.time()
}
let said = ''
/** 장, 장면, 재생 여부가 바뀌었을 때 */
function update(): void {
  const { track, scene } = film
  const key = `${film.chapter} ${scene}`
  if (key !== said) {
    said = key
    say.replaceChildren(...caption(track.scenes[scene]!.say))
    stage.describe(`${track.title}, ${scene + 1}번째 장면. ${say.textContent}`)
    now.textContent = track.title
  }
  cover.hidden = film.playing || film.time > 0
  chapters.mark(film.chapter)
  controls.update()
  draw()
  if (film.playing && !loop) loop = requestAnimationFrame(run)
}
let loop = 0
function run(t: number): void {
  loop = 0
  if (!film.playing) return
  // 자료를 아직 푸는 중이면 시계를 세워 둔다
  if (prepare(film.chapter)) {
    const before = film.scene
    film.tick(t)
    if (film.scene !== before) update()
    // 다음 장으로 넘어갈 때 기다리지 않게 미리 푼다
    const next = tracks[film.chapter + 1]
    if (next && film.track.length - film.time < 5000) void reel(next.id)
  }
  draw()
  if (film.playing) loop = requestAnimationFrame(run)
}

// ── 바깥에서 오는 것 ──
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const follow = (): void => { film.still = calm.matches; update() }
calm.addEventListener('change', follow)
const jump = (): void => {
  const i = tracks.findIndex((t) => t.id === location.hash.slice(1))
  if (i >= 0) film.open(i)
}
addEventListener('hashchange', jump)
jump()
follow()
