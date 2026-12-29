/** 설정 화면. 바꾸면 바로 저장되고 적용된다 */
import { ArchiveRestore, Bell, Building2, Check, ChevronRight, Database, Info, Keyboard, Lock, Palette, PenLine, Search, SlidersHorizontal, Wrench, X, type LucideIcon, Sparkles } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Fragment, lazy, Suspense, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { readServers } from '../../../../shared/file-link'
import { lang, type Msg, original, same, sentences, tr, trLater } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import { LANGS } from '../../../../shared/i18n/langs'
import { alertKinds, PRIVACY_KINDS } from '../../../../shared/privacy-kinds'
import { DEFAULT_SETTINGS, defaultOf, THEMES, type SettingKey } from '../../../../shared/settings'
import { CAPTURE_READY, CAPTURE_SLOW } from '../../../../shared/tools/capture'
import { CLIPS_KEY } from '../../../../shared/tools/clips'
import { dirKey, isOff, TOOL_TABLE, TOOLS } from '../../../../shared/tools/registry'
import { api, isMac } from '../../lib/api'
import { cx, fileSize } from '../../lib/format'
import { useCompany, useSettings, useTemplates } from '../../lib/queries'
import { runCommand } from '../../lib/shortcuts'
import { openArg } from '../../../../shared/spot'
import { useUi } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { Button, Dialog, Glide, IconButton, Input, Select, Switch, useTurn } from '../../ui'
import { FileSearchSettings } from '../files'
import { DataFolder } from './DataFolder'
import { SyncFolderSetting } from './SyncFolder'
import { BackupNow, Maintenance } from './Backup'
import { SecondDir } from './BackupNotice'
import { aiRows } from '../ai/rows'
import { GoogleSetting } from '../google'
import { useClipRows } from './clips-rows'
import { useSpeechRows } from './speech-rows'
import { byPolicy, CompanyHosts, CompanySwitch, Connections, PolicyFiles } from './Company'
import { MovingGuide } from './MovingGuide'
import { fontOptions, saveSetting, useDialogFocus, usePlatformInfo, useSetting, type Close } from './parts'
import { LinkServers, LockSettings, useLock } from './Security'
import { GlobalShortcut, matchCommands, ShortcutSettings, useGlobalKeys } from './Shortcuts'
import { Status } from './Status'
import s from './settings.module.css'
import { WeekBasis } from './WeekBasis'

/** 한 해 달력. 이 줄을 볼 때 읽는다 */
const DaysOff = lazy(() => import('./DaysOff').then((m) => ({ default: m.DaysOff })))
const CaptureSpeed = lazy(() => import('./CaptureSpeed').then((m) => ({ default: m.CaptureSpeed })))

type SectionId = 'general' | 'appearance' | 'editor' | 'shortcuts' | 'tools' | 'ai' | 'reminders' | 'data' | 'backup' | 'security' | 'company' | 'about'
interface Row {
  label: string
  /** 다른 화면에서 이 줄을 바로 열 때 쓰는 이름: showDialog('settings', 'general/week') */
  spot?: string
  desc?: string
  /** 검색에만 쓰는 낱말. 어느 언어에서나 한국어로도 찾는다 */
  words?: Msg
  control?: ReactNode
  /** 설명 아래에 전체 폭으로 놓는 내용 */
  block?: ReactNode
  /** 이 줄부터 시작하는 묶음의 제목. 찾는 동안에는 보이지 않는다 */
  head?: string
}
/** 접어 두는 줄. changed는 기본값이 아닌 것으로, 접은 채로도 보인다 */
interface More { rows: Row[]; changed: string[] }
interface Section { id: SectionId; label: string; icon: LucideIcon; rows: Row[]; more?: More; extra?: (query: string) => ReactNode }

/** 이 번호만 있을 때도 알릴 종류 */
function PrivacyKinds(): ReactElement {
  const [off, set] = useSetting('v5_privacy_off')
  const on = alertKinds(off)
  return (
    <div className={s.inline}>
      {PRIVACY_KINDS.map((k) => (
        <Button key={k.id} size="sm" variant={on.has(k.id) ? 'default' : 'ghost'} aria-pressed={on.has(k.id)} icon={on.has(k.id) ? Check : undefined}
          onClick={() => set(PRIVACY_KINDS.map((x) => x.id).filter((x) => (x === k.id ? on.has(x) : !on.has(x))).join(','))}>{tr(k.label)}</Button>
      ))}
    </div>
  )
}
function Toggle({ k, label }: { k: SettingKey; label: string }): ReactElement {
  const [v, set] = useSetting(k)
  return <Switch label={label} checked={v === 'true'} onChange={(on) => set(String(on))} />
}
/** 모르는 언어로 바뀌었을 때도 찾아서 되돌릴 수 있게 모든 언어의 말로 찾는다 */
const LANG_WORDS = same('language 언어 言語 语言 語言 ngôn ngữ ngon ngu 한국어 english 日本語 中文 tiếng việt')
function LanguagePick(): ReactElement {
  return <Pick k="v5_language" label={tr('언어')} options={[{ value: 'system', label: tr('시스템 언어') }, ...LANGS.map((l) => ({ value: l.id, label: l.name }))]} />
}
function Pick({ k, label, options }: { k: SettingKey; label: string; options: { value: string; label: string }[] }): ReactElement {
  const [v, set] = useSetting(k)
  // 구버전에서 고른 값이 목록에 없어도 그대로 보여 준다
  const list = options.some((o) => o.value === v) ? options : [{ value: v, label: k === 'v5_body_zoom' ? `${v}%` : v || tr('기본값') }, ...options]
  return <Select label={label} value={v} options={list} onChange={set} />
}
const nums = (list: number[], said: (n: number) => string, zero?: string): { value: string; label: string }[] => list.map((n) => ({ value: String(n), label: n === 0 && zero ? zero : said(n) }))
const px = (n: number): string => `${n}px`

