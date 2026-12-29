import { defineConfig } from '@playwright/test'

/**
 * 저장소 첫 화면에 쓰는 파일 만들기. 먼저 `pnpm build`를 한다
 * `pnpm readme:shots`는 화면 그림(../Docs/readme/<언어>-<이름>.webp), `pnpm notices`는 오픈소스 고지(../THIRD_PARTY_NOTICES.txt)
 */
export default defineConfig({ testDir: 'src/guide/readme', testMatch: ['shoot.ts', 'notices.ts'], outputDir: 'test-results/readme', timeout: 90_000, workers: 2, fullyParallel: true, reporter: 'list' })
