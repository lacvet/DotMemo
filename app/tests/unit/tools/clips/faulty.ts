/**
 * 디스크가 잠깐 말을 듣지 않는 때(회사 PC의 보안 프로그램이 파일을 잡는 때)를 흉내 낸다.
 * 쓰는 시험은 `vi.mock('node:fs/promises', async (original) => (await import('./faulty')).faulty(await original()))`를 적는다
 */
import { basename } from 'node:path'
import type { KeyGuard } from '../../../../src/main/tools/clips/vault'

export type Op = 'read' | 'list' | 'rename' | 'remove' | 'write' | 'append'
/** 그 일과 이름이 맞으면 그 까닭으로 실패한다. times가 있으면 그만큼만 실패한다 */
export const disk = { deny: null as null | { code: string; op: Op; name: RegExp; times?: number | undefined } }

export function faulty(real: typeof import('node:fs/promises')): typeof import('node:fs/promises') {
  const guarded = <F extends (...x: never[]) => unknown>(op: Op, work: F): F => (async (...x: unknown[]) => {
    const d = disk.deny
    if (d && d.op === op && d.name.test(basename(String(x[0])))) {
      if (d.times !== undefined && --d.times <= 0) disk.deny = null
      // 덧붙이다 막히면 앞의 몇 바이트만 남는다
      if (op === 'append') await real.appendFile(x[0] as string, (x[1] as Buffer).subarray(0, 3))
      throw Object.assign(new Error(d.code), { code: d.code })
    }
    return (work as unknown as (...y: unknown[]) => unknown)(...x)
  }) as unknown as F
  return {
    ...real,
    readFile: guarded('read', real.readFile), readdir: guarded('list', real.readdir), rename: guarded('rename', real.rename),
    rm: guarded('remove', real.rm), writeFile: guarded('write', real.writeFile), appendFile: guarded('append', real.appendFile)
  }
}

export const guard: KeyGuard = {
  available: async () => true,
  wrap: async (plain) => Buffer.from([...Buffer.from(plain)].reverse()),
  unwrap: async (data) => ({ value: Buffer.from([...data].reverse()).toString(), rewrap: false })
}
