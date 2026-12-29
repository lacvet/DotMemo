/**
 * 연결 막기에 내는 하나뿐인 문. 사용자가 설정에서 이은 AI 서버나 구글 달력으로 요청을 보내는 동안만, 그 이름과 포트로만 연다.
 * 요청이 끝나면 닫히므로 앱의 다른 코드가 이 길로 나갈 수 없다
 */
const open = new Map<string, number>()
const key = (host: string, port: number): string => `${host.toLowerCase().replace(/^\[|\]$/g, '')} ${port}`

export async function through<T>(host: string, port: number, work: () => Promise<T>): Promise<T> {
  const k = key(host, port)
  open.set(k, (open.get(k) ?? 0) + 1)
  try {
    return await work()
  } finally {
    const left = open.get(k)! - 1
    if (left) open.set(k, left)
    else open.delete(k)
  }
}
/** port가 null이면 이름 찾기다. 문이 열린 이름만 찾는다 */
export function passes(host: string | null | undefined, port: number | null): boolean {
  if (!host || !open.size) return false
  if (port !== null) return open.has(key(host, port))
  const name = key(host, 0).slice(0, -1)
  return [...open.keys()].some((k) => k.startsWith(name))
}
