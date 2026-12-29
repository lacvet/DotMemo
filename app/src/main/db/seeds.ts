/** 새 DB에 처음부터 들어 있는 템플릿. 'id → 이름\n본문' */
import { migrate } from './migrate'
import { Sqlite } from './sqlite'

let made: ReadonlyMap<string, string> | null = null
export function seedTemplates(): ReadonlyMap<string, string> {
  if (made) return made
  const db = new Sqlite(':memory:')
  try {
    migrate(db)
    return (made = new Map(db.all('SELECT id, name, content FROM templates').map((r) => [r['id'], `${r['name']}\n${r['content']}`])))
  } finally {
    db.close()
  }
}
