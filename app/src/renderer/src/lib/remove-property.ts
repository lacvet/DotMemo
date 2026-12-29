import { confirm } from '../ui'
import { api, type PropertyDef } from './api'
import { toast, toastError } from './toast'
import { tr } from '../../../shared/i18n'

/** 속성 삭제. 기록 화면과 표의 속성 창이 함께 쓴다. 지웠으면 true */
export async function removeProperty(def: PropertyDef): Promise<boolean> {
  const message = tr('모든 기록에 입력한 이 속성의 값도 함께 지웁니다. 지운 직후에는 알림에서 되돌릴 수 있습니다.')
  if (!(await confirm({ title: tr('‘{name}’ 속성을 삭제할까요?', { name: def.name }), message, confirmLabel: tr('속성 삭제'), danger: true }))) return false
  const undo = await api.properties.removeDef(def.id)
  if (undo) toast(tr('‘{name}’ 속성을 삭제했습니다.', { name: def.name }), { label: tr('실행 취소'), run: () => void api.properties.undoRemoveDef(undo).catch(toastError) })
  return true
}
