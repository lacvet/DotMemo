import { describe, expect, it } from 'vitest'
import { cleanHost, linkRule, lockedReason, mergeRules, readHosts, type PolicyFile, type PolicySource } from '../../../src/shared/company'

const file = (policy: Omit<PolicyFile, 'version'> | null, path = 'a'): PolicySource => ({
  path,
  policy: policy && { version: 1, ...policy },
  error: policy ? null : '깨짐',
  unknown: []
})
const off = { on: false, hosts: [] as string[] }
const on = { on: true, hosts: ['corp.example'] }

describe('정책 합치기', () => {
  it('정책이 없으면 설정을 따른다', () => {
    expect(mergeRules([], off)).toEqual({
      on: false,
      forced: false,
      off: [],
      openLinks: 'all',
      hostsForced: false,
      hostLists: [[]],
      mailLinks: true,
      contact: null
    })
    expect(mergeRules([], on)).toMatchObject({
      on: true,
      forced: false,
      openLinks: 'internal',
      hostLists: [['corp.example']]
    })
  })
  it('둘 다 있으면 항목마다 더 엄한 쪽을 따른다', () => {
    const a = file({
      capture: 'off',
      openLinks: 'internal',
      internalHosts: ['a.example'],
      contact: '보안팀'
    })
    const b = file({
      capture: 'on',
      recording: 'off',
      openLinks: 'none',
      mailLinks: 'off'
    })
    for (const list of [
      [a, b],
      [b, a]
    ])
      expect(mergeRules(list, off)).toMatchObject({
        off: ['capture', 'recording', 'voice', 'transcribe'],
        openLinks: 'none',
        mailLinks: false,
        contact: '보안팀'
      })
  })
  it('화면 캡처를 막으면 녹화도 막히고, 녹화만 막으면 캡처는 쓴다', () => {
    expect(mergeRules([file({ capture: 'off' })], off).off).toEqual(['capture', 'recording'])
    expect(mergeRules([file({ capture: 'off', recording: 'on' })], off).off).toEqual(['capture', 'recording'])
    expect(mergeRules([file({ recording: 'off' })], off).off).toEqual(['recording', 'voice', 'transcribe'])
  })
  it('녹음은 따로 끌 수 있고, 녹화나 마이크를 막은 회사에서도 꺼진다. 화면만 막은 회사에서는 쓴다', () => {
    expect(mergeRules([file({ voice: 'off' })], off).off).toEqual(['voice', 'transcribe'])
    expect(mergeRules([file({ microphone: 'off' })], off).off).toEqual(['microphone', 'voice', 'transcribe'])
    expect(mergeRules([file({ recording: 'off', voice: 'on' })], off).off).toEqual(['recording', 'voice', 'transcribe'])
    expect(mergeRules([file({ capture: 'off' })], off).off).not.toContain('voice')
  })
  it('받아쓰기는 transcribe로 따로 끈다. 녹음을 끄면 함께 꺼지고, 받아쓰기를 꺼도 녹음은 쓴다', () => {
    expect(mergeRules([file({ transcribe: 'off' })], off).off).toEqual(['transcribe'])
    expect(mergeRules([file({ transcribe: 'on', voice: 'off' })], off).off).toContain('transcribe')
    expect(mergeRules([file({ capture: 'off' })], off).off).not.toContain('transcribe')
  })
  it('동영상 편집은 따로 끈다. 화면을 읽지 않으므로 캡처와 녹화를 막아도 쓴다', () => {
    expect(mergeRules([file({ video: 'off' })], off).off).toEqual(['video'])
    expect(mergeRules([file({ capture: 'off', recording: 'off' })], off).off).not.toContain('video')
  })
  it('느슨한 값을 적어도 풀리지 않는다', () => {
    const loose = file({
      companyMode: 'off',
      capture: 'on',
      recording: 'on',
      microphone: 'on',
      openLinks: 'all',
      mailLinks: 'on',
      internalHosts: ['anywhere.example']
    })
    expect(mergeRules([loose], on)).toMatchObject({
      on: true,
      openLinks: 'internal'
    })
    const strict = file({
      companyMode: 'on',
      microphone: 'off',
      openLinks: 'internal',
      internalHosts: ['corp.example']
    })
    const r = mergeRules([strict, loose], off)
    expect(r).toMatchObject({
      on: true,
      forced: true,
      off: ['microphone', 'voice', 'transcribe'],
      openLinks: 'internal',
      hostsForced: true,
      hostLists: [['corp.example']]
    })
  })
  it('클립보드 모음은 clipboard로 끈다. 화면 캡처를 끈 것으로는 끄지 않는다', () => {
    expect(mergeRules([file({ clipboard: 'off' })], off).off).toEqual(['clipboard'])
    expect(mergeRules([file({ capture: 'off' })], off).off).not.toContain('clipboard')
  })
  it('읽지 못한 정책이 있으면 사내 모드를 켜고 도구를 모두 끈다', () => {
    expect(mergeRules([file(null)], off)).toMatchObject({
      on: true,
      forced: true,
      off: ['capture', 'recording', 'microphone', 'video', 'voice', 'transcribe', 'clipboard', 'ai', 'google'],
      openLinks: 'internal'
    })
  })
  it('정책으로 정한 설정은 바꾸지 못하고, 정하지 않은 것은 바꾼다', () => {
    const r = mergeRules(
      [
        file({
          companyMode: 'on',
          openLinks: 'internal',
          contact: '정보보안팀 1234'
        })
      ],
      off
    )
    expect(lockedReason({ v5_company_mode: 'false' }, r)).toContain('문의: 정보보안팀 1234')
    expect(lockedReason({ v5_company_hosts: '["x.example"]' }, r)).toContain('사내 주소')
    expect([
      lockedReason({ v5_company_mode: 'true' }, r),
      lockedReason({ theme: 'Dark' }, r),
      lockedReason({ v5_company_mode: 'false', v5_company_hosts: '[]' }, mergeRules([], on))
    ]).toEqual([null, null, null])
  })
})

