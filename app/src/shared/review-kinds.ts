/** 정리의 종류와 이름. 보고서의 머리글이 읽으므로, 모으고 고르는 계산(review.ts)이 켤 때 딸려 오지 않게 따로 둔다 */
import { type Msg, trLater } from './i18n'
export const REVIEW_KINDS = ['quarter', 'half', 'year'] as const
export type ReviewKind = (typeof REVIEW_KINDS)[number]
export const REVIEW_TITLE: Record<ReviewKind, Msg> = { quarter: trLater('분기 정리'), half: trLater('반기 정리'), year: trLater('연간 정리') }
