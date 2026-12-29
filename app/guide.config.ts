import { defineConfig } from '@playwright/test'

/** 움직이는 설명서 만들기: `pnpm guide`. 장 하나만 다시 만들려면 `pnpm guide -g write`처럼 장의 id를 준다 */
export default defineConfig({
  testDir: 'src/guide/capture', testMatch: 'record.ts', outputDir: 'test-results/guide',
  timeout: 300_000, workers: 5, fullyParallel: true, reporter: 'list',
  // 찍을 때마다 실제 화면을 새로 남기고 녹화한 것과 견준다(verify.ts)
  snapshotPathTemplate: 'out/guide-work/real/{arg}{ext}', updateSnapshots: 'none',
  globalSetup: './src/guide/capture/setup.ts', globalTeardown: './src/guide/capture/finish.ts'
})