describe('주소 열기', () => {
  const rule = (url: string, r = mergeRules([], on)): string => linkRule(new URL(url), r)
  it.each([
    'http://10.0.0.1/',
    'http://172.16.0.1/',
    'http://172.31.255.1/',
    'https://192.168.0.10:8443/a',
    'http://groupware/',
    'http://localhost:3000/',
    'http://127.0.0.1/',
    'http://[fd12:3456::1]/',
    'http://[fe80::1]/',
    'https://corp.example/',
    'https://wiki.corp.example/x',
    'https://WIKI.Corp.Example./',
    'http://0x0a000001/',
    'mailto:a@b.example'
  ])('사내 주소로 연다: %s', (u) => expect(rule(u)).toBe('open'))
  it.each([
    'https://example.com/',
    'http://172.32.0.1/',
    'http://172.15.0.1/',
    'http://11.0.0.1/',
    'http://192.169.0.1/',
    'https://corp.example.evil.example/',
    'https://notcorp.example/',
    'http://10.0.0.1@evil.example/',
    'http://10.0.0.1.evil.example/',
    'http://[2001:db8::1]/',
    'http://[::ffff:8.8.8.8]/',
    'http://8.8.8.8/'
  ])('바깥 주소로 막는다: %s', (u) => expect(rule(u)).toBe('outside'))
  it('사내 모드를 끄면 모두 연다', () => expect(rule('https://example.com/', mergeRules([], off))).toBe('open'))
  it('none이면 사내 주소도, mailLinks off면 메일도 열지 않는다', () => {
    const r = mergeRules([file({ openLinks: 'none', mailLinks: 'off' })], off)
    expect([rule('http://groupware/', r), rule('mailto:a@b.example', r)]).toEqual(['off', 'mail'])
  })
  it('정책이 사내 주소를 정하면 설정에 더한 것은 쓰지 않고, 정책이 둘이면 둘 다 맞아야 한다', () => {
    const a = file({ openLinks: 'internal', internalHosts: ['*.corp.example'] })
    const b = file(
      {
        openLinks: 'internal',
        internalHosts: ['wiki.corp.example', 'x.example']
      },
      'b'
    )
    const own = { on: true, hosts: ['mine.example'] }
    expect([
      rule('https://mine.example/', mergeRules([a], own)),
      rule('https://wiki.corp.example/', mergeRules([a, b], own)),
      rule('https://x.example/', mergeRules([a, b], own)),
      rule('https://hr.corp.example/', mergeRules([a, b], own))
    ]).toEqual(['outside', 'open', 'outside', 'outside'])
  })
})

describe('사내 도메인 적기', () => {
  it.each([
    ['corp.example', 'corp.example'],
    [' *.Corp.Example ', 'corp.example'],
    ['https://wiki.corp.example:8443/a?b=1', 'wiki.corp.example'],
    ['corp.example.', 'corp.example'],
    ['한글.example', 'xn--bj0bj06e.example']
  ])('%s', (a, b) => expect(cleanHost(a)).toBe(b))
  it.each(['', '*', 'com', '*.com', 'a b', 'http://', '..', '-a.example', 'a..b'])('쓸 수 없다: %s', (a) => expect(cleanHost(a)).toBeNull())
  it('깨진 값은 버린다', () => {
    expect([readHosts(undefined), readHosts('{'), readHosts('{}'), readHosts('["corp.example","com",3,"corp.example"]')]).toEqual([
      [],
      [],
      [],
      ['corp.example']
    ])
  })
})
