/** 암호를 건 백업. 메인과 화면이 같은 기준과 문구를 쓴다 */
import { trLater } from './i18n'
export const SEALED_EXT = '.snbackup'
/** 파일을 가져간 사람이 얼마든지 되풀이해 넣어 볼 수 있어 화면 잠금보다 길게 받는다 */
export const MIN_BACKUP_PASSWORD = 8
/** worker와 IPC를 지나면 문구만 남으므로 화면은 이 문구로 알아보고 암호를 묻는다 */
export const NEED_PASSWORD = trLater('암호가 걸린 백업입니다. 암호를 입력하세요.')
export const WRONG_PASSWORD = trLater('백업 암호가 맞지 않습니다.')
