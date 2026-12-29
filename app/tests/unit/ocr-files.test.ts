// 그림을 읽는 모델과 글자 목록이 받은 그대로인지 본다
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const FILES = {
  'det.onnx': '193bab7a04fca699a6c82e6abb5b81bdb28177f0abd4062552b04908dafb19f8',
  'rec.onnx': '92f0b7785e64fc9090106a241cf4c1eb97472824558272751b88a2a4476d3a08',
  'keys.txt': 'a7872c929cd25cf615cdfea08579cf800db1943900fe683468df4dcff6f848bb',
  'rec-cjk.onnx': 'da72dc72ca4dc220df0dfde68c1dedc31c58d3e76a25871122e5056227d50092',
  'keys-cjk.txt': '17665d27ed39f0deb82007859992d626d3105d0ee4578c120b7c72138dc04d05'
}

describe('그림을 읽는 파일', () => {
  for (const [name, sum] of Object.entries(FILES)) {
    it(name, () => expect(createHash('sha256').update(readFileSync(join('build/ocr', name))).digest('hex')).toBe(sum))
  }
})
