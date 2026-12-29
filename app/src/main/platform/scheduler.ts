/**
 * 알림·반복 기록·휴지통 정리. 시각은 host.now로만 읽고 Electron에 의존하지 않는다.
 * 절전에서는 타이머가 멈추므로 최대 1분마다 다시 계산하고, 깨어나면 poke()로 바로 확인한다.
 */
import { DEFAULT_MINUTES } from '../../shared/task-time'
import { addDays, localDate } from '../../shared/text'
import type { PlanAlert, Reminder } from '../../shared/types'
import type { Core } from '../core'
import { tr } from '../../shared/i18n'

export interface SchedulerHost {
  now(): Date
  /** late: 앱이 꺼져 있거나 절전 중이라 제때 울리지 못한 알림 */
  notify(items: Reminder[], late: boolean): void
  /** 시간을 정한 할 일과 회의를 몇 분 전에 알릴지. null이면 알리지 않는다 */
  planMinutes(): number | null
  notifyPlans(items: PlanAlert[]): void
  trashDays(): number
  onError(task: string, e: unknown): void
}

export const SNOOZE_MINUTES = 5
const MAX_WAIT = 60_000
/** 이보다 늦었으면 놓친 알림으로 본다 */
const LATE = 90_000
/** 이미 울린 알림: { 알림id: 울린 예정 시각 }. 시각을 바꾸면 다시 울린다 */
const SEEN_KEY = 'v5_reminders_notified'
/** 이미 알린 할 일과 회의: { id: 시작하는 때 }. 하루가 지나면 지운다 */
const PLAN_SEEN_KEY = 'v5_plan_alerts_seen'
const DAY = 86_400_000
const time = (iso: string): number => new Date(iso).getTime()

export class Scheduler {
  private timer: ReturnType<typeof setTimeout> | undefined
  private running = false
  private recurringDay = ''
  private trashDay = ''
  private startedAt = 0
  /** 이번 실행에서 울렸고 아직 처리하지 않은 알림 */
  readonly pending = new Set<string>()
  /** 오늘과 내일의 시간을 정한 일. 데이터베이스에는 알림을 만들지 않는다 */
  private plans: PlanAlert[] = []
  private plannedAt = 0
  private plansRung: PlanAlert[] = []
  private soon: ReturnType<typeof setTimeout> | undefined

  constructor(private core: Core, private host: SchedulerHost) {}

  start(): void {
    this.running = true
    this.startedAt = this.host.now().getTime()
    this.poke()
  }
  stop(): void {
    this.running = false
    clearTimeout(this.timer)
    clearTimeout(this.soon)
    this.soon = undefined
  }

  /** 데이터가 바뀌었거나 절전에서 깨어났을 때 다시 계산한다 */
  poke(): void {
    if (!this.running) return
    clearTimeout(this.timer)
    this.guard(tr('반복 기록'), () => this.runRecurring())
    this.guard(tr('알림'), () => this.runReminders())
    this.guard(tr('미리 알림'), () => this.runPlans())
    this.guard(tr('휴지통 정리'), () => this.runTrash())
    this.timer = setTimeout(() => this.poke(), this.nextDelay())
  }

  private guard(task: string, fn: () => void): void {
    try {
      fn()
    } catch (e) {
      this.host.onError(task, e)
    }
  }

  private nextDelay(): number {
    let wait = MAX_WAIT
    this.guard(tr('알림'), () => {
      const now = this.host.now().getTime()
      for (const r of this.core.reminders.list()) {
        const d = new Date(r.remindAt).getTime() - now
        if (d > 0 && d < wait) wait = d
      }
      const lead = this.host.planMinutes()
      if (lead === null) return
      for (const p of this.plans) {
        const d = time(p.start) - lead * 60_000 - now
        if (d > 0 && d < wait) wait = d
      }
    })
    return wait
  }

  private runRecurring(): void {
    // 같은 날 중복 생성은 RecurringRepo가 last_run_at으로 막는다. 규칙이 바뀌면 recurringChanged()가 다시 돌린다
    const now = this.host.now()
    const today = localDate(now)
    if (this.recurringDay === today) return
    this.core.recurring.runDue(now)
    this.recurringDay = today
  }
  recurringChanged(): void {
    this.recurringDay = ''
    this.poke()
  }

