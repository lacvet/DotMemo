/** 설정의 '도구' 쪽에 있는 클립보드 모음. 꺼져 있으면 첫 줄만 보인다. 끄기, 모두 지우기, 기간 줄이기는 먼저 묻는다 */
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { ReactElement, ReactNode } from 'react'
import { type Msg, tr, trLater } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import { CLIP_PERIODS, type ClipBlock, type ClipPeriod, CLIPS_MOBILE, CLIPS_PICTURES, type ClipsState } from '../../../../shared/tools/clips'
import { api } from '../../lib/api'
import { fileSize } from '../../lib/format'
import { saveSetting } from '../../lib/platform'
import { useSettings } from '../../lib/queries'
import { toastError } from '../../lib/toast'
import { Button, confirm, Segmented, Switch } from '../../ui'

export interface ClipRowView { label: string; desc?: string; words?: Msg; control?: ReactNode; spot?: string; head?: string }

const QUERY = ['clips-settings']
const BLOCKED: Record<ClipBlock, () => string> = {
  company: () => tr('회사 정책이 클립보드 모음을 껐습니다'),
  'company-unread': () => tr('회사 정책 파일을 읽지 못했습니다'),
  windows: () => tr('회사가 윈도우의 클립보드 기록을 꺼 두었습니다'),
  'windows-unread': () => tr('회사가 막았는지 확인하지 못했습니다')
}
const periodName = (p: ClipPeriod): string => ({ quit: tr('앱을 끌 때까지'), '1': tr('1일'), '7': tr('7일'), '30': tr('30일') })[p]

/** 줄이는 것이면 지워질 것을 알리고 묻는다 */
async function shorter(from: ClipPeriod, to: ClipPeriod): Promise<boolean> {
  if (CLIP_PERIODS.indexOf(to) >= CLIP_PERIODS.indexOf(from)) return true
  const n = to === 'quit' ? 0 : await api.clips.expiring(to)
  if (to !== 'quit' && !n) return true
  return confirm({
    title: to === 'quit' ? tr('앱을 끌 때까지만 둘까요?') : tr('두는 기간을 {to}로 줄일까요?', { to: periodName(to) }),
    message: to === 'quit' ? tr('파일로 남기지 않습니다. 앱을 끄면 고정한 것까지 모두 지워집니다.') : tr('기간이 지난 {n}개를 바로 지웁니다. 되돌릴 수 없습니다. 고정한 것은 남습니다.', { n: num(n) }),
    confirmLabel: tr('줄이기@@기간'), danger: true
  })
}

/** shortcut: 여는 단축키를 정하는 칸 */
export function useClipRows(shortcut: ReactNode): ClipRowView[] {
  const settings = useSettings()
  const client = useQueryClient()
  // 켜고 끄는 일은 클립보드 모음의 창에서도 한다. 그 창에서 돌아오면 다시 읽는다
  const { data: x } = useQuery({ queryKey: [...QUERY, 'state'], queryFn: () => api.clips.state(), staleTime: 0, refetchOnMount: 'always', refetchOnWindowFocus: 'always' })
  const { data: used } = useQuery({ queryKey: [...QUERY, 'usage'], queryFn: () => api.clips.usage(), enabled: !!x?.on, staleTime: 0, refetchOnMount: 'always', refetchOnWindowFocus: 'always' })
  const run = (work: () => Promise<unknown>): void => void work().catch(toastError).finally(() => client.invalidateQueries({ queryKey: QUERY }))
  // 읽기 전에도 첫 줄은 둔다. 이 줄을 바로 연 화면이 찾을 자리가 있어야 한다
  if (!x) return [{ head: tr('클립보드 모음'), spot: 'clips', label: tr('복사한 것 모으기'), control: <span data-wait /> }]
  return rows(x, used, settings, shortcut, run)
}