const every = (h: number): string => (h < 24 || h % 24 ? tr('{n}시간마다', { n: h }) : h === 168 ? tr('{n}주마다', { n: 1 }) : tr('{n}일마다', { n: h / 24 }))

function PathSetting({ k, title, empty }: { k: SettingKey; title: string; empty: string }): ReactElement {
  const [v, set] = useSetting(k)
  return (
    <div className={s.stackSm}>
      <span className={v ? s.path : s.muted}>{v || empty}</span>
      <div className={s.inline}>
        <Button size="sm" onClick={() => void api.app.pickDirectory(title).then((d) => { if (d) set(d) }).catch(toastError)}>{tr('폴더 고르기…')}</Button>
        {v && <Button size="sm" variant="ghost" onClick={() => set('')}>{tr('기본값으로')}</Button>}
      </div>
    </div>
  )
}

function LaunchAtLogin(): ReactElement {
  const info = usePlatformInfo()
  // 운영체제 설정에서 직접 끌 수 있으므로 저장값이 아니라 실제 상태를 보여 준다
  return <Switch label={tr('로그인할 때 시작')} checked={!!info?.launchAtLogin} onChange={(on) => void saveSetting('v5_launch_at_login', String(on)).catch(toastError)} />
}

const APP_FONT = DEFAULT_SETTINGS.v5_ui_font
function ThemePicker(): ReactElement {
  const [theme, set] = useSetting('theme')
  const light = THEMES.filter((t) => !t.dark).map((t) => ({ value: t.value, label: tr(t.label) }))
  const dark = THEMES.filter((t) => t.dark).map((t) => ({ value: t.value, label: tr(t.label) }))
  const auto = !THEMES.some((t) => t.value === theme)
  return (
    <div className={s.stack}>
      <div className={s.inline} style={{ justifyContent: 'space-between' }}>
        <span>{tr('시스템 설정에 맞추기')}</span>
        <Switch label={tr('시스템 설정에 맞추기')} checked={auto} onChange={(on) => set(on ? 'SystemAuto' : THEMES.find((t) => t.id === document.documentElement.dataset['theme'])!.value)} />
      </div>
      {auto ? (
        <div className={s.inline}>
          <span className={s.muted}>{tr('밝을 때')}</span><Pick k="v5_theme_light" label={tr('밝을 때 테마')} options={light} />
          <span className={s.muted} style={{ marginLeft: 8 }}>{tr('어두울 때')}</span><Pick k="v5_theme_dark" label={tr('어두울 때 테마')} options={dark} />
        </div>
      ) : (
        <div className={s.themes} role="radiogroup" aria-label={tr('테마')}>
          {THEMES.map((t) => (
            // biome-ignore lint/a11y/useSemanticElements: 미리보기가 들어간 선택지
            <button key={t.value} type="button" role="radio" className={s.theme} aria-checked={t.value === theme} aria-label={tr(t.label)} onClick={() => set(t.value)}>
              <span className={s.swatchWrap}><span className={s.swatch} data-theme={t.id}><i /><span><b /><b /><b /></span></span></span>
              {tr(t.label)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function useSections(): Section[] {
  const settings = useSettings()
  const info = usePlatformInfo()
  const lock = useLock()
  const company = useCompany()
  const [slowPc] = useSetting(CAPTURE_SLOW)
  const globalKeys = useGlobalKeys()
  const { data: templates } = useTemplates()
  const { data: dirs } = useQuery({ queryKey: ['toolDirs'], queryFn: () => api.works.dirs() })
  const { data: heard } = useQuery({ queryKey: ['attachments', 'voice', 'size', null], queryFn: () => api.entries.voiceSize(null) })
  const go = useUi((x) => x.showDialog)
  const open = (label: string, name: Parameters<typeof go>[0], arg?: unknown): ReactElement => <Button onClick={() => go(name, arg)}>{label}</Button>
  const openFromSettings = (id: string): void => {
    useUi.getState().closeDialog()
    if (!runCommand('open_entry', openArg(id))) useUi.getState().openEntry(id, {})
  }
  const auto = settings['auto_backup_enabled'] === 'true'
  const kept = Number(settings['auto_backup_max_count'])
  // 녹음은 커서, 여러 벌이 되면 디스크를 얼마나 쓰는지 미리 알린다
  const sounds = heard?.count ? tr('회의 녹음 {n}개({size})도 백업마다 들어가, {kept}개를 남기면 녹음만 {total}입니다.', { n: num(heard.count), size: fileSize(heard.bytes), kept, total: fileSize(heard.bytes * kept) }) : ''
  const own = (k: SettingKey, text: (v: string) => string): string[] => (settings[k] === defaultOf(k) ? [] : [text(settings[k]!)])
  const clips = useClipRows(<GlobalShortcut setting={CLIPS_KEY} name={tr('클립보드 모음')} />)
  const speech = useSpeechRows()
  return [
    {
      id: 'general', label: tr('일반'), icon: SlidersHorizontal, rows: [
        { label: tr('언어'), desc: tr('화면, 메뉴, 알림에 씁니다. 바로 바뀌고, 쓴 글은 그대로입니다.'), words: LANG_WORDS, control: <LanguagePick /> },
        { head: tr('시작과 창'), label: tr('시작할 때 열 화면'), words: trLater('오늘 일지 마지막'), control: <Pick k="startup_entry_behavior" label={tr('시작할 때 열 화면')} options={[{ value: 'today', label: tr('오늘 화면') }, { value: 'last_modified', label: tr('마지막에 고친 기록') }, { value: 'none', label: tr('이전에 열었던 탭') }]} /> },
        isMac
          ? { label: tr('창을 닫아도 계속 실행'), desc: tr('끄면 창을 닫을 때 앱도 끝납니다. 알림은 앱이 실행 중일 때만 울립니다.'), words: trLater('종료 트레이'), control: <Toggle k="minimize_to_tray" label={tr('창을 닫아도 계속 실행')} /> }
          : { label: tr('닫으면 트레이에서 계속 실행'), desc: tr('끄면 창을 닫을 때 앱도 끝납니다. 알림은 앱이 실행 중일 때만 울립니다.'), words: trLater('종료 백그라운드'), control: <Toggle k="minimize_to_tray" label={tr('닫으면 트레이에서 계속 실행')} /> },
        { label: tr('로그인할 때 시작'), desc: tr('창을 띄우지 않고 백그라운드에서 시작합니다.'), words: trLater('자동 실행 시작 프로그램 부팅'), control: <LaunchAtLogin /> },
        { head: tr('오늘과 달력'), label: tr('오늘 화면의 배치'), desc: tr('일지형은 오늘 일지를 바로 쓰고, 계획표형은 할 일을 시간표에 놓습니다. 오늘 화면 위쪽에서도 바꿀 수 있습니다.'), words: trLater('홈 일지 계획표 시간표 레이아웃'), control: <Pick k="v5_home_layout" label={tr('오늘 화면의 배치')} options={[{ value: 'journal', label: tr('일지형') }, { value: 'plan', label: tr('계획표형') }]} /> },
        { label: tr('달력에 쉬는 날 표시'), desc: tr('공휴일과 대체공휴일, 회사 쉬는 날의 이름을 달력에 보입니다. 꺼도 영업일은 똑같이 셉니다.'), words: trLater('공휴일 휴일 빨간날 명절 설날 추석'), control: <Toggle k="v5_holidays" label={tr('달력에 쉬는 날 표시')} /> },
        {
          label: tr('공휴일의 나라'), desc: tr('달력과 영업일을 세는 데 씁니다. 중국의 대체 근무일처럼 정부가 해마다 정하는 것은 들어 있지 않습니다.'), words: trLater('국가 한국 일본 중국 베트남 미국 해외 법인 공휴일'),
          control: <Pick k="v5_holiday_country" label={tr('공휴일의 나라')} options={[{ value: 'kr', label: tr('대한민국') }, { value: 'jp', label: tr('일본') }, { value: 'cn', label: tr('중국') }, { value: 'vn', label: tr('베트남') }, { value: 'us', label: tr('미국') }, { value: 'none', label: tr('공휴일 없음') }]} />
        },
        { spot: 'daysoff', label: tr('회사 쉬는 날'), desc: tr('영업일마다 되풀이하는 할 일과 달력에 씁니다. 임시공휴일과 선거일은 해마다 달라 직접 더합니다.'), words: trLater('영업일 근무일 휴무 임시공휴일 선거일 창립기념일 노동절 일하는 공휴일'), block: <Suspense fallback={<div className={s.wait} data-wait />}><DaysOff /></Suspense> },
        { label: tr('달력에 주차 보이기'), desc: tr('달력, 오늘 화면, 타임라인, 주간 보고서에 몇 주차인지 적습니다. 달력에서 주차를 누르면 그 주를 봅니다.'), words: trLater('주차 몇째 주 week 위크'), control: <Toggle k="v5_week_numbers" label={tr('달력에 주차 보이기')} /> },
        { label: tr('달력의 한 주 시작'), desc: tr('월 달력, 작은 달력, 날짜를 고르는 창에 씁니다. 주 보기와 보고서는 늘 월요일에 시작합니다.'), words: trLater('요일 일요일 월요일'), control: <Pick k="v5_week_start" label={tr('달력의 한 주 시작')} options={[{ value: 'sunday', label: tr('일요일') }, { value: 'monday', label: tr('월요일') }]} /> },
        { spot: 'week', label: tr('1주차 기준'), desc: tr('이번 주 숫자가 회사와 같은 줄을 고르세요. 같은 것이 없으면 회사 기준에 맞춥니다. 템플릿의 {week}도 이 기준으로 적습니다.', { week: lang() === 'ko' ? '{{주차}}' : '{{week}}' }), words: trLater('주차 ISO 회사 기준 첫 주 week'), block: <WeekBasis /> },
        ...globalKeys.filter((k) => !k.setting.startsWith('v5_tool_')).map((k, i) => ({
          head: i ? undefined : tr('다른 앱을 쓰는 중에도'),
          label: tr('{name} 전역 단축키', { name: tr(k.name) }), desc: tr(k.note), words: trLater('핫키 어디서나'), control: <GlobalShortcut setting={k.setting} name={tr(k.name)} />
        })),
        { head: tr('기록과 할 일'), label: tr('제목을 바꾸면 링크도 고치기'), desc: tr('다른 기록에 있는 [[옛 제목]]을 새 제목으로 바꿉니다.'), words: trLater('위키링크 백링크'), control: <Toggle k="v5_update_links_on_rename" label={tr('제목을 바꾸면 링크도 고치기')} /> },
        { label: tr('할 일을 끝낸 날 적기'), desc: tr('끝낸 할 일에 ‘업체 전화 ✅ 2026-12-23’처럼 끝낸 날을 적습니다. 주간 보고서가 이 날짜로 그 주에 끝낸 일을 고릅니다.'), words: trLater('완료 날짜 체크 보고서 실적'), control: <Toggle k="v5_done_date" label={tr('할 일을 끝낸 날 적기')} /> },
        { label: tr('오늘로 옮긴 할 일의 원래 줄'), desc: tr('못 끝낸 할 일을 오늘 일지로 가져온 뒤 지난 기록에 있던 줄을 어떻게 할지 정합니다.'), words: trLater('미완료 이월 체크리스트'), control: <Pick k="v5_carry_over" label={tr('오늘로 옮긴 할 일의 원래 줄')} options={[{ value: 'trace', label: tr('오늘 일지 링크 남기기') }, { value: 'remove', label: tr('지우기') }]} /> }
      ]
    },
    {
      id: 'appearance', label: tr('모양@@설정'), icon: Palette, rows: [
        { label: tr('테마'), words: trLater('다크 라이트 색 어두운 밝은 노션 드라큘라 nord github'), block: <ThemePicker /> },
        { label: tr('화면 글자 크기'), desc: tr('사이드바와 목록의 글자 크기입니다.'), control: <Pick k="font_size" label={tr('화면 글자 크기')} options={nums([12, 13, 14, 15, 16, 18, 20], px)} /> },
        { label: tr('화면 글꼴'), words: trLater('폰트'), control: <Pick k="v5_ui_font" label={tr('화면 글꼴')} options={[{ value: APP_FONT, label: tr('{font} (기본)', { font: APP_FONT }) }, { value: '', label: tr('운영체제 글꼴') }, ...fontOptions(settings['v5_ui_font']!).filter((o) => o.value !== APP_FONT)]} /> },
        {
          label: tr('움직임'), desc: tr('줄이면 자리가 옮겨 가는 것을 빼고 옅어지는 것만 남깁니다. 운영체제에서 ‘동작 줄이기’를 켜면 기본도 줄어듭니다.'), words: trLater('애니메이션 효과 동작 줄이기 모션 어지러움'),
          control: <Pick k="v5_motion" label={tr('움직임')} options={[{ value: 'normal', label: tr('기본') }, { value: 'less', label: tr('줄이기') }, { value: 'off', label: tr('끄기@@선택지') }]} />
        },
        { label: tr('본문 폭'), words: trLater('너비 넓게'), control: <Pick k="v5_content_width" label={tr('본문 폭')} options={[{ value: 'normal', label: tr('보통') }, { value: 'wide', label: tr('넓게') }, { value: 'full', label: tr('화면 전체@@폭') }]} /> }
      ]
    },
    {
      id: 'editor', label: tr('편집기'), icon: PenLine, rows: [
        { label: tr('본문 글자 크기'), control: <Pick k="editor_font_size" label={tr('본문 글자 크기')} options={nums([12, 13, 14, 15, 16, 17, 18, 20, 22, 24], px)} /> },
        {
          label: tr('본문 확대'), desc: tr('본문에서 {key}을 누른 채 휠을 굴려도 바뀝니다.', { key: isMac ? '⌘' : 'Ctrl' }), words: trLater('배율 줌 축소 휠'),
          control: <Pick k="v5_body_zoom" label={tr('본문 확대')} options={nums([50, 75, 90, 100, 110, 125, 150, 175, 200, 250, 300], (n) => `${n}%`)} />
        },
        { label: tr('본문 글꼴'), words: trLater('폰트'), control: <Pick k="editor_font" label={tr('본문 글꼴')} options={[{ value: 'Segoe UI', label: tr('화면 글꼴과 같게') }, ...fontOptions(settings['editor_font']!).filter((o) => o.value !== 'Segoe UI')]} /> },
        { label: tr('탭 크기'), words: trLater('들여쓰기'), control: <Pick k="editor_tab_size" label={tr('탭 크기')} options={nums([2, 4, 8], (n) => tr('{n}칸@@탭', { n }))} /> },
        { label: tr('원문 편집에서 자동 줄바꿈'), words: trLater('워드랩'), control: <Toggle k="editor_word_wrap" label={tr('원문 편집에서 자동 줄바꿈')} /> },
        { label: tr('글자 수 표시'), desc: tr('기록 위쪽에 글자 수를 보여 줍니다.'), words: trLater('단어 수'), control: <Toggle k="show_word_count" label={tr('글자 수 표시')} /> },
        // Windows의 맞춤법 사전은 인터넷에서 받아야 하므로 macOS에서만 제공한다
        ...(isMac ? [{ label: tr('맞춤법 검사'), desc: tr('macOS의 맞춤법 검사기를 씁니다.'), control: <Toggle k="v5_spellcheck" label={tr('맞춤법 검사')} /> }] : []),
        { label: tr('새 기록에 채울 템플릿'), desc: tr('새 기록을 만들면 본문에 채웁니다. 일지에는 넣지 않고, 프로젝트에 정한 템플릿이 있으면 그것을 씁니다.'), words: trLater('기본 양식 서식'), control: <Pick k="v5_default_template" label={tr('새 기록에 채울 템플릿')} options={[{ value: '', label: tr('없음') }, ...(templates ?? []).map((t) => ({ value: t.id, label: t.name }))]} /> },
        { label: tr('새 회의에 채울 템플릿'), desc: tr('‘새 회의’와 ‘다음 회의 쓰기’의 본문에 채웁니다. 앱의 틀에는 논의, 결정 사항, 할 일이 있습니다.'), words: trLater('회의록 양식 서식'), control: <Pick k="v5_meeting_template" label={tr('새 회의에 채울 템플릿')} options={[{ value: '', label: tr('앱의 틀') }, ...(templates ?? []).map((t) => ({ value: t.id, label: t.name }))]} /> },
        { label: tr('템플릿@@여럿'), words: trLater('양식 서식'), control: open(tr('템플릿 관리…'), 'templates') },
        { label: tr('스니펫'), desc: tr('줄임말을 입력하고 Tab을 누르면 정해 둔 내용으로 바뀝니다.'), words: trLater('약어 단축어 상용구'), control: open(tr('스니펫 관리…'), 'snippets') }
      ]
    },
    { id: 'shortcuts', label: tr('단축키'), icon: Keyboard, rows: [], extra: (q) => <ShortcutSettings query={q} /> },
    {
      id: 'tools', label: tr('도구'), icon: Wrench, rows: [
        { label: tr('오늘 화면에 도구 보이기'), desc: tr('날짜 아래에 캡처, 그림 편집, 녹화, 동영상 편집과 마지막에 하던 일을 둡니다.'), words: trLater('첫 화면 홈 띠 이어서 고치기'), control: <Toggle k="v5_home_tools" label={tr('오늘 화면에 도구 보이기')} /> },
        ...globalKeys.filter((k) => k.setting.startsWith('v5_tool_') && k.setting !== CLIPS_KEY).map((k) => ({
          label: tr('{name} 전역 단축키', { name: tr(k.name) }), desc: tr(k.note), words: trLater('핫키 어디서나'), control: <GlobalShortcut setting={k.setting} name={tr(k.name)} />
        })),
        ...TOOLS.filter((t) => t.alone?.saves && !isOff(t, company?.off)).map((t) => ({
          label: tr('{name} 저장 폴더', { name: tr(t.name) }), desc: tr('‘파일로 저장’을 누르면 묻지 않고 여기에 저장합니다. 이름이 겹치면 번호를 붙입니다.'), words: trLater('저장 위치 경로 그림 비디오'),
          block: <PathSetting k={dirKey(t.id)} title={tr('{name}: 파일을 저장할 폴더', { name: tr(t.name) })} empty={dirs?.[t.id] ?? ''} />
        })),
        ...(isMac ? [{
          label: tr('메뉴 막대에 아이콘 두기'), desc: tr('기록 창을 열지 않고 화면 위쪽의 메뉴 막대에서 도구를 바로 켭니다.'), words: trLater('트레이 상단 메뉴바'), control: <Toggle k="v5_menubar" label={tr('메뉴 막대에 아이콘 두기')} />
        }] : []),
        ...(isOff(TOOL_TABLE.capture, company?.off) ? [] : [{
          label: tr('캡처 창 미리 준비해 두기'), desc: tr('첫 캡처도 누르자마자 뜨게 합니다. 준비해 두는 동안 모니터 한 대에 메모리를 약 50MB 씁니다. ‘자동’은 캡처 창이 0.5초 넘게 걸려 뜬 적이 있는 PC에서만 켭니다.'),
          words: trLater('느림 지연 빠르게 보안 프로그램 메모리'), control: <Pick k={CAPTURE_READY} label={tr('캡처 창 미리 준비해 두기')} options={[
            { value: 'auto', label: slowPc === 'true' ? tr('자동 (이 PC에서 켜짐)') : tr('자동 (이 PC에서 꺼짐)') }, { value: 'on', label: tr('늘 켜기') }, { value: 'off', label: tr('끄기') }
          ]} />
        }, {
          label: tr('캡처 속도 재기'), desc: tr('화면을 몇 번 읽어 걸린 시간을 잽니다. 그림은 저장하거나 보이지 않고 버립니다.'), words: trLater('느림 지연 성능 측정 진단'),
          block: <Suspense fallback={<div className={s.wait} data-wait />}><CaptureSpeed /></Suspense>
        }]),
        ...clips,
        ...speech
      ]
    },
    { id: 'ai', label: 'AI', icon: Sparkles, rows: aiRows() },
    {
      id: 'reminders', label: tr('알림·반복'), icon: Bell, rows: [
        { label: tr('알림'), desc: tr('정한 시각에 {os} 알림을 띄웁니다. 보이지 않으면 시스템 설정에서 DotMemo 알림을 허용하세요.', { os: isMac ? 'macOS' : 'Windows' }), words: trLater('리마인더'), control: open(tr('알림 관리…'), 'reminders') },
        { label: tr('시간을 정한 일 알림'), desc: tr('오늘과 내일의 회의와 할 일이 시작하기 전에 알립니다. 끝낸 일과 맡긴 일은 알리지 않습니다.'), words: trLater('미리 회의 시간표 일정'), control: <Pick k="v5_plan_alert_minutes" label={tr('시간을 정한 일 알림')} options={[{ value: 'off', label: tr('끄기@@선택지') }, { value: '0', label: tr('정각') }, ...nums([5, 10, 30], (n) => tr('{n}분 전@@시작', { n }))]} /> },
        { label: tr('반복 기록'), desc: tr('매일·매주·매월 정한 날에 템플릿으로 기록을 만듭니다.'), words: trLater('일정 자동 생성 템플릿'), control: open(tr('반복 관리…'), 'recurring') }
      ]
    },
    {
      id: 'data', label: tr('데이터'), icon: Database, rows: [
        { label: tr('데이터 폴더'), desc: tr('기록, 첨부, 설정이 들어 있는 폴더입니다. 바꾸면 복사하고 확인한 뒤 다시 시작합니다.'), words: trLater('저장 위치 경로 옮기기'), block: <DataFolder /> },
        { label: tr('두 컴퓨터 맞추기'), desc: tr('두 컴퓨터가 함께 보는 폴더(Synology Drive, NAS, USB 등)를 고르면 기록을 서로 맞춥니다. 기록은 각 컴퓨터에 따로 저장됩니다.'), words: trLater('동기화 싱크 sync 클라우드 회사 집 충돌'), block: <SyncFolderSetting /> },
        { label: tr('가져오기'), desc: tr('S-Notion(예전 이름)의 데이터, 다른 앱(Notion, Obsidian 등)의 자료, 문서 파일을 가져옵니다.'), words: trLater('이전 마이그레이션 구버전'), control: open(tr('가져오기…'), 'import') },
        {
          label: tr('첨부 파일 속 글자 찾기'), words: trLater('검색 ocr 엑셀 워드 pdf 이미지 색인'),
          desc: tr('Word, Excel, PowerPoint, PDF와 그림 속 글자를 찾기에서 함께 찾습니다. 뽑은 글은 이 컴퓨터에만 두고, 백업과 맞추기에 넣지 않습니다. 끄면 지웁니다.'),
          block: <Suspense fallback={null}><FileSearchSettings onOpen={openFromSettings} /></Suspense>
        },
        { label: tr('휴지통 자동 비우기'), desc: tr('휴지통에 넣은 지 이 기간이 지나면 완전히 지웁니다.'), words: trLater('삭제 보관'), control: <Pick k="v5_trash_days" label={tr('휴지통 자동 비우기')} options={nums([0, 7, 14, 30, 60, 90, 180], (n) => tr('{n}일 뒤@@지나면', { n }), tr('끄기@@선택지'))} /> },
        { label: tr('데이터베이스 점검'), desc: tr('손상 여부를 검사하고 검색 색인을 다시 만듭니다. 기록 내용은 바뀌지 않습니다.'), words: trLater('유지보수 최적화 무결성'), block: <Maintenance /> }
      ]
    },
    {
      id: 'backup', label: tr('백업'), icon: ArchiveRestore, rows: [
        { label: tr('백업 및 복원'), words: trLater('되돌리기 지금 백업 목록 마지막'), block: <BackupNow /> },
        { label: tr('자동 백업'), desc: sentences(tr('기록, 첨부, 설정을 정한 때마다 저장합니다. 꺼도 기록만 담은 안전 백업은 하루에 하나씩 만듭니다.'), sounds), words: trLater('주기'), control: <Toggle k="auto_backup_enabled" label={tr('자동 백업')} /> },
        { label: tr('한 곳 더 저장'), desc: tr('디스크가 고장 나도 남도록 외장 디스크나 NAS를 고르면, 백업을 만들 때마다 그곳에도 복사합니다.'), words: trLater('두 번째 위치 usb 네트워크'), block: <SecondDir /> }
      ],
      more: {
        rows: [
          { label: tr('자동 백업 주기'), control: <Pick k="auto_backup_interval_hours" label={tr('자동 백업 주기')} options={[1, 2, 4, 6, 12, 24, 48, 72, 168].map((h) => ({ value: String(h), label: every(h) }))} /> },
          { label: tr('남겨 둘 자동 백업'), words: trLater('개수'), control: <Pick k="auto_backup_max_count" label={tr('남겨 둘 자동 백업')} options={nums([3, 5, 7, 10, 14, 30], (n) => tr('{n}개', { n }))} /> },
          { label: tr('자동 백업 보관 기간'), control: <Pick k="backup_retention_days" label={tr('자동 백업 보관 기간')} options={nums([0, 7, 14, 30, 60], (n) => tr('{n}일@@동안', { n }), tr('제한 없음'))} /> },
          { label: tr('자동 백업 폴더'), words: trLater('저장 위치 경로'), block: <PathSetting k="auto_backup_path" title={tr('자동 백업을 저장할 폴더')} empty={tr('데이터 폴더의 AutoBackups')} /> },
          { label: tr('큰 백업 나누기'), desc: tr('정한 크기를 넘으면 직접 만든 백업을 여러 파일로 나눕니다. 복원할 때는 조각이 모두 있어야 합니다.'), words: trLater('분할 용량'), control: <Toggle k="backup_split_enabled" label={tr('큰 백업 나누기')} /> },
          ...(settings['backup_split_enabled'] === 'true' ? [{ label: tr('나눌 크기'), words: trLater('분할 용량'), control: <Pick k="backup_split_size_mb" label={tr('나눌 크기')} options={nums([100, 200, 300, 500, 1000, 2000], (n) => `${n}MB`)} /> }] : []),
          { label: tr('직접 백업할 때 여는 폴더'), words: trLater('저장 위치 경로'), block: <PathSetting k="backup_default_path" title={tr('백업을 저장할 폴더')} empty={tr('문서 폴더')} /> }
        ],
        changed: [
          ...(auto ? [
            ...own('auto_backup_interval_hours', (v) => every(Number(v))), ...own('auto_backup_max_count', (v) => tr('{n}개 남김', { n: v })),
            ...own('backup_retention_days', (v) => tr('{n}일 보관', { n: v })), ...own('auto_backup_path', (v) => tr('자동 백업 폴더 {v}', { v }))
          ] : []),
          ...own('backup_split_enabled', () => tr('나누지 않음')), ...(settings['backup_split_enabled'] === 'true' ? own('backup_split_size_mb', (v) => tr('{v}MB마다 나눔', { v })) : []),
          ...own('backup_default_path', (v) => tr('직접 백업 폴더 {v}', { v }))
        ]
      }
    },
    {
      id: 'security', label: tr('보안'), icon: Lock, rows: [
        { label: tr('앱 잠금'), desc: tr('앱을 시작하거나 잠갔을 때 비밀번호를 묻습니다. 화면만 가리며 기록 파일을 암호화하지는 않습니다.'), words: trLater('비밀번호 암호'), block: <LockSettings /> },
        ...(lock?.enabled ? [{ label: tr('자동 잠금'), desc: tr('컴퓨터를 쓰지 않은 시간이 지나거나 화면이 잠기면 함께 잠급니다.'), words: trLater('시간'), control: <Pick k="v5_lock_minutes" label={tr('자동 잠금')} options={nums([0, 1, 3, 5, 10, 30, 60], (n) => tr('{n}분 뒤@@지나면', { n }), tr('끄기@@선택지'))} /> }] : []),
        {
          label: tr('내보내기 전 개인정보 확인'), desc: tr('내보내기, 보고서 복사, 인쇄를 할 때 주민등록번호처럼 보이는 번호가 있으면 알리고, 가려서 보낼 수 있게 합니다. 막지는 않고, 찾은 번호는 어디에도 적지 않습니다.'),
          words: trLater('주민등록번호 외국인등록번호 여권 운전면허 카드 계좌 휴대전화 마스킹 가리기'), control: <Toggle k="v5_privacy_check" label={tr('내보내기 전 개인정보 확인')} />
        },
        ...(settings['v5_privacy_check'] !== 'false' ? [{
          label: tr('알릴 번호'), desc: tr('끈 번호는 그것만 있을 때는 알리지 않고, 다른 번호와 함께 있으면 보입니다. 휴대전화 번호는 업무 기록에 흔해서 처음에는 꺼 두었습니다.'), words: trLater('개인정보 종류 휴대전화'), block: <PrivacyKinds />
        }] : []),
        // 맥은 \\서버 주소를 열지 않아 허용할 서버가 없다
        ...(!isMac || readServers(settings['v5_link_servers']).length ? [{ label: tr('연결을 허용한 서버'), desc: tr('공유 폴더의 파일 링크를 열 때 허용한 서버입니다. 취소하면 다음에 열 때 다시 묻습니다.'), words: trLater('공유 폴더 네트워크 nas 파일 링크 취소'), block: <LinkServers /> }] : [])
      ]
    },
    {
      id: 'company', label: tr('사내 모드'), icon: Building2, rows: [
        {
          label: tr('사내 모드'), words: trLater('회사 보안 폐쇄망 오프라인 브라우저 링크'), control: <CompanySwitch />,
          desc: sentences(tr('인터넷이 막힌 회사에서 쓰도록 잠급니다. 켜면 바깥 주소를 눌러도 브라우저를 열지 않고 주소만 보여 줍니다.'), company?.forced && byPolicy(company.contact))
        },
        ...(company && company.openLinks !== 'all' ? [{
          label: tr('사내 주소'), desc: tr('사설 IP와 점 없는 이름(http://groupware)은 처음부터 사내로 봅니다. 도메인을 더하면 그 아래 주소까지 브라우저로 엽니다.'),
          words: trLater('회사 도메인 그룹웨어 인트라넷 링크 허용'), block: <CompanyHosts />
        }] : []),
        {
          label: tr('구글 달력'), words: trLater('구글 캘린더 일정 연동 계정 google calendar'), block: <GoogleSetting />,
          desc: tr('구글 달력의 일정을 달력과 시간표에 함께 보입니다. 읽기만 하고 구글의 일정은 바꾸지 않습니다. 읽은 일정은 이 컴퓨터에만 두고, 기록, 백업, 맞추기에는 넣지 않습니다. 사내 모드를 켜면 막힙니다.')
        },
        { label: tr('막은 연결'), desc: tr('DotMemo는 스스로 인터넷에 연결하지 않습니다. 앱 안에서 밖으로 나가는 연결은 사내 모드를 끄더라도 늘 막습니다. 사용자가 이은 AI 서버와 구글 달력만, 쓰는 동안에만 엽니다. 사내 모드를 켜면 구글 달력도 막습니다.'), words: trLater('점검 네트워크 차단 인터넷 통신'), block: <Connections /> },
        {
          label: tr('보안 담당자에게 보여 줄 요약'), desc: tr('저장하는 곳, 쓰는 권한, 막은 연결, 실행 파일의 SHA-256, 오픈소스를 한 장에 모읍니다.'),
          words: trLater('보안 요약 심사 허가 해시 보고'), control: open(tr('요약 보기'), 'companyReport')
        },
        ...(company?.sources.length ? [{
          label: tr('회사 정책 파일'), desc: tr('관리자가 둔 파일입니다. 정책으로 정한 것은 여기서 바꿀 수 없습니다.'), words: trLater('관리자 policy'), block: <PolicyFiles sources={company.sources} />
        }] : [])
      ]
    },
    {
      id: 'about', label: tr('정보@@설정'), icon: Info, rows: [
        { label: 'DotMemo', desc: info ? tr('버전 {version}', { version: info.version }) : '', control: open(tr('새로운 기능'), 'whatsNew') },
        { label: tr('사용자 가이드'), words: trLater('도움말 사용법'), control: open(tr('가이드 열기'), 'guide') },
        { label: tr('움직이는 설명서'), desc: tr('실제 화면으로 사용법을 보여 줍니다. 파일로 저장해 보내면 DotMemo가 없는 컴퓨터에서도 브라우저로 볼 수 있습니다.'), words: trLater('도움말 사용법 동영상 영상 가이드 html'), control: <div className={s.inline}><MovingGuide save /></div> },
        { label: tr('단축키 모음'), control: open(tr('단축키 보기'), 'shortcuts') },
        { label: tr('상태 확인'), desc: tr('문제가 있으면 결과를 복사해 알려 주세요. 기록의 제목과 본문, 이름, 폴더 경로는 넣지 않습니다.'), words: trLater('진단 오류 로그 알림 시험 버전 문제 점검'), block: <Status /> },
        { label: tr('인터넷 연결'), desc: tr('DotMemo는 스스로 인터넷에 연결하지 않습니다. 기록은 이 컴퓨터의 데이터 폴더에 저장되고, 두 컴퓨터 맞추기를 켜면 고른 폴더에도 저장됩니다. AI 서버를 이으면 시킬 때만 고른 글을 그 서버로 보냅니다. 구글 달력을 이으면 일정을 읽어 오기만 합니다.'), words: trLater('오프라인 개인정보') },
        { label: tr('오픈소스 라이선스'), desc: tr('DotMemo에 든 오픈소스의 이름과 라이선스 전문입니다. 글 파일로 저장할 수 있습니다.'), words: trLater('저작권 고지 license mit'), control: open(tr('라이선스 보기'), 'licenses') }
      ]
    }
  ]
}

function RowView({ row }: { row: Row }): ReactElement {
  return (
    <div className={s.row} data-block={!!row.block} data-spot={row.spot}>
      <div className={s.rowText}><strong>{row.label}</strong>{row.desc && <span>{row.desc}</span>}</div>
      {row.control && <div className={s.rowControl}>{row.control}</div>}
      {row.block}
    </div>
  )
}

function MoreRows({ more }: { more: More }): ReactElement {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={s.more} aria-expanded={open} onClick={() => setOpen(!open)}>
        <ChevronRight size={16} className={s.chevron} data-open={open} />
        <span className={s.moreText}>{tr('자세한 설정')}{!open && more.changed.length > 0 && <span className={cx('truncate', s.moreNow)} title={more.changed.join(' · ')}>{more.changed.join(' · ')}</span>}</span>
      </button>
      {open && more.rows.map((r) => <RowView key={r.label} row={r} />)}
    </>
  )
}

export function SettingsDialog({ onClose, initial }: Close & { initial?: string }): ReactElement {
  const sections = useSections()
  const settings = useSettings()
  const focus = useDialogFocus()
  const [page, spot] = (initial ?? '').split('/')
  const [active, setActive] = useState<SectionId>(sections.find((x) => x.id === page)?.id ?? 'general')
  const [q, setQ] = useState('')
  const content = useRef<HTMLDivElement>(null)
  const nav = useRef<HTMLElement>(null)
  const body = useRef<HTMLDivElement>(null)
  useTurn(body, sections.findIndex((x) => x.id === active), 0, 12)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 분류를 바꿀 때 맨 위로
  useEffect(() => { content.current?.scrollTo(0, 0) }, [active, q])
  // 다른 화면에서 한 줄을 바로 열었으면 그 줄을 보인다
  useEffect(() => {
    const row = spot && content.current?.querySelector(`[data-spot="${CSS.escape(spot)}"]`)
    if (!row) return undefined
    row.scrollIntoView({ block: 'start' })
    // 메뉴에서 열었으면 닫히는 메뉴가 초점을 한 번 가져가므로 그 뒤에 옮긴다
    let t = 0
    const go = (): void => {
      // 쓸 때 읽는 줄이면 다 읽은 뒤에 옮긴다
      if (row.querySelector('[data-wait]')) { t = window.setTimeout(go, 30); return }
      // 읽고 나서 아래에 줄이 늘었으면 그 줄을 다시 맨 위로
      row.scrollIntoView({ block: 'start' })
      ;(row.querySelector<HTMLElement>('[data-today]') ?? row.querySelector<HTMLElement>(':checked, button, input'))?.focus({ preventScroll: true })
    }
    t = window.setTimeout(go, 30)
    return () => clearTimeout(t)
  }, [spot])
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const hit = (r: Row): boolean => { const t = `${r.label} ${r.desc ?? ''} ${r.words ? `${tr(r.words)} ${original(r.words)}` : ''}`.toLowerCase(); return words.every((w) => t.includes(w)) }
  const shown = words.length ? sections.map((x) => ({ ...x, rows: [...x.rows, ...(x.more?.rows ?? [])].filter(hit), more: undefined })) : sections.filter((x) => x.id === active)
  const found = shown.some((x) => x.rows.length) || matchCommands(q.trim(), settings).length > 0
  return (
    <Dialog title={tr('설정')} onClose={onClose} width={940} bare>
      <div className={s.settings} ref={focus} tabIndex={-1}>
        <nav className={s.nav} aria-label={tr('설정 분류')} ref={nav}>
          <Glide of={nav} sig={words.length ? '' : active} to='[aria-current="page"]' />
          <div className={s.search}><Search size={14} /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('설정 찾기')} aria-label={tr('설정 찾기')} autoFocus={!spot} /></div>
          {sections.map((x) => (
            <button key={x.id} type="button" className={s.navItem} aria-current={!words.length && x.id === active ? 'page' : undefined} onClick={() => { setQ(''); setActive(x.id) }}>
              <x.icon size={16} />{x.label}
            </button>
          ))}
        </nav>
        <div className={s.content} ref={content}>
          <div className={s.close}><IconButton icon={X} label={tr('닫기')} onClick={onClose} /></div>
          <div ref={body}>
          {shown.map((x) => {
            const extra = x.extra?.(q.trim())
            if (words.length && !x.rows.length && !extra) return null
            return (
              <section key={x.id} data-section={x.id}>
                {!words.length ? <h2>{x.label}</h2> : x.rows.length > 0 && <h3>{x.label}</h3>}
                {x.rows.map((r) => <Fragment key={r.label}>{r.head && !words.length && <h3>{r.head}</h3>}<RowView row={r} /></Fragment>)}
                {x.more && <MoreRows more={x.more} />}
                {extra}
              </section>
            )
          })}
          {words.length > 0 && !found && <p className={s.muted} style={{ paddingTop: 16 }}>{tr('‘{q}’에 맞는 설정이 없습니다.', { q: q.trim() })}</p>}
          </div>
        </div>
      </div>
    </Dialog>
  )
}