  private runReminders(): void {
    const now = this.host.now()
    const due = this.core.reminders.due(now)
    const seen = this.readSeen(SEEN_KEY)
    const fresh = due.filter((r) => seen[r.id] !== r.remindAt)
    const ids = new Set(due.map((r) => r.id))
    for (const id of this.pending) if (!ids.has(id)) this.pending.delete(id)
    if (!fresh.length) return
    // 먼저 기록해 두어야 알림 도중 앱이 꺼져도 같은 알림이 되풀이되지 않는다
    this.writeSeen(SEEN_KEY, due.map((r) => [r.id, r.remindAt]))
    for (const r of fresh) this.pending.add(r.id)
    const isLate = (r: Reminder): boolean => now.getTime() - new Date(r.remindAt).getTime() > LATE
    const late = fresh.filter(isLate)
    const onTime = fresh.filter((r) => !isLate(r))
    if (late.length) this.host.notify(late, true)
    if (onTime.length) this.host.notify(onTime, false)
  }
  private readSeen(key: string): Record<string, string> {
    try {
      return JSON.parse(this.core.settings.get(key, '{}')) as Record<string, string>
    } catch {
      return {}
    }
  }
  private writeSeen(key: string, seen: [string, string][]): void {
    this.core.db.run('INSERT OR REPLACE INTO app_settings(key,value) VALUES(?,?)', [key, JSON.stringify(Object.fromEntries(seen))])
  }

  private runPlans(): void {
    const now = this.host.now().getTime()
    // 막 켰거나 절전에서 깨어났으면 있는 일을 모두 알던 것으로 본다
    const known = now - this.plannedAt > MAX_WAIT + LATE ? null : new Map(this.plans.map((p) => [p.id, p.start]))
    this.plannedAt = now
    this.plans = this.core.tasks.timed(localDate(new Date(now - LATE)), addDays(localDate(new Date(now)), 1))
    const lead = this.host.planMinutes()
    if (lead === null) return
    const seen = this.readSeen(PLAN_SEEN_KEY)
    const due = this.plans.filter((p) => time(p.start) - lead * 60_000 <= now && now - time(p.start) <= LATE && seen[p.id] !== p.start)
    if (!due.length) return
    this.writeSeen(PLAN_SEEN_KEY, [...Object.entries(seen).filter(([, start]) => now - time(start) < DAY), ...due.map((p): [string, string] => [p.id, p.start])])
    // 알릴 때가 이미 지난 일을 방금 적었으면 알리지 않는다. 적자마자 알림이 뜨면 방해가 된다
    const fresh = known ? due.filter((p) => known.get(p.id) === p.start) : due
    if (!fresh.length) return
    this.plansRung = [...this.pendingPlans(), ...fresh]
    this.host.notifyPlans(fresh)
  }
  /** 이번 실행에서 알렸고, 시작한 지 한 시간이 지나지 않은 일 */
  pendingPlans(): PlanAlert[] {
    const now = this.host.now().getTime()
    return this.plansRung.filter((p) => now - time(p.start) < DEFAULT_MINUTES * 60_000)
  }
  /** 글을 쓰는 동안 여러 번 불리므로 1초 뒤에 한 번만 다시 계산한다 */
  plansChanged(): void {
    if (this.running) this.soon ??= setTimeout(() => { this.soon = undefined; this.poke() }, 1000)
  }

  private runTrash(): void {
    const now = this.host.now()
    const today = localDate(now)
    // 시작 직후에는 안전 백업이 먼저 끝나도록 미룬다
    if (this.trashDay === today || now.getTime() - this.startedAt < MAX_WAIT) return
    this.trashDay = today
    try {
      this.core.attachments.expireTrash(now)
      const days = this.host.trashDays()
      if (days > 0) this.core.emptyTrash(days)
    } finally {
      // 예전 버전으로 지운 그림의 자료도 여기서 치운다. 휴지통을 비우지 못한 날에도 한다
      this.sweepLayers()
    }
  }
  private sweepLayers(): void {
    void this.core.attachments.sweepLayers().catch((e: unknown) => console.error('레이어 자료를 치우지 못했습니다', e))
    void this.core.pictureDrafts.sweep(this.host.now()).catch((e: unknown) => console.error('이어 하기 파일을 치우지 못했습니다', e))
  }

  snooze(id: string): void {
    this.core.reminders.update(id, { remindAt: new Date(this.host.now().getTime() + SNOOZE_MINUTES * 60_000).toISOString() })
    this.poke()
  }
  complete(id: string): void {
    this.core.reminders.update(id, { isDone: true })
    this.poke()
  }
}
