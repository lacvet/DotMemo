/**
 * 네 언어로 옮긴 기본 템플릿의 표식. 앱은 고른 언어의 글만 읽으므로, 다른 언어로 적힌 것은 이 표로 알아본다.
 * 번역을 고치면 시험(seed-marks.test.ts)이 맞는 값을 알린다
 */
import { createHash } from 'node:crypto'

export const markOf = (t: { name: string; content: string }): string => createHash('sha256').update(`${t.name}\n${t.content}`).digest('base64url').slice(0, 10)

export const SEED_MARKS: Readonly<Record<string, readonly string[]>> = {
  'tpl-daily': ['_s304lH24v', '5-h1uibHeM', '5-bBd0h7mF', 'E935N94l7D'],
  'tpl-meeting': ['UWnwOrlwiz', '7s5MkjoGMz', 'Wqn2tWRJ0M', 'F3p5pZOuaD'],
  'tpl-retrospect': ['f8nelfQV4X', 'La7T56k3Cd', 'BSi9_81Hy_', 'd1Kkoh-uKX'],
  'tpl-techdoc': ['Rd5ElSNLoB', '6NAkJ2WmZe', 'U7Bls6IQdw', '-GUtpBNzkJ'],
  'tpl-bugreport': ['IPQU6Sy2rH', 'iKjwXP6w8z', 'cy2T-scryn', 'Zmf_A-3ot-'],
  'tpl-weekly': ['yXrsMRZRyp', 'wCDF5m6uP5', 'BXlLnT97Q5', 'kEsAnAm8UD'],
  'tpl-1on1': ['A1RFbI_ZN0', '3KRaihPKeO', 'YXAD_vI4P1', '_RRaGRORLz'],
  'tpl-idea': ['FVnJhLLAMm', 'VYdCuu3D-v', 'xY54B6QBvC', 'zPhTWlLMg4'],
  'tpl-study': ['a9wEqi5fW2', 'H_1QyPay71', 'NRP-prl2xw', 'd8zaAnRiDb'],
  'tpl-decision': ['YkzyjiEtCE', 'W-Z8_0yYhq', 'p5T0gLmtWW', 'bim1CO1wux'],
  'tpl-project-plan': ['T7u6WbA1Yi', 'BqvklRkMFt', '6q3RgamTqe', 'Z-4EZpineX'],
  'tpl-changelog': ['q4aJMfD_lE', 'dSNvl6Xqmk', '6d-a7Z_GQc', 'chZlj3tmg-'],
  'tpl-brainstorm': ['2ga47LvngZ', 'O0DhImwLtC', 'GJ_46A0XZj', 'ln1kDUCFdq'],
  'tpl-incident': ['E_rHG05W24', 'Tbl9APqmcv', 'vNonuOkgwJ', 'pbosW8zUom'],
  'tpl-review': ['NmSKbfLBI3', 'AfImXIGgMH', 'LfM-4kAESO', 'xxuDghzlyh'],
  'tpl-handoff': ['9E62PW-5ry', 'tklOP3OWjh', 'vMygbtKkca', 'ukgktMbiG1'],
  'tpl-checklist': ['B0NilYxJwh', 'bmti0jMURr', 'nut9KvoUSU', '4tBQRgRLTu']
}
