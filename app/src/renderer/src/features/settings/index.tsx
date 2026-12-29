/** 설정·도구 대화상자 공개 표면 */
import { lazy, Suspense, useEffect, useRef, useState, type ReactElement } from 'react'
import { WRONG_CHIP } from '../../../../shared/status'
import { api } from '../../lib/api'
import { loadTexts } from '../../lib/lang'
import { Later } from '../../lib/later'
import { useUiFont } from '../../lib/look'
import { queryClient, useEntry } from '../../lib/queries'
import { useCommand } from '../../lib/shortcuts'
import { currentEntryId, useRoute, useUi, type DialogName } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { flushEditors } from '../editor'
import { flushToEnd } from '../shell/actions'
import { MindMap } from '../views'
import { useAgentNotice } from './agent-notice'
import { BlockedLink } from './BlockedLink'
import { FocusTimer, openFocusTimer } from './FocusTimer'
import { FIXED_KEYS } from './keys'
import { Frame, saveSetting, usePlatformInfo } from './parts'
import { printEntry, PrintRoot } from './Print'
import { DuePlans, DueReminders } from './Reminders'
import { useSyncEvents } from './SyncNotice'
import s from './settings.module.css'
import { tr } from '../../../../shared/i18n'

const CHIP_KEY = 'snotion:wrong-chip'
// 가끔 여는 창은 열 때 읽어 켜는 시간을 늘리지 않는다
const settings = { read: () => import('./Settings').then((m) => m.SettingsDialog) }
const backup = { read: () => import('./Backup').then((m) => m.BackupDialog) }
const importing = { read: () => import('./Import').then((m) => m.ImportDialog) }
const onboarding = { read: () => import('./Import').then((m) => m.Onboarding) }
const shortcutsDialog = { read: () => import('./Shortcuts').then((m) => m.ShortcutsDialog) }
const snapshots = { read: () => import('./Snapshots').then((m) => m.SnapshotsDialog) }
const reminders = { read: () => import('./ReminderDialogs').then((m) => m.RemindersDialog) }
const recurring = { read: () => import('./ReminderDialogs').then((m) => m.RecurringDialog) }
const snippets = { read: () => import('./Templates').then((m) => m.SnippetsDialog) }
const picker = { read: () => import('./Templates').then((m) => m.TemplatePicker) }
const templates = { read: () => import('./Templates').then((m) => m.TemplatesDialog) }
const ExportDialog = lazy(() => import('./Export').then((m) => ({ default: m.ExportDialog })))
const CompanyReportDialog = lazy(() => import('./CompanyReport').then((m) => ({ default: m.CompanyReportDialog })))
// 도움말과 지난 버전의 변경 이력은 글이 80KB를 넘는다
const help = () => Promise.all([import('./Help'), loadTexts('help')]).then(([m]) => m)
const GuideDialog = lazy(() => help().then((m) => ({ default: m.GuideDialog })))
const WhatsNewDialog = lazy(() => help().then((m) => ({ default: m.WhatsNewDialog })))
const LicensesDialog = lazy(() => import('./Licenses').then((m) => ({ default: m.LicensesDialog })))

export { LockScreen } from './LockScreen'
export { QuickCapture } from './QuickCapture'

declare global {
  interface Window {
    /** 메인이 창을 닫거나 잠그기 전에 부른다 */
    __snotionFlush?: () => Promise<void>
  }
}
window.__snotionFlush = flushToEnd

const isMain = !location.hash || location.hash === '#'
const ui = useUi.getState
const text = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined)
/** 인자로 받은 기록, 없으면 지금 기록 */
const withEntry = (f: (id: string) => unknown) => (arg?: string): unknown => {
  const id = arg || currentEntryId()
  return id ? f(id) : void toast(tr('먼저 기록을 여세요.'))
}

function useDialogCommands(auto: boolean): void {
  const show = (name: DialogName) => (arg?: string): void => ui().showDialog(name, arg)
  useCommand('quick_capture', () => api.window.openQuickCapture())
  useCommand('import_md', () => ui().showDialog('import', 'files'))
  useCommand('export', show('export'))
  useCommand('print', withEntry(printEntry))
  useCommand('snapshots', withEntry((id) => ui().showDialog('snapshots', id)))
  useCommand('templates', show('templates'), isMain)
  useCommand('reminders', show('reminders'))
  useCommand('recurring', show('recurring'), isMain)
  useCommand('focus_timer', () => openFocusTimer(auto), isMain)
  useCommand('backup', show('backup'), isMain)
  useCommand('settings', show('settings'))
  useCommand('cheatsheet', show('shortcuts'))
  useCommand('shortcut_guide', show('guide'))
  useCommand('whats_new', show('whatsNew'))
  useCommand('lock', async (arg) => {
    const { enabled } = await api.lock.state()
    if (!enabled) {
      if (arg !== 'auto') { ui().showDialog('settings', 'security'); toast(tr('먼저 잠금 비밀번호를 정하세요.')) }
      return
    }
    await flushEditors()
    await api.lock.lockNow()
  })
}

