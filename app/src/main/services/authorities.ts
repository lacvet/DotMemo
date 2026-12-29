import tls from 'node:tls'

let trusted: string[] | undefined
/** 사내 인증 기관은 운영체제에만 등록되어 있다. 확인을 끄는 길은 두지 않는다 */
export const authorities = (): string[] => (trusted ??= [...new Set([...tls.getCACertificates('default'), ...tls.getCACertificates('system')])])
