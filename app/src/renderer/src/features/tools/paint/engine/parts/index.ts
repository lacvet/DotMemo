/** 화면이 부를 수 있는 것. 일감을 더하면 여기에 한 줄을 더한다 */
import type { Desk } from '../desk'
import { Cut } from './cut'
import { Draw } from './draw'
import { Files } from './files'
import { Fx } from './fx'
import { Join } from './join'
import { Layers } from './layers'
import { Move } from './move'
import { Notes } from './notes'
import { Page } from './page'
import { Pour } from './pour'
import { Read } from './read'
import { Save } from './save'
import { Select } from './select'
import { Straight } from './straight'

export const partsOf = (desk: Desk) => {
  const page = new Page(desk)
  const read = new Read(desk, page)
  return {
    desk, page, files: new Files(desk, page), draw: new Draw(desk), fx: new Fx(desk), cut: new Cut(desk),
    straight: new Straight(desk, page), join: new Join(desk, page, read),
    layers: new Layers(desk, page), select: new Select(desk), move: new Move(desk), pour: new Pour(desk),
    notes: new Notes(desk, page), read, save: new Save(desk, page)
  }
}
export type Parts = ReturnType<typeof partsOf>
