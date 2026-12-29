/** 고친 그림의 이름 뒤에 붙이는 말(그림_주석.png, 그림_편집_1.png). 다른 언어의 화면에서 붙인 것도 알아본다 */
import { tr } from './i18n'

const WORDS = '주석|편집|annotated|edited|注釈|編集|批注|编辑|chú thích|đã sửa'
const MARKS = new RegExp(`(?:_(?:${WORDS})(?:_\\d+)?)+$`)
/** 이름(확장자 제외)에서 붙인 말을 뗀다 */
export const unmarked = (stem: string): string => stem.normalize('NFC').replace(MARKS, '')
export const annotatedMark = (): string => `_${tr('주석@@파일 이름')}`
export const editedMark = (): string => `_${tr('편집@@파일 이름')}`
