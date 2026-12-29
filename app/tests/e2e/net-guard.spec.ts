/** 설치본과 같은 빌드에서 밖으로 가는 길이 모두 막혀 있는지 본다. 192.0.2.1과 .invalid는 비워 둔 주소라 막지 못했어도 아무 데도 닿지 않는다 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { launchApp } from './launch'

test('주 프로세스, 화면, 다른 세션, WebRTC가 밖으로 나가지 못한다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'snotion-net-'))
  const { app, page } = await launchApp(dir)
  try {
    const main = await app.evaluate(async ({ net, session }) => {
      const code = (p: Promise<unknown>): Promise<string> => p.then(() => '닿음', (e: { code?: string; message: string; cause?: { code?: string } }) => e.cause?.code ?? e.code ?? e.message)
      return {
        fetch: await code(fetch('http://192.0.2.1/')),
        electron: await code(net.fetch('http://192.0.2.1/')),
        other: await code(session.fromPartition('net-test').fetch('https://192.0.2.1/')),
        name: await code(session.defaultSession.resolveHost('snotion-test.invalid'))
      }
    })
    expect(main).toEqual({ fetch: 'EBLOCKED', electron: 'net::ERR_BLOCKED_BY_CLIENT', other: 'net::ERR_BLOCKED_BY_CLIENT', name: expect.stringContaining('ERR_NAME_NOT_RESOLVED') })
    const image = await page.evaluate(() => new Promise((r) => { const i = new Image(); i.onload = () => r('닿음'); i.onerror = () => r('막힘'); i.src = 'https://192.0.2.1/x.png' }))
    expect(image).toBe('막힘')
    const candidates = (servers: RTCIceServer[]): Promise<number> => page.evaluate(async (iceServers) => {
      const p = new RTCPeerConnection({ iceServers })
      let found = 0
      p.onicecandidate = (e) => { if (e.candidate?.candidate) found++ }
      p.createDataChannel('x')
      await p.setLocalDescription(await p.createOffer())
      for (let i = 0; i < 30 && p.iceGatheringState !== 'complete'; i++) await new Promise((r) => setTimeout(r, 100))
      p.close()
      return found
    }, servers)
    expect(await candidates([{ urls: 'stun:192.0.2.1:3478' }])).toBe(0)
    // 막는 설정을 풀면 나갈 길을 찾는다. 이 시험이 헛돌지 않는 것을 확인한다(서버를 주지 않아 아무 데도 보내지 않는다)
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.setWebRTCIPHandlingPolicy('default'))
    expect(await candidates([])).toBeGreaterThan(0)
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
