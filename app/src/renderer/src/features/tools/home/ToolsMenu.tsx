/** 사이드바 '도구' 줄 끝의 화살표. 어느 화면에서든 도구를 켜거나 하던 것을 이어서 한다 */
import { ChevronDown, Component } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { isOff, TOOLS } from '../../../../../shared/tools/registry'
import { api } from '../../../lib/api'
import { useCompany, useSettings } from '../../../lib/queries'
import { runCommand } from '../../../lib/shortcuts'
import { useUi } from '../../../lib/store'
import { toastError } from '../../../lib/toast'
import { Menu } from '../../../ui'
import { inOrder } from './flows'
import { keyOf, startOf, whenOf } from './model'
import { Thumb, ToolIcon } from './ToolIcon'
import { useWorks } from './works'
import { tr } from '../../../../../shared/i18n'

const SHOWN = 3
export function ToolsMenu({ className }: { className?: string }): ReactElement {
  const [open, setOpen] = useState(false)
  const off = useCompany()?.off
  const settings = useSettings()
  const works = useWorks(open).data?.filter((w) => !w.lost).slice(0, SHOWN) ?? []
  return (
    <Menu
      side="right" open={open} onOpenChange={setOpen}
      trigger={<button type="button" className={className} aria-label={tr('도구 바로 켜기')} title={tr('도구 바로 켜기')}><ChevronDown size={14} aria-hidden /></button>}
      items={[
        ...inOrder(TOOLS).filter((t) => !isOff(t, off)).map((t) => ({
          label: tr(t.name), picture: <ToolIcon id={t.id} size={20} />, shortcut: keyOf(t, settings) ?? undefined, onSelect: () => void runCommand(startOf(t).id)
        })),
        ...(works.length ? [{ heading: tr('이어서 고치기') }] : []),
        ...works.map((w) => ({ label: w.title, picture: <Thumb w={w} small />, note: whenOf(w.at), onSelect: () => void api.works.open(w.id).catch(toastError) })),
        { separator: true as const },
        { label: tr('도구 화면 열기'), picture: <Component size={20} style={{ padding: 2 }} />, onSelect: () => useUi.getState().open({ type: 'tools' }) }
      ]}
    />
  )
}
