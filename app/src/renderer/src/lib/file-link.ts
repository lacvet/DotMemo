/** 본문의 파일 링크 열기. 파일이 있는지는 누른 뒤에 메인이 확인한다 */
import { readFileLink } from '../../../shared/file-link'
import { confirm } from '../ui'
import { api } from './api'
import { toast, toastError, useToasts } from './toast'
import { tr } from '../../../shared/i18n'

/** 보여 주고 복사할 위치. 탐색기 주소창에 그대로 붙여 넣을 수 있는 경로다 */
export const placeText = (ref: string): string => readFileLink(ref)?.path ?? ref
export const copyPlace = (ref: string): void => void api.clipboard.write({ text: placeText(ref) }).then(() => toast(tr('주소를 복사했습니다.')), toastError)

const failed = (message: string, ref: string): void => useToasts.getState().push({ kind: 'error', message, action: { label: tr('주소 복사'), run: () => copyPlace(ref) } }, 8000)

export async function openFileLink(ref: string, reveal = false): Promise<void> {
  const name = readFileLink(ref)?.name ?? ref
  let r = await api.app.openFileLink(ref, { reveal })
  if (r.status === 'ask') {
    const ok = await confirm({
      title: tr('‘{server}’ 서버에 연결할까요?', { server: r.server }),
      message: tr('‘{name}’의 원본이 이 서버의 공유 폴더에 있습니다. 연결할 때 이 컴퓨터의 로그인 정보가 서버로 전달될 수 있으니 아는 서버일 때만 여세요. 한 번 허락하면 이 컴퓨터에서는 다시 묻지 않습니다.', { name }),
      confirmLabel: tr('연결해서 열기')
    })
    if (!ok) return
    r = await api.app.openFileLink(ref, { reveal, allow: r.server })
  }
  if (r.status === 'shown' && !reveal) toast(tr('실행될 수 있거나 바로 열 수 없는 파일이라 폴더에서 보여 드립니다.'))
  if (r.status === 'elsewhere') failed(tr('이 컴퓨터에서는 열 수 없는 위치입니다.'), ref)
  if (r.status === 'missing') failed(tr('‘{name}’ 파일을 열 수 없습니다. 옮겨졌거나 지워졌는지, 볼 수 있는 권한이 있는지 확인하세요.', { name }), ref)
  if (r.status === 'slow') failed(tr('‘{name}’에 연결할 수 없습니다. 네트워크 연결을 확인하세요.', { name }), ref)
}
