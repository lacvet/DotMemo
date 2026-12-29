/** 단축키 바꾸기(설정)와 단축키 모음 */
import { RotateCcw, Search } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { COMMANDS, COMMAND_BY_ID, CATEGORIES, shortcutKey, shortcutOf, type Category, type CommandDef } from '../../../../shared/commands'
import { defaultOf, type SettingKey } from '../../../../shared/settings'
import { globalKeysOf, isOff, TOOLS } from '../../../../shared/tools/registry'
import { api } from '../../lib/api'
import { useCompany, useSettings } from '../../lib/queries'
import { useRecordKey } from '../../lib/record-key'
import { formatShortcut } from '../../lib/shortcuts'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { Button, IconButton, Input, Segmented } from '../../ui'
import { ToolKeys, useKeyedTools } from '../tools'
import { checkShortcut, conflicts, customized, swapValues } from './keys'
import { Frame, saveSetting, usePlatformInfo, type Close } from './parts'
import s from './settings.module.css'
import { type Msg, original, tr, trLater } from '../../../../shared/i18n'

/** 누르면 다음 키 입력을 단축키로 받는다 */
function KeyRecorder({ value, label, bad, onRecord }: { value: string; label: string; bad?: boolean; onRecord: (shortcut: string) => void }): ReactElement {
  const [on, setOn] = useRecordKey(onRecord)
  return (
    <button type="button" className={s.keyBtn} data-recording={on} data-bad={bad} data-empty={!value && !on} aria-label={tr('{label} 단축키 {value}', { label, value: value ? formatShortcut(value) : tr('없음') })} onClick={() => setOn(!on)} onBlur={() => setOn(false)}>
      {on ? tr('키를 누르세요') : value ? formatShortcut(value) : tr('없음')}
    </button>
  )
}

function CommandRow({ cmd, settings, clash }: { cmd: CommandDef; settings: Record<string, string>; clash?: string[] }): ReactElement {
  const [issue, setIssue] = useState<{ next: string; reason: string; swapWith?: CommandDef } | null>(null)
  const value = shortcutOf(cmd.id, settings)
  const changed = customized(settings).includes(cmd)
  // 다른 앱에서도 듣는 조합은 ‘일반’에서 바꾼다. 여기서 ‘없음’으로만 보이면 없는 줄 안다
  const global = globalKeysOf(TOOLS).find((k) => k.command === cmd.id)
  const anywhere = global && settings[global.setting]
  const save = (values: Record<string, string>): void => {
    setIssue(null)
    void api.settings.setMany(values).catch(toastError)
  }
  const record = (next: string): void => {
    const r = checkShortcut(cmd.id, next, settings)
    if (r.ok) save({ [shortcutKey(cmd.id)]: next })
    else setIssue({ next, ...r })
  }
  return (
    <div>
      <div className={s.keyRow} data-command={cmd.id}>
        <span>{tr(cmd.name)}{anywhere && <small className={s.muted}>{' '}{tr('· 어디서나 {formatShortcut}', { formatShortcut: formatShortcut(anywhere) })}</small>}</span>
        {changed && <IconButton icon={RotateCcw} size="sm" label={tr('기본값으로')} onClick={() => save({ [shortcutKey(cmd.id)]: '' })} />}
        <KeyRecorder value={value} label={tr(cmd.name)} bad={!!issue || !!clash} onRecord={record} />
      </div>
      {issue && (
        <div className={s.inline} role="alert" style={{ justifyContent: 'flex-end', paddingBottom: 8 }}>
          <span className={s.error}>{formatShortcut(issue.next)}: {issue.reason}</span>
          {issue.swapWith && <Button size="sm" onClick={() => save(swapValues(cmd.id, issue.swapWith!.id, issue.next, settings))}>{tr('서로 바꾸기')}</Button>}
          <Button size="sm" variant="ghost" onClick={() => setIssue(null)}>{tr('취소')}</Button>
        </div>
      )}
      {!issue && clash && <p className={s.error} style={{ textAlign: 'right', paddingBottom: 8 }}>{tr('‘{map}’와 겹칩니다.', { map: clash.map((id) => tr(COMMAND_BY_ID.get(id)!.name)).join(', ') })}</p>}
    </div>
  )
}

/** 다른 앱을 쓰는 중에도 듣는 단축키. 도구의 것은 등록 표에서 온다 */
const GLOBAL_KEYS: readonly { setting: SettingKey; name: Msg; note: Msg }[] = [
  { setting: 'v5_global_capture_shortcut', name: trLater('빠른 메모'), note: trLater('다른 앱을 쓰는 중에도 빠른 메모 창을 엽니다.') },
  ...globalKeysOf(TOOLS)
]
/** 회사 정책이 끈 도구의 것은 뺀다 */
export function useGlobalKeys(): typeof GLOBAL_KEYS {
  const off = useCompany()?.off
  const hidden = new Set<string>(globalKeysOf(TOOLS.filter((t) => isOff(t, off))).map((k) => k.setting))
  return GLOBAL_KEYS.filter((k) => !hidden.has(k.setting))
}
/** 앱이 앞에 없어도 동작하는 단축키. 등록에 실패하면 이유를 보여 준다 */
export function GlobalShortcut({ setting, name }: { setting: SettingKey; name: string }): ReactElement {
  const settings = useSettings()
  const info = usePlatformInfo()
  const [error, setError] = useState<string | null>(null)
  const value = settings[setting]!
  const first = defaultOf(setting)
  const save = (v: string): void => {
    setError(null)
    void saveSetting(setting, v).catch((e: unknown) => setError(`${v ? `${formatShortcut(v)}: ` : ''}${e instanceof Error ? e.message : String(e)}`))
  }
  const shown = error ?? info?.globalKeys.find((k) => k.setting === setting)?.error
  return (
    <div style={{ display: 'grid', justifyItems: 'end', gap: 4 }}>
      <div className={s.inline}>
        {value && <Button size="sm" variant="ghost" onClick={() => save('')}>{tr('끄기')}</Button>}
        {value !== first && <IconButton icon={RotateCcw} size="sm" label={tr('기본값으로')} onClick={() => save(first)} />}
        <KeyRecorder value={value} label={tr('전역 {name}', { name })} bad={!!shown} onRecord={save} />
      </div>
      {shown && <span className={s.error} role="alert" style={{ textAlign: 'right' }}>{shown}</span>}
    </div>
  )
}