/** 첫 실행이면 안내를, 새 버전이면 바뀐 내용을 한 번만 띄운다 */
function useWelcome(auto: boolean, version: string | undefined): [boolean, () => void] {
  const [open, setOpen] = useState(false)
  const checked = useRef(false)
  useEffect(() => {
    if (!auto || !version || !isMain || checked.current) return
    checked.current = true
    void (async () => {
      const [values, counts] = await Promise.all([api.settings.all(), api.entries.counts()])
      const seen = values['last_seen_version']
      if (values['onboarding_completed'] !== 'true') {
        // 구버전 데이터 폴더를 그대로 열었으면 이미 쓰던 사람이다
        if (!seen && counts.all + counts.archived + counts.trash <= 1) return setOpen(true)
        await saveSetting('onboarding_completed', 'true')
      }
      if (seen === version) return
      if (!ui().dialog) ui().showDialog('whatsNew')
      await saveSetting('last_seen_version', version)
    })().catch(toastError)
  }, [auto, version])
  const close = (): void => {
    setOpen(false)
    void api.settings.setMany({ onboarding_completed: 'true', last_seen_version: version ?? '' }).catch(toastError)
  }
  return [open, close]
}

function EntryTitle(): null {
  const route = useRoute()
  const id = route.type === 'entry' ? route.id : null
  const title = useEntry(id).data?.title
  useEffect(() => { document.title = id && title ? (isMain ? `${title} — DotMemo` : title) : 'DotMemo' }, [id, title])
  return null
}

/** store.dialog에 따라 대화상자를 연다. 팔레트·전환·검색·프로젝트·스마트 폴더는 셸이 담당한다 */
export function DialogHost(): ReactElement | null {
  const dialog = useUi((x) => x.dialog)
  const info = usePlatformInfo()
  const auto = !!info?.autoDialogs
  const [welcome, closeWelcome] = useWelcome(auto, info?.version)
  useUiFont()
  useAgentNotice(auto && isMain && !welcome, info?.version)
  useDialogCommands(auto)
  useSyncEvents(isMain)
  useEffect(() => {
    const save = (): void => void flushEditors().catch(toastError)
    window.addEventListener('blur', save)
    return () => window.removeEventListener('blur', save)
  }, [])
  const slow = isMain && auto && info?.translated ? info.version : null
  useEffect(() => {
    // 켤 때마다 띄우면 번거로우므로 버전마다 한 번만 알린다. 설정의 '상태 확인'에는 늘 보인다
    if (!slow || localStorage.getItem(CHIP_KEY) === slow) return
    localStorage.setItem(CHIP_KEY, slow)
    toast(tr(WRONG_CHIP), { label: tr('상태 확인'), run: () => ui().showDialog('settings', 'about') })
  }, [slow])
  // 복원·교체 뒤에는 앱 정보(크기, 경로)도 바뀐다
  useEffect(() => api.on('data:changed', ({ scope }) => { if (scope === 'all') void queryClient.invalidateQueries({ queryKey: ['appInfo'] }) }), [])
  return (
    <>
      <EntryTitle />
      <PrintRoot />
      <BlockedLink />
      {isMain && <FocusTimer />}
      {isMain && auto && <div className={s.floats}><DuePlans /><DueReminders /></div>}
      {welcome && <Later of={onboarding} props={{ onClose: closeWelcome }} />}
      {dialog && !welcome && <Current name={dialog.name} arg={dialog.arg} />}
    </>
  )
}

function Current({ name, arg }: { name: DialogName; arg: unknown }): ReactElement | null {
  const onClose = (): void => ui().closeDialog()
  switch (name) {
    case 'settings': return <Later key={text(arg) ?? ''} of={settings} props={{ onClose, initial: text(arg) }} />
    case 'export': return <Suspense><ExportDialog onClose={onClose} arg={arg} /></Suspense>
    case 'pickTemplate': return <Later of={picker} props={{ onClose }} />
    case 'templates': return <Later of={templates} props={{ onClose }} />
    case 'snippets': return <Later of={snippets} props={{ onClose }} />
    case 'reminders': return <Later of={reminders} props={{ onClose, entryId: text(arg) }} />
    case 'recurring': return <Later of={recurring} props={{ onClose, templateId: text(arg) }} />
    case 'backup': return <Later of={backup} props={{ onClose }} />
    case 'import': return <Later of={importing} props={{ onClose, initial: text(arg) }} />
    case 'shortcuts': return <Later of={shortcutsDialog} props={{ onClose, fixed: FIXED_KEYS.map((g) => ({ title: tr(g.title), items: g.items.map((x) => ({ ...x, name: tr(x.name) })) })) }} />
    case 'guide': return <Suspense><GuideDialog onClose={onClose} /></Suspense>
    case 'companyReport': return <Suspense><CompanyReportDialog onClose={onClose} /></Suspense>
    case 'licenses': return <Suspense><LicensesDialog onClose={onClose} /></Suspense>
    case 'whatsNew': return <Suspense><WhatsNewDialog onClose={onClose} /></Suspense>
    case 'snapshots': {
      const id = text(arg) ?? currentEntryId()
      return id ? <Later key={id} of={snapshots} props={{ onClose, entryId: id }} /> : null
    }
    case 'mindmap': {
      const id = text(arg) ?? currentEntryId()
      return id ? <Frame title={tr('마인드맵')} onClose={onClose} width={1100} height={760} flush><div className={s.mindmap}><MindMap entryId={id} /></div></Frame> : null
    }
    default: return null
  }
}
