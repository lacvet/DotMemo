/** 말하는 낱말의 모양과 색. 두 모드가 함께 쓴다. 자막마다 따로 두지 않고 모든 자막에 하나다 */
import { type CSSProperties, type ReactElement, useMemo } from 'react'
import { motion } from '../../../../lib/motion'
import { LONG, ofCaption, type Shots } from '../expert/sample'
import { SampleTile } from '../expert/Tile'
import tiles from '../expert/expert.module.css'
import { type Caption, SECOND, type WordStyle, type WordWay } from '../project/model'
import { lookOf, WORD_COLORS, WORD_NAMES } from '../project/presets'
import { setWord, sharedStyle } from '../project/styles'
import { edit } from '../state/edit'
import { useProject } from '../state/store'
import s from './word.module.css'
import { tr } from '../../../../../../shared/i18n'

const FIRST = WORD_COLORS[0]!.value
/** 견본의 두 낱말이 바뀌는 때를 가운데에 둔다. '말한 데까지'는 다 말하면 모두 같은 색이라 첫 낱말에서 멈춘다 */
const SEEN = { rest: LONG * 0.8, from: LONG / 2 - 0.3 * SECOND, to: LONG / 2 + 0.6 * SECOND }
export function WordTiles({ c, shots }: { c?: Caption; shots: Shots }): ReactElement {
  const p = useProject()
  const word = p.styles?.word
  const look = lookOf(c?.style ?? sharedStyle(p, 'caption'))
  const key = JSON.stringify([p.w, p.h, look, word?.color])
  // biome-ignore lint/correctness/useExhaustiveDependencies: 자막의 모양이나 낱말의 색이 바뀔 때만 다시 만든다
  const all = useMemo(() => WORD_NAMES.map((x) => ({ ...x, sample: ofCaption(look, x.how === 'sofar' ? { ...SEEN, rest: LONG * 0.3 } : SEEN, x.how && { how: x.how, color: word?.color }) })), [key])
  const to = (how: WordWay | undefined, color: string): WordStyle | null => (how ? { how, ...(color !== FIRST && { color }) } : null)
  return (
    <>
      <div className={tiles.tiles}>
        {all.map((x) => (
          <SampleTile
            key={tr(x.name)} name={tr(x.name)} pressed={word?.how === x.how} sample={x.sample} shots={shots}
            onPick={() => edit(tr('말하는 낱말: {name}', { name: tr(x.name) }), (q) => setWord(q, to(x.how, word?.color ?? FIRST)))}
          />
        ))}
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: 한 줄에 놓은 색 단추의 묶음 */}
      <div className={s.colors} role="group" aria-label={tr('낱말의 색')}>
        <span>{tr('낱말의 색')}</span>
        {WORD_COLORS.map((x) => (
          <button
            key={x.value} type="button" aria-label={tr(x.name)} title={tr(x.name)} aria-pressed={!!word && (word.color ?? FIRST) === x.value} style={{ '--c': x.value } as CSSProperties}
            // 강조하지 않고 있었으면 색으로 드러낸다
            onClick={() => edit(tr('낱말의 색'), (q) => setWord(q, to(word?.how ?? 'color', x.value)))}
          />
        ))}
      </div>
      <p className={tiles.tip}>{tr('말하는 때는 자막의 길이를 글자 수로 나누어 어림합니다.')}{motion() !== 'normal' && (word?.how === 'grow' || word?.how === 'plate') && tr(' 움직임을 줄여 두어 트는 동안에는 색만 바뀌고, 만든 영상에서는 고른 모양대로 움직입니다.')}
      </p>
    </>
  )
}
