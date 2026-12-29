/** 그림을 바꿔 저장하기 전에 보이는 글. 원래 그림이 남아 있을 수 있는 곳을 이 컴퓨터의 설정에 맞게 적는다 */
import type { SameImage, SyncState } from '../../../../../../shared/types'
import { tr } from '../../../../../../shared/i18n'

export interface Left {
  shared: boolean
  same: readonly SameImage[]
  /** 모자이크가 있다 */
  blurs: boolean
  /** 만든 백업이 있다 */
  backup: boolean
  sync: Pick<SyncState, 'status' | 'resume'>
}
const MOST = 5
const lines = (list: readonly string[]): string => list.map((x) => `· ${x}`).join('\n')

function sameNote(same: readonly SameImage[]): string {
  const names = same.slice(0, MOST).map((x) => (x.trashed
    ? tr('{file} (‘{title}’의 첨부 휴지통)', { file: x.fileName, title: x.entryTitle || tr('제목 없음') })
    : tr('{file} (‘{title}’의 첨부)', { file: x.fileName, title: x.entryTitle || tr('제목 없음') })))
  const more = same.length > MOST ? [tr('그 밖에 {n}개', { n: same.length - MOST })] : []
  return tr('가리지 않은 같은 그림이 앱에 더 있습니다. ‘파일’ 화면과 휴지통에서 따로 지우세요.\n{lines}', { lines: lines([...names, ...more]) })
}
export function leftNote({ shared, same, blurs, backup, sync }: Left): string {
  const left = [
    backup && tr('이미 만든 백업 파일'),
    // 껐어도 폴더에 있던 것은 그대로다
    (sync.status !== 'off' || sync.resume) && tr('맞추기 폴더와 다른 컴퓨터. 맞춘 뒤에도 30일 넘게 남을 수 있고, 그쪽에서도 이 그림을 고쳤으면 충돌 사본에 보입니다'),
    tr('데이터 폴더를 옮긴 적이 있으면 예전 폴더'),
    tr('그림을 가져온 원래 파일')
  ].filter((x) => typeof x === 'string')
  return [
    `${tr('가리거나 잘라 낸 곳은 되돌릴 수 없습니다.')}${same.length ? '' : tr(' 바꾸기 전 파일은 첨부와 휴지통에 남기지 않습니다.')}`,
    blurs && tr('모자이크한 글자는 맞혀 볼 수 있습니다. 꼭 숨길 것은 가리기로 덮으세요.'),
    shared && tr('이 그림을 함께 쓰는 다른 기록에서도 바뀝니다.'),
    same.length > 0 && sameNote(same),
    tr('다음 곳에는 원래 그림이 남아 있을 수 있으니 따로 지우세요.\n{lines}', { lines: lines(left) })
  ].filter(Boolean).join('\n\n')
}