const GROUPS = Object.keys(CATEGORIES) as Category[]
/** 한국어 이름으로도 찾는다 */
const match = (c: CommandDef, q: string, key: string): boolean => !q || `${tr(c.name)} ${original(c.name)} ${key} ${formatShortcut(key)}`.toLowerCase().includes(q.toLowerCase())

export const matchCommands = (q: string, settings: Record<string, string>): CommandDef[] => COMMANDS.filter((c) => match(c, q, shortcutOf(c.id, settings)))

export function ShortcutSettings({ query = '' }: { query?: string }): ReactElement {
  const settings = useSettings()
  const clash = conflicts(settings)
  const mine = customized(settings)
  const reset = (): void => {
    const before = Object.fromEntries(mine.map((c) => [shortcutKey(c.id), settings[shortcutKey(c.id)]!]))
    void api.settings.setMany(Object.fromEntries(mine.map((c) => [shortcutKey(c.id), '']))).then(() => toast(tr('단축키를 기본값으로 되돌렸습니다.'), { label: tr('실행 취소'), run: () => void api.settings.setMany(before).catch(toastError) })).catch(toastError)
  }
  return (
    <div>
      {!query && <div className={s.inline} style={{ justifyContent: 'space-between', paddingTop: 12 }}><span className={s.muted}>{tr('단축키를 누른 다음 새 조합을 입력하세요. Esc로 취소합니다.')}</span><Button size="sm" disabled={!mine.length} onClick={reset}>{tr('모두 기본값으로')}</Button></div>}
      {GROUPS.map((cat) => {
        const list = matchCommands(query, settings).filter((c) => c.category === cat)
        return list.length > 0 && (
          <section key={cat}>
            <h3>{tr(CATEGORIES[cat])}</h3>
            {list.map((c) => <CommandRow key={c.id} cmd={c} settings={settings} clash={clash.get(c.id)} />)}
          </section>
        )
      })}
    </div>
  )
}

const APP = 'app'
/** 편집기 안에서 쓰는 입력 규칙. 바꿀 수 없다 */
export interface FixedKey { keys: string; name: string }

export function ShortcutsDialog({ onClose, fixed }: Close & { fixed: { title: string; items: FixedKey[] }[] }): ReactElement {
  const settings = useSettings()
  const globalKeys = useGlobalKeys()
  const [q, setQ] = useState('')
  const tools = useKeyedTools()
  /** 어디의 단축키인지. 도구의 것은 그 창에서만 듣고 바꿀 수 없다 */
  const [of, setOf] = useState(APP)
  const groups = [
    ...GROUPS.map((cat) => ({ title: tr(CATEGORIES[cat]), items: COMMANDS.filter((c) => c.category === cat).map((c) => ({ name: tr(c.name), also: original(c.name), keys: shortcutOf(c.id, settings) })).filter((x) => x.keys) })),
    { title: tr('어디서나'), items: globalKeys.map((k) => ({ name: tr('{name} (다른 앱에서도)', { name: tr(k.name) }), keys: settings[k.setting]! })).filter((x) => x.keys) },
    ...fixed
  ].map((g: { title: string; items: (FixedKey & { also?: string })[] }) => ({ ...g, items: g.items.filter((x) => !q || `${x.name} ${x.also ?? ''} ${x.keys} ${formatShortcut(x.keys)}`.toLowerCase().includes(q.toLowerCase())) })).filter((g) => g.items.length)
  return (
    <Frame title={tr('단축키 모음')} onClose={onClose} width={760} height={640} actions={of === APP && <Button size="sm" onClick={() => useUi.getState().showDialog('settings', 'shortcuts')}>{tr('단축키 바꾸기')}</Button>}>
      <div className={s.search} style={{ margin: '0 0 12px' }}><Search size={14} /><Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('동작이나 키로 찾기')} aria-label={tr('단축키 찾기')} /></div>
      {tools.length > 0 && (
        <div className={s.inline} style={{ marginBottom: 12 }}>
          <Segmented label={tr('어디의 단축키')} value={of} options={[{ value: APP, label: tr('앱') }, ...tools.map((t) => ({ value: t.id, label: tr(t.name) }))]} onChange={setOf} />
        </div>
      )}
      {of === APP ? (
        <>
          <div className={s.sheet}>
            {groups.map((g) => (
              <section key={g.title}>
                <h3>{g.title}</h3>
                {g.items.map((x) => <div key={x.name} className={s.sheetRow}><span>{x.name}</span><kbd>{formatShortcut(x.keys)}</kbd></div>)}
              </section>
            ))}
          </div>
          {!groups.length && <p className={s.muted}>{tr('찾는 단축키가 없습니다.')}</p>}
        </>
      ) : <div style={{ containerType: 'inline-size' }}><ToolKeys id={of} q={q} /></div>}
    </Frame>
  )
}
