import { defineConfig } from '@playwright/test'

// 시험은 한국어 화면의 글을 찾는다. 이 컴퓨터의 언어를 따르지 않는다
process.env['SNOTION_SYSTEM_LANG'] ??= 'ko'

export default defineConfig({ testDir: 'tests/e2e', outputDir: `test-results/${process.env['SNOTION_OUT'] ?? 'out'}`, timeout: 30_000, workers: 2, fullyParallel: true, globalTimeout: 480_000, reporter: 'list', use: { trace: 'retain-on-failure' } })
