/** 다른 앱에서 열 수 있게 내보낼 때 고르는 앱 */
export const OUT_APPS = ['obsidian', 'notion', 'logseq', 'joplin', 'evernote'] as const
export type OutApp = (typeof OUT_APPS)[number]