function rows(
  x: ClipsState, used: { count: number; pins: number; bytes: number } | undefined, settings: Record<string, string>, shortcut: ReactNode,
  run: (work: () => Promise<unknown>) => void
): ClipRowView[] {
  const words = trLater('클립보드 복사 붙여넣기 모음 clipboard')
  const off = async (): Promise<void> => {
    // 회사가 막은 때는 이미 꺼진 것이라 지울지만 묻는다
    const title = x.block ? tr('모두 지울까요?') : tr('클립보드 모음을 끌까요?')
    const message = tr('모아 둔 것을 고정한 것까지 모두 지우고 클립보드 모음을 끕니다. 되돌릴 수 없습니다.')
    if (await confirm({ title, message, confirmLabel: tr('끄고 모두 지우기'), danger: true })) await api.clips.disable()
  }
  const first: ClipRowView = { head: tr('클립보드 모음'), spot: 'clips', label: tr('복사한 것 모으기'), words }
  if (x.block) {
    // 볼 수는 없어도 지울 수는 있다
    first.desc = BLOCKED[x.block]()
    if (x.stored) first.control = <Button onClick={() => run(off)}>{tr('모은 것 모두 지우기…')}</Button>
    return [first]
  }
  first.desc = x.on || x.stored ? tr('끄면 모은 것을 모두 지웁니다.') : tr('꺼져 있습니다. 켤 때 무엇이 남는지 먼저 보여 줍니다.')
  // 켜는 것은 무엇이 남는지 보이는 화면에서만 한다
  first.control = <Switch label={tr('복사한 것 모으기')} checked={x.on || x.stored} onChange={(on) => run(on ? () => api.clips.open() : off)} />
  if (!x.on) return [first]

  const toggle = (k: typeof CLIPS_PICTURES | typeof CLIPS_MOBILE, label: string, disabled = false): ReactElement => (
    <Switch label={label} checked={settings[k] === 'true' && !disabled} disabled={disabled} onChange={(on) => run(async () => saveSetting(k, String(on)))} />
  )
  const period = async (to: ClipPeriod): Promise<void> => {
    if (await shorter(x.period, to)) await api.clips.setPeriod(to)
  }
  const n = used?.count ?? x.count
  const pins = used?.pins ?? 0
  const erase = async (): Promise<void> => {
    const message = tr('고정한 것 {pins}개까지 모두 {n}개를 지웁니다. 되돌릴 수 없습니다.', { pins: num(pins), n: num(n) })
    if (await confirm({ title: tr('모두 지울까요?'), message, confirmLabel: tr('모두 지우기'), danger: true })) await api.clips.removeAll()
  }
  const note = x.shut
    ? tr('모아 둔 것을 열지 못했습니다. 지금 복사하는 것은 앱을 끌 때까지만 둡니다.')
    : x.period === 'quit' ? tr('파일로 남기지 않습니다. 앱을 끄면 고정한 것까지 모두 지워집니다.') : tr('지난 것은 앱이 켜져 있을 때 지웁니다. 고정한 것은 남습니다.')
  return [
    first,
    {
      label: tr('두는 기간'), words, desc: note,
      control: x.canKeep && !x.shut
        ? <Segmented label={tr('두는 기간')} value={x.period} options={CLIP_PERIODS.map((value) => ({ value, label: periodName(value) }))} onChange={(to) => run(() => period(to))} />
        : <span>{periodName(x.period)}</span>
    },
    {
      label: tr('그림도 모으기'), words,
      desc: x.pictures ? tr('그림은 합쳐서 200MB까지 둡니다. 넘으면 오래된 것부터 지웁니다.') : tr('회사 정책이 화면 캡처를 꺼 두어서, 복사한 그림도 남기지 않습니다.'),
      control: toggle(CLIPS_PICTURES, tr('그림도 모으기'), !x.pictures)
    },
    { label: tr('휴대전화 번호도 가리기'), words, desc: tr('옮겨 적는 일이 많아 처음에는 가리지 않습니다.'), control: toggle(CLIPS_MOBILE, tr('휴대전화 번호도 가리기')) },
    { label: tr('여는 단축키'), words, desc: tr('모으는 동안에만 씁니다.'), control: shortcut },
    {
      label: tr('모은 것'), words, desc: tr('{n}개 가운데 고정 {pins}개 · {size}', { n: num(n), pins: num(pins), size: fileSize(used?.bytes ?? 0) }),
      control: <Button disabled={!n} onClick={() => run(erase)}>{tr('모두 지우기…')}</Button>
    }
  ]
}
