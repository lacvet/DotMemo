import { lang } from '../../../../../../shared/i18n'
import { api } from '../../../../lib/api'

/** 맥에서는 Ctrl 대신 Cmd라고 알린다 */
export const forKeys = (text: string): string => (api.platform === 'darwin' ? (lang() === 'ko' ? text.replaceAll('Ctrl을', 'Cmd를') : text).replaceAll('Ctrl', 'Cmd') : text)
