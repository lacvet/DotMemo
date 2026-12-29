/** 운영체제의 열쇠고리로 글을 암호화한다. AI 서버의 키와 구글 로그인을 이것으로 보관한다 */
import { safeStorage } from 'electron'

export interface Sealer {
  available(): Promise<boolean>
  seal(plain: string): Promise<Buffer>
  open(sealed: Buffer): Promise<string>
}
/** 시험에서는 키체인을 묻지 않는다 */
export const sealer: Sealer = process.env['SNOTION_E2E']
  ? { available: async () => true, seal: async (s) => Buffer.from(s).reverse(), open: async (b) => Buffer.from(b).reverse().toString() }
  : {
      available: () => safeStorage.isAsyncEncryptionAvailable(),
      seal: (s) => safeStorage.encryptStringAsync(s),
      open: async (b) => (await safeStorage.decryptStringAsync(b)).result
    }
