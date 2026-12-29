/**
 * 글이 앱 밖으로 나가기 전에 개인정보로 보이는 번호가 있는지 확인한다. 막지 않고 알리며, 고른 종류를 가려서 보낼 수 있다.
 * 찾은 값은 로그와 설정에 남기지 않는다. 찾는 규칙(shared/privacy)과 창은 쓸 때 읽는다.
 */
import { lazy, type ReactElement, Suspense, useEffect } from 'react'
import { create } from 'zustand'
import type { PrivacyReport } from '../../../../shared/privacy'
import { alertKinds, type PrivacyKind } from '../../../../shared/privacy-kinds'
import { DEFAULT_SETTINGS } from '../../../../shared/settings'
import { api } from '../../lib/api'
import { localDate } from '../../lib/format'
import { queryClient } from '../../lib/queries'

export type How = '내보내기' | '복사' | '인쇄' | '보내기'
export interface Ask {
  report: PrivacyReport
  how: How
  /** 가릴 종류. 빈 것이면 그대로 보내고, null이면 그만둔다 */
  done(kinds: PrivacyKind[] | null): void
}
export const useAsk = create<{ ask: Ask | null }>()(() => ({ ask: null }))
const PrivacyDialog = lazy(() => import('./PrivacyDialog'))

/** 잠기면 사라진다. 묻던 것은 그만둔 것으로 본다 */
export function PrivacyHost(): ReactElement | null {
  const ask = useAsk((x) => x.ask)
  useEffect(() => stop, [])
  return ask && <Suspense><PrivacyDialog {...ask} /></Suspense>
}

const stop = (): void => useAsk.getState().ask?.done(null)
const setting = (k: 'v5_privacy_check' | 'v5_privacy_off'): string => queryClient.getQueryData<Record<string, string>>(['settings'])?.[k] ?? DEFAULT_SETTINGS[k]
const isOff = (): boolean => setting('v5_privacy_check') === 'false'
async function confirm(report: PrivacyReport, how: How): Promise<PrivacyKind[] | null> {
  const { worthAsking } = await import('../../../../shared/privacy')
  if (!worthAsking(report, alertKinds(setting('v5_privacy_off')))) return []
  // 창이 뜬 채 다른 것을 또 내보내면 앞의 것은 그만둔다
  stop()
  return new Promise((r) => useAsk.setState({ ask: { report, how, done: (kinds) => { useAsk.setState({ ask: null }); r(kinds) } } }))
}
/** 내보낼 기록을 확인하고 가릴 종류를 돌려준다. 그만두면 null */
export async function checkEntries(ids: string[]): Promise<PrivacyKind[] | null> {
  return isOff() ? [] : confirm(await api.exporter.privacy(ids), '내보내기')
}
/** CSV로 저장하거나 칸으로 복사할 표를 확인하고, 고른 종류를 가린 표를 돌려준다. 첫 줄은 열 이름이다. 줄마다 기록 하나이면 title 대신 첫 칸을 보인다. 그만두면 null */
export async function checkTable(title: string | null, rows: string[][], how: How): Promise<string[][] | null> {
  return (await table(title, rows, how, false))?.rows ?? null
}
/** 표의 이름이 파일 이름과 시트 이름으로 나갈 때. 이름도 함께 확인하고 가린다 */
export function checkNamedTable(title: string, rows: string[][], how: How): Promise<{ name: string; rows: string[][] } | null> {
  return table(title, rows, how, true)
}
async function table(title: string | null, rows: string[][], how: How, named: boolean): Promise<{ name: string; rows: string[][] } | null> {
  if (isOff()) return { name: title ?? '', rows }
  const { inspector, maskCell, maskPrivate, rowParts } = await import('../../../../shared/privacy')
  const [head = [], ...rest] = rows
  const today = localDate()
  const { add, report } = inspector(today)
  const parts = rowParts(head, today)
  // 열 이름도 그대로 나가므로 한 번 함께 본다
  if (title === null) {
    let first = head
    await inTurns(rest, (r) => { add({ title: r[0] ?? '', parts: [...first, ...parts(r)] }); first = [] })
    if (!rest.length) add({ title: '', parts: head })
  } else add({ title, parts: [...(named ? [title] : []), ...head, ...rest.flatMap(parts)] })
  const kinds = await confirm(report, how)
  if (!kinds) return null
  if (!kinds.length) return { name: title ?? '', rows }
  const on = new Set(kinds)
  const hide = (text: string): string => maskPrivate(text, on, today)
  return { name: hide(title ?? ''), rows: [head.map(hide), ...(await inTurns(rest, (r) => r.map((c, i) => maskCell(head[i], c, on, today))))] }
}
/** 줄이 많아도 화면이 멈추지 않게 사이사이 쉰다 */
async function inTurns<T, R>(list: readonly T[], f: (x: T) => R): Promise<R[]> {
  const out: R[] = []
  let since = performance.now()
  for (const x of list) {
    out.push(f(x))
    if (performance.now() - since < 12) continue
    await new Promise((r) => setTimeout(r))
    since = performance.now()
  }
  return out
}
/** 화면에서 만든 글을 확인하고, 고른 종류를 가리는 함수를 돌려준다. 그만두면 null */
export async function checkText(title: string, parts: string[], how: How): Promise<((text: string) => string) | null> {
  if (isOff()) return (t) => t
  const { blockRefs, blockText, inspect, maskPrivate } = await import('../../../../shared/privacy')
  // 끼워 넣은 블록은 나갈 때 다른 기록의 글로 바뀐다. 그 글까지 보고, 가릴 것이 있으면 가린 글로 바꾸어 넣는다
  const blocks = new Map<string, string>()
  for (const id of blockRefs(parts.join('\n'))) {
    const b = await api.links.resolveBlock(id)
    if (b) blocks.set(`((${id}))`, blockText(b.content, b.entryTitle))
  }
  const kinds = await confirm(inspect([{ title, parts: [...parts, ...blocks.values()] }]), how)
  if (!kinds?.length) return kinds && ((t) => t)
  const on = new Set(kinds)
  const swap = [...blocks].map(([ref, raw]) => ({ ref, raw, safe: maskPrivate(raw, on) })).filter((x) => x.safe !== x.raw)
  return (t) => swap.reduce((x, { ref, safe }) => x.replaceAll(ref, () => safe), maskPrivate(t, on))
}
