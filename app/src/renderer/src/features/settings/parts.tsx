/** 설정·도구 대화상자가 함께 쓰는 부품 */
import { X } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactElement, type ReactNode, type RefCallback } from 'react'
import { api, type ImportReport, type Progress } from '../../lib/api'
import { saveSetting } from '../../lib/platform'
import { useSettings } from '../../lib/queries'
import { toastError } from '../../lib/toast'
import type { SettingKey } from '../../../../shared/settings'
import { Dialog, IconButton } from '../../ui'
import s from './settings.module.css'
import { type Msg, tr, trLater } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'

export { saveSetting, usePlatformInfo } from '../../lib/platform'
export type Close = { onClose: () => void }

/** 첫 단추에 초점 테두리와 툴팁이 뜨지 않게 대화상자 자체에 초점을 두고, 닫으면 쓰던 자리로 돌려준다 */
export function useDialogFocus(): RefCallback<HTMLDivElement> {
  const [before] = useState(() => document.activeElement as HTMLElement | null)
  useEffect(() => () => void setTimeout(() => {
    if (before?.isConnected && (!document.activeElement || document.activeElement === document.body)) before.focus({ preventScroll: true })
  }, 20), [before])
  return useCallback((el) => { if (el && !el.contains(document.activeElement)) el.focus() }, [])
}

/** 제목 줄·본문·아래 줄로 나뉜 대화상자. 본문은 스스로 스크롤한다 */
export function Frame({ title, onClose, width = 640, height, actions, footer, flush, children }: { title: string; onClose: () => void; width?: number; height?: number; actions?: ReactNode; footer?: ReactNode; /** 본문 여백 없이 (목록+상세) */ flush?: boolean; children: ReactNode }): ReactElement {
  const focus = useDialogFocus()
  return (
    <Dialog title={title} onClose={onClose} width={width} bare>
      <div ref={focus} tabIndex={-1} className={s.frame} style={height ? { height: `min(${height}px, calc(100vh - 80px))` } : { maxHeight: 'calc(100vh - 80px)' }}>
        <header className={s.head}>
          <h2>{title}</h2>
          {actions}
          <IconButton icon={X} label={tr('닫기')} onClick={onClose} />
        </header>
        {flush ? children : <div className={s.body}>{children}</div>}
        {footer && <footer className={s.foot}>{footer}</footer>}
      </div>
    </Dialog>
  )
}
export { Segmented } from '../../ui'

/** 실행 중에는 다시 누르지 못하게 하고 오류는 토스트로 알린다 */
export function useBusy(): [boolean, (fn: () => unknown) => Promise<void>] {
  const [busy, setBusy] = useState(false)
  const run = useCallback(async (fn: () => unknown) => {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      toastError(e)
    } finally {
      setBusy(false)
    }
  }, [])
  return [busy, run]
}

export function useProgress(active: boolean): Progress | null {
  const [p, setP] = useState<Progress | null>(null)
  useEffect(() => {
    if (!active) return setP(null)
    return api.on('progress', setP)
  }, [active])
  return active ? p : null
}
export function ProgressBar({ progress, label }: { progress: Progress | null; label: string }): ReactElement {
  return (
    <div className={s.progress} role="status">
      <span>{progress?.message || label}</span>
      <div className={s.track} data-busy={!progress}><i style={progress ? { scale: `${Math.max(2, Math.min(100, progress.percent)) / 100} 1` } : undefined} /></div>
    </div>
  )
}

export function useSetting(key: SettingKey): [string, (v: string) => void] {
  const settings = useSettings()
  return [settings[key]!, (v) => void saveSetting(key, v).catch(toastError)]
}

export function ReportView({ report }: { report: ImportReport }): ReactElement {
  const facts: [string, number][] = [[tr('기록'), report.entries], [tr('프로젝트@@여럿'), report.projects], [tr('태그'), report.tags], [tr('첨부'), report.attachments], [tr('템플릿@@여럿'), report.templates], [tr('건너뜀'), report.skipped]]
  return (
    <div className={s.stack}>
      <div className={s.facts}>
        {facts.filter(([, v], i) => v > 0 || !i).map(([k, v]) => <div key={k}><strong>{num(v)}</strong><span>{k}</span></div>)}
      </div>
      {report.warnings.length > 0 && (
        <details open={report.warnings.length <= 5}>
          <summary className={s.warn}>{tr('확인할 내용 {n}건', { n: report.warnings.length })}</summary>
          <ul className={`${s.muted} selectable`} style={{ margin: '8px 0 0', paddingLeft: 20 }}>{report.warnings.slice(0, 200).map((w, i) => <li key={i}>{w}</li>)}</ul>
        </details>
      )}
    </div>
  )
}

const FONTS = ['Pretendard', 'Noto Sans KR', 'Noto Sans CJK KR', 'Nanum Gothic', 'NanumSquare', 'Malgun Gothic', 'Apple SD Gothic Neo', 'Segoe UI', 'Helvetica Neue', 'Noto Serif KR', 'AppleMyungjo', 'Batang', 'D2Coding', 'Consolas', 'Cascadia Code', 'Menlo', 'SF Mono']
const FONT_LABEL: Record<string, Msg> = { 'Malgun Gothic': trLater('맑은 고딕'), 'Nanum Gothic': trLater('나눔고딕'), NanumSquare: trLater('나눔스퀘어'), 'Apple SD Gothic Neo': trLater('Apple SD 산돌고딕 Neo'), AppleMyungjo: trLater('애플명조'), Batang: trLater('바탕@@글꼴') }
let installed: string[] | null = null
/** 이 컴퓨터에 설치된 글꼴만 고른다. 대체 글꼴과 글자 폭이 다르면 설치된 것이다 */
export function fontOptions(current: string): { value: string; label: string }[] {
  if (!installed) {
    const c = document.createElement('canvas').getContext('2d')
    const width = (f: string): number => {
      if (!c) return 0
      c.font = `40px ${f}`
      return c.measureText('가나다 mmmWWWiii 0123').width
    }
    installed = FONTS.filter((f) => ['monospace', 'serif'].some((b) => width(`'${f}', ${b}`) !== width(b)))
  }
  const list = current && !installed.includes(current) ? [current, ...installed] : installed
  return list.map((f) => ({ value: f, label: FONT_LABEL[f] ? tr(FONT_LABEL[f]) : f }))
}
export const localTime = (d: Date): string => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
