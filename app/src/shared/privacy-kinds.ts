/** 개인정보 확인이 찾는 번호의 종류. 설정 화면이 읽으므로, 찾는 규칙(privacy.ts)이 켤 때 딸려 오지 않게 따로 둔다 */
import { type Msg, trLater } from './i18n'
export type PrivacyKind = 'resident' | 'foreigner' | 'passport' | 'license' | 'card' | 'account' | 'mobile'
/** 화면에 보일 차례 */
export const PRIVACY_KINDS: readonly { id: PrivacyKind; label: Msg }[] = [
  { id: 'resident', label: trLater('주민등록번호') }, { id: 'foreigner', label: trLater('외국인등록번호') }, { id: 'passport', label: trLater('여권번호') }, { id: 'license', label: trLater('운전면허번호') },
  { id: 'card', label: trLater('카드번호') }, { id: 'account', label: trLater('계좌번호') }, { id: 'mobile', label: trLater('휴대전화 번호') }
]
/** 이 번호만 있을 때도 알릴 종류. off는 설정의 `v5_privacy_off`에 적은 뺀 종류다. 뺀 것도 다른 번호와 함께 있으면 보인다 */
export const alertKinds = (off = ''): ReadonlySet<PrivacyKind> => {
  const without = off.split(',')
  return new Set(PRIVACY_KINDS.map((k) => k.id).filter((k) => !without.includes(k)))
}
