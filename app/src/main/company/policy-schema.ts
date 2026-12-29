/** 정책 파일의 모양을 확인한다. 정책 파일이 있을 때만 읽는다 */
import { tr } from '../../shared/i18n'
import { array, getDotPath, literal, maxLength, object, optional, picklist, pipe, safeParse, string } from 'valibot'
import type { PolicyFile } from '../../shared/company'

const toggle = optional(picklist(['on', 'off']))
const entries = {
  version: literal(1),
  companyMode: toggle,
  capture: toggle,
  recording: toggle,
  microphone: toggle,
  video: toggle,
  voice: toggle,
  transcribe: toggle,
  clipboard: toggle,
  ai: toggle,
  google: toggle,
  openLinks: optional(picklist(['all', 'internal', 'none'])),
  internalHosts: optional(array(string())),
  mailLinks: toggle,
  contact: optional(pipe(string(), maxLength(200)))
}
const schema = object(entries)

export function parsePolicy(text: string): { policy: PolicyFile; unknown: string[] } {
  const raw: unknown = JSON.parse(text)
  const r = safeParse(schema, raw)
  if (!r.success) throw new Error(tr("'{path}' 항목이 올바르지 않습니다", { path: getDotPath(r.issues[0]) ?? tr('전체@@정책') }))
  return { policy: r.output, unknown: Object.keys(raw as object).filter((k) => !(k in entries)) }
}
