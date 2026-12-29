/** 고치는 두 길의 말과 아이콘. 그림과 영상이, 도구 화면과 캡처와 녹화와 편집 창이 모두 같은 것을 쓴다 */
import { Pencil, PencilRuler } from 'lucide-react'
import { trLater } from '../../../../../shared/i18n'

export const SIMPLE = { label: trLater('간단'), icon: Pencil } as const
export const EXPERT = { label: trLater('전문가'), icon: PencilRuler } as const

/** 동영상 편집은 한 창에서 두 모드를 오간다. 고른 모드를 적어 두는 자리다. 창을 켤 때 읽고, 떠 있는 창은 적는 대로 따라 바꾼다 */
export const FILM = 'video-expert'
export const openFilmAs = (expert: boolean): void => localStorage.setItem(FILM, expert ? '1' : '0')
