/** 녹화한 파일의 이름과, 편집하기 단추를 보일지 */
import type { ToolDef } from '../../../shared/tools/registry'
import { stamp } from '../../services/data/files'

export const recordName = (now = new Date()): string => `record_${stamp(now)}.mp4`
/** 잘라 만든 파일의 이름 */
export const trimmedName = (name: string): string => name.replace(/(?:_cut)?( \(\d+\))?\.mp4$/i, '_cut.mp4')

/** 영상을 받는 도구가 표에 있고 회사가 끄지 않았는지 */
export const canOpenVideo = (tools: readonly ToolDef[], off: (what: NonNullable<ToolDef['policy']>) => boolean): boolean =>
  tools.some((t) => t.alone?.opens?.extensions.includes('mp4') && !(t.policy && off(t.policy)))
