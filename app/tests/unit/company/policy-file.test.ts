import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { policyPaths, readPolicies } from '../../../src/main/company/policy-file'
import { checkout, has } from '../services/old'

const dir = mkdtempSync(join(tmpdir(), 'snotion-policy-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))
let n = 0
const put = (text: string | Buffer): string => {
  const p = join(dir, `${++n}.json`)
  writeFileSync(p, text)
  return p
}
const one = async (text: string | Buffer) => (await readPolicies([put(text)]))[0]!

describe('정책 파일 읽기', () => {
  it('없는 파일은 건너뛰고, 있는 것은 모두 읽는다', async () => {
    const p = put('{"version":1,"companyMode":"on","internalHosts":["*.corp.example"],"contact":"정보보안팀 1234"}')
    expect(await readPolicies([join(dir, '없음.json'), p, join(p, '파일 아래.json')])).toEqual([
      {
        path: p,
        error: null,
        unknown: [],
        policy: {
          version: 1,
          companyMode: 'on',
          internalHosts: ['*.corp.example'],
          contact: '정보보안팀 1234'
        }
      }
    ])
  })
  it('메모장이 붙이는 BOM이 있어도 읽는다', async () =>
    expect((await one('\uFEFF{"version":1,"capture":"off"}')).policy).toEqual({
      version: 1,
      capture: 'off'
    }))
  it('모르는 항목은 따르지 않고 이름만 알린다', async () =>
    expect(await one('{"version":1,"recording":"off","printing":"off"}')).toMatchObject({
      policy: { version: 1, recording: 'off' },
      unknown: ['printing'],
      error: null
    }))
  const noTranscribe = '{"version":1,"transcribe":"off","capture":"off"}'
  it('받아쓰기를 끄는 transcribe를 읽는다', async () =>
    expect(await one(noTranscribe)).toMatchObject({ policy: { version: 1, transcribe: 'off', capture: 'off' }, unknown: [], error: null }))
  // 공개한 저장소처럼 옛 커밋이 없으면 견줄 수 없다
  it.skipIf(!has('725d0318'))('5.26.0은 transcribe를 모르는 항목으로 알리고 나머지를 따른다', async () => {
    const old = await import(/* @vite-ignore */ join(checkout('725d0318'), 'src/main/company/policy-schema.ts')) as typeof import('../../../src/main/company/policy-schema')
    expect(old.parsePolicy(noTranscribe)).toMatchObject({ policy: { version: 1, capture: 'off' }, unknown: ['transcribe'] })
  }, 60_000)
  it.each([
    ['JSON이 아니다', '{"version":1,', 'JSON 형식이 아닙니다'],
    ['비었다', '', 'JSON 형식이 아닙니다'],
    ['다른 버전', '{"version":2}', 'version'],
    ['값이 틀렸다', '{"version":1,"capture":"끔"}', 'capture'],
    ['목록 안이 틀렸다', '{"version":1,"internalHosts":[1]}', 'internalHosts'],
    ['묶음이 아니다', '[]', '항목이 올바르지 않습니다'],
    ['너무 크다', `{"version":1,"contact":"${'가'.repeat(40_000)}"}`, '너무 큽니다']
  ])('읽지 못하면 까닭을 남긴다: %s', async (_name, text, why) =>
    expect(await one(text)).toMatchObject({
      policy: null,
      error: expect.stringContaining(why)
    })
  )
  it('메모장의 유니코드(UTF-16)로 저장한 파일도 없는 것으로 치지 않는다', async () =>
    expect((await one(Buffer.from('\uFEFF{"version":1}', 'utf16le'))).policy).toBeNull())
  it('권한이 없어 열지 못하면 없는 것이 아니다', async () => {
    const deny = (): Promise<Buffer> => Promise.reject(Object.assign(new Error('x'), { code: 'EACCES' }))
    expect(await readPolicies(['/p'], deny)).toEqual([
      {
        path: '/p',
        policy: null,
        unknown: [],
        error: '파일을 열지 못했습니다 (EACCES)'
      }
    ])
  })
})
describe('읽는 자리', () => {
  it('관리자 자리와 실행 파일 옆을 본다. 무설치판은 받은 파일이 있는 폴더다', () => {
    expect(
      policyPaths({
        platform: 'win32',
        execPath: '/t/DotMemo.exe',
        portableDir: '/usb'
      })
    ).toEqual([
      'C:\\Program Files\\DotMemo\\policy.json',
      'C:\\Program Files\\S-Notion\\policy.json', // 예전 이름
      join('/usb', 'snotion-policy.json')
    ])
    expect(
      policyPaths({
        platform: 'darwin',
        execPath: '/Applications/DotMemo.app/Contents/MacOS/DotMemo',
        portableDir: undefined
      })
    ).toEqual(['/Library/Application Support/SNotion/policy.json', join('/Applications', 'snotion-policy.json')])
  })
})
