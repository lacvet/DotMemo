/** 화면 안내가 짚는 네 곳 */
import type { Stop } from '../common/tour/Tour'
import { trLater } from '../../../../../shared/i18n'

export const STOPS: readonly Stop[] = [
  {
    at: '[role="toolbar"]', name: trLater('바로 하기'), side: 'top', title: trLater('할 일이 정해졌으면 여기서'),
    text: trLater('배경 지우기, 원근 바로잡기, 이어 붙이기, 가리기는 도구를 고르지 않고 바로 합니다.')
  },
  {
    at: '[role="toolbar"]', name: trLater('도구'), side: 'right', title: trLater('도구는 왼쪽, 굵기는 위'), text: trLater('도구를 고르면 위 줄이 그 도구의 굵기와 진하기로 바뀝니다.'),
    keys: [['B', trLater('붓')], ['E', trLater('지우개')], ['T', trLater('글')]]
  },
  {
    // 좁은 창에서는 판이 접혀 있어 여는 단추를 짚는다
    at: '[data-tour="layers"]', side: 'left', title: trLater('레이어는 겹쳐 놓은 종이'), text: trLater('새 레이어에 그리면 아래 그림은 그대로 남습니다. 눈 단추로 잠깐 숨길 수 있습니다.')
  },
  {
    at: '[data-tour="save"]', side: 'bottom', title: trLater('다 되면 여기서 남깁니다'),
    text: trLater('기록에 붙이거나 파일로 저장합니다. 다른 방법은 옆의 화살표에 있습니다. 저장하지 않고 닫아도 하던 것은 남습니다.')
  }
]
