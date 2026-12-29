/** build/texts의 플러그인이 만든다 */
declare module 'virtual:texts' {
  export const loadPack: (pack: import('../../../build/texts/packs').Pack, lang: import('./langs').OtherLang) => Promise<Readonly<Record<string, string>>>
}
