/** 처음 쓰는 사람에게 짚어 줄 네 곳. 넣는 자리는 모드마다 다르고, 화면에 없는 쪽은 건너뛴다 */
import type { Stop } from '../common/tour/Tour'
import { trLater } from '../../../../../shared/i18n'

export const STOPS: readonly Stop[] = [
  {
    at: 'section', name: trLater('시간 줄'), side: 'top', title: trLater('자르는 일은 모두 이 줄에서'), text: trLater('영상 위를 죽 끌어 필요 없는 구간을 고르고 들어냅니다. 원본 파일은 바뀌지 않습니다.'),
    keys: [['Space', trLater('재생과 멈춤')], ['S', trLater('나누기')]]
  },
  {
    at: '[role="toolbar"]', name: trLater('넣기'), side: 'top', title: trLater('보고 있는 장면에 넣기'), text: trLater('확대, 가리기, 화살표, 글을 지금 보이는 장면부터 넣습니다. 넣은 것은 끌어서 옮기고 끝을 끌어 길이를 바꿉니다.'),
    keys: [['2', trLater('가리기')], ['5', trLater('자막')]]
  },
  {
    at: '[data-shelf]', side: 'right', title: trLater('넣을 것은 왼쪽에'), text: trLater('재료, 글, 자막, 전환, 효과를 골라 누르면 보고 있는 장면에 들어갑니다. 고친 값은 오른쪽 판에서 바꿉니다.'),
    keys: [['T', trLater('전환 넣기')], ['5', trLater('자막')]]
  },
  {
    at: '[role="radiogroup"]', name: trLater('편집하는 방법'), side: 'bottom', title: trLater('간단하게, 더 자세하게'),
    text: trLater('전문가를 고르면 전환, 효과, 속도, 겹쳐 놓기까지 다룹니다. 오가도 만들던 것은 그대로입니다.')
  },
  { at: '[data-tour="save"]', side: 'bottom', title: trLater('다 되면 여기서 만듭니다'), text: trLater('파일로 저장하거나 기록에 붙입니다. 하던 것은 저절로 저장되니 언제든 닫아도 됩니다.'), keys: [['Ctrl+E', trLater('내보내기')]] }
]
