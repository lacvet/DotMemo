/** 재생 단추와 진행 막대 */
import { el, iconButton, rename, setIcon } from './dom'
import { type Film, RATES } from './film'
import { clock } from './timeline'

export class Controls {
  readonly root: HTMLElement
  private readonly play: HTMLButtonElement
  private readonly full: HTMLButtonElement
  private readonly still = el('button', { type: 'button', class: 'word', title: '움직이지 않는 화면으로 한 장씩 봅니다' }, '한 장씩 보기')
  private readonly rate = el('button', { type: 'button', class: 'word rate' })
  private readonly bar = el('input', { type: 'range', min: '0', step: '10', value: '0', 'aria-label': '재생 위치' })
  private readonly marks = el('div', { class: 'marks', 'aria-hidden': 'true' })
  private readonly clock = el('span', { class: 'clock' })
  private chapter = -1

  constructor(private readonly film: Film, private readonly theater: HTMLElement) {
    this.play = iconButton('play', '재생', () => film.play())
    this.play.classList.add('main')
    this.full = iconButton('full', '전체 화면', () => this.screen())
    this.rate.addEventListener('click', () => {
      const i = RATES.indexOf(film.rate as (typeof RATES)[number])
      film.rate = RATES[(i + 1) % RATES.length]!
      this.update()
    })
    this.still.addEventListener('click', () => { film.still = !film.still; film.seek(film.time) })
    this.bar.addEventListener('input', () => film.seek(Number(this.bar.value)))
    this.root = el('div', { class: 'controls' },
      el('div', { class: 'progress' }, this.marks, this.bar),
      el('div', { class: 'row' },
        iconButton('back', '앞 장면', () => film.back()), this.play, iconButton('next', '다음 장면', () => film.next()), this.clock,
        el('span', { class: 'gap' }), this.still, this.rate, this.full))
    document.addEventListener('fullscreenchange', () => {
      const on = !!document.fullscreenElement
      setIcon(this.full, on ? 'small' : 'full')
      rename(this.full, on ? '전체 화면 끝내기' : '전체 화면')
    })
  }

  update(): void {
    const { film } = this
    const { track } = film
    if (this.chapter !== film.chapter) {
      this.chapter = film.chapter
      this.bar.max = String(track.length)
      const marks = track.scenes.slice(1).map((x) => el('i', { style: `left:${(x.at / track.length) * 100}%` }))
      this.marks.replaceChildren(...marks)
    }
    setIcon(this.play, film.playing ? 'pause' : film.ended ? 'again' : 'play')
    rename(this.play, film.playing ? '멈춤' : film.ended ? '처음부터 다시 보기' : '재생')
    this.still.setAttribute('aria-pressed', String(film.still))
    this.rate.textContent = `${film.rate}배`
    this.rate.setAttribute('aria-label', `재생 속도 ${film.rate}배`)
    this.bar.setAttribute('aria-valuetext', `${track.title}, 장면 ${film.scene + 1}/${track.scenes.length}`)
    this.time()
  }
  /** 재생하는 동안 자주 부른다 */
  time(): void {
    const { time, track } = this.film
    this.bar.value = String(time)
    this.bar.style.setProperty('--at', `${(time / track.length) * 100}%`)
    const text = `${clock(time)} / ${clock(track.length)}`
    if (this.clock.textContent !== text) this.clock.textContent = text
  }

  screen(): void {
    const done = document.fullscreenElement ? document.exitFullscreen() : this.theater.requestFullscreen()
    // 전체 화면을 막은 곳에서는 그대로 둔다
    done.catch(() => undefined)
  }
}
