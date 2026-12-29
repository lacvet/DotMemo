/** 보던 자리에서 다시 열기. 탭을 닫거나 앱을 껐다 켜도 기록마다 마지막으로 보던 줄에서 연다 */
import { type RefObject, useLayoutEffect } from 'react'
import { titleDate } from '../../../../shared/day-title'
import { placeOf, type Place } from '../../../../shared/places'
import { api, type Entry } from '../../lib/api'
import { localDate } from '../../lib/format'
import { queryClient } from '../../lib/queries'
import { editorIn } from '../editor'

/** 늦게 뜨는 그림이 자리를 밀어내는 동안 기다리는 시간 */
const SETTLE = 1500
const MOVES = ['wheel', 'keydown', 'pointerdown'] as const

/** 적어 둔 줄이 화면 맨 위에 오게 하고, 본문이 다 그려질 때까지 지킨다. 사용자나 다른 기능이 화면을 움직이면 그만둔다 */
function hold(el: HTMLElement, place: Place): { stop: () => void; busy: () => boolean } {
  const until = performance.now() + SETTLE
  let frame = 0
  let reached = false
  let was = { top: -1, height: 0 }
  let where: (() => number | null) | null | undefined
  const stop = (): void => {
    cancelAnimationFrame(frame)
    for (const e of MOVES) el.removeEventListener(e, stop)
  }
  const tick = (): void => {
    if (was.top >= 0 && Math.abs(el.scrollTop - was.top) > 2 && el.scrollHeight === was.height) {
      stop()
      return
    }
    where ??= editorIn(el)?.seek(place)
    const y = where?.()
    if (where === null || y === null) {
      reached = true
      stop()
      return
    }
    if (y !== undefined) {
      const by = y - el.getBoundingClientRect().top
      if (Math.abs(by) > 1) el.scrollTop += by
      was = { top: el.scrollTop, height: el.scrollHeight }
      reached = true
    }
    if (performance.now() < until) frame = requestAnimationFrame(tick)
    else stop()
  }
  for (const e of MOVES) el.addEventListener(e, stop, { passive: true })
  tick()
  return { stop, busy: () => !reached }
}

/** 오늘 일지는 늘 처음부터 연다 */
const isToday = (e: Entry): boolean => e.entryDate === localDate() && titleDate(e.title) === e.entryDate

const stored = (): string => queryClient.getQueryData<Record<string, string>>(['settings'])?.['v5_places'] ?? ''
/** 방금 떠난 자리. 저장한 값이 설정에 다시 읽혀 오기 전에 같은 기록을 열면 이것을 쓴다 */
const left = new Map<string, { raw: string; place: Place | null }>()
function placeNow(id: string): Place | null {
  const raw = stored()
  const just = left.get(id)
  return just?.raw === raw ? just.place : placeOf(raw, id)
}

/** first: 이 탭에서 처음 열었고 따로 갈 자리도 없는지. 떠날 때와 앱을 끌 때만 적는다 */
export function usePlace(ref: RefObject<HTMLDivElement | null>, entry: Entry, first: () => boolean): void {
  // biome-ignore lint/correctness/useExhaustiveDependencies: 기록을 열고 떠날 때만 움직인다. 제목이나 본문을 고쳤다고 다시 가지 않는다
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || entry.deletedAt) return
    const saved = first() && !isToday(entry) ? placeNow(entry.id) : null
    const going = saved && hold(el, saved)
    const keep = (): void => {
      const editor = editorIn(el)
      // 아직 다 그려지지 않았으면 적어 둔 자리를 지우지 않는다
      if (!editor || going?.busy()) return
      const place = el.scrollTop > 0 ? editor.placeAt(el.getBoundingClientRect().top) : null
      left.set(entry.id, { raw: stored(), place })
      // 앱이 잠겼으면 적지 못한다. 잠금을 풀고 이 기록을 떠날 때 다시 적는다
      void api.entries.keepPlace(entry.id, place).catch(() => {})
    }
    const hidden = (): void => { if (document.hidden) keep() }
    window.addEventListener('beforeunload', keep)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      going?.stop()
      keep()
      window.removeEventListener('beforeunload', keep)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [ref, entry.id])
}
