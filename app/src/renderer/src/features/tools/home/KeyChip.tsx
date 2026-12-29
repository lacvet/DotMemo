/** 카드에서 바로 정하는 단축키. 설정의 '도구'와 같은 값이다 */
import { type ReactElement, useId, useState } from 'react'
import type { GlobalKey, ToolDef } from '../../../../../shared/tools/registry'
import { isMac } from '../../../lib/api'
import { saveSetting, usePlatformInfo } from '../../../lib/platform'
import { useRecordKey } from '../../../lib/record-key'
import { formatShortcut } from '../../../lib/shortcuts'
import { toast } from '../../../lib/toast'
import { startOf } from './model'
import s from './key.module.css'
import { sentences, tr, trLater } from '../../../../../shared/i18n'

const HOLD = isMac ? trLater('⌘나 ⌥를 함께 누릅니다.') : trLater('Ctrl이나 Alt를 함께 누릅니다.')
export function KeyChip({ tool, settings }: { tool: ToolDef; settings: Readonly<Record<string, string>> }): ReactElement | null {
  const key = tool.globalKeys.find((k) => k.command === startOf(tool).id)
  return key ? <Chip k={key} name={tr(tool.name)} value={settings[key.setting] ?? ''} /> : null
}
function Chip({ k, name, value }: { k: GlobalKey; name: string; value: string }): ReactElement {
  const broken = usePlatformInfo()?.globalKeys.find((x) => x.setting === k.setting)?.error
  /** 눌렀지만 쓸 수 없는 조합과 까닭 */
  const [bad, setBad] = useState<{ keys: string; why: string } | null>(null)
  const [on, setOn] = useRecordKey((keys) => void save(keys), true)
  const note = useId()
  const save = async (keys: string): Promise<void> => {
    try {
      await saveSetting(k.setting, keys)
      if (keys) toast(tr('‘{name}’ 단축키를 정했습니다. 다른 앱을 쓰는 중에도 켜집니다.', { name }))
    } catch (e) {
      // 다시 누르지 않고 다른 조합을 이어서 눌러 본다
      setBad({ keys, why: e instanceof Error ? e.message : String(e) })
      setOn(true)
    }
  }
  const listen = (now: boolean): void => {
    setBad(null)
    setOn(now)
  }
  const shown = on ? (bad ? formatShortcut(bad.keys) : tr('키를 누르세요')) : value ? formatShortcut(value) : tr('단축키 정하기')
  return (
    <span className={s.key}>
      <button
        type="button" className={s.chip} data-on={on || undefined} data-none={(!value && !on) || undefined} data-bad={(!on && !!broken) || undefined}
        aria-label={value && !on ? tr('{name} 단축키 {keys}', { name, keys: shown }) : `${name} ${shown}`} aria-describedby={on ? note : undefined} title={on ? undefined : (broken ?? tr('다른 앱을 쓰는 중에도 켜는 단축키'))}
        onClick={() => listen(!on)} onBlur={() => listen(false)}
      >
        {shown}
      </button>
      {on && (
        <span className={s.note} id={note} role={bad ? 'alert' : 'status'} data-bad={!!bad || undefined}>
          {sentences(bad?.why ?? (value ? tr('다른 조합을 누르면 바뀝니다. Delete를 누르면 없앱니다.') : tr(HOLD)), tr('Esc를 누르면 그만둡니다.'))}</span>
      )}
    </span>
  )
}
