/** 양식이 없어졌거나 열지 않는 양식: 무엇인지와 어떻게 하면 되는지 */
import { FileX, Lock, type LucideIcon, Signature } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'
import type { FormProblem } from '../../../../shared/form/types'
import { type Msg, tr, trLater } from '../../../../shared/i18n'
import { EmptyState } from '../../ui'

const SAY: Record<Exclude<FormProblem, 'missing'>, { icon: LucideIcon; title: Msg; how: Msg }> = {
  macro: { icon: FileX, title: trLater('매크로가 든 양식은 쓰지 않습니다'), how: trLater('Word에서 형식을 .docx로 바꾸어 저장한 다음 고르세요.') },
  encrypted: { icon: Lock, title: trLater('암호를 걸었거나 예전 형식(.doc)인 파일입니다'), how: trLater('Word에서 암호 없이 .docx로 저장한 다음 고르세요.') },
  unreadable: { icon: Lock, title: trLater('이 파일은 읽지 못했습니다'), how: trLater('문서 보안 프로그램이 잠갔거나 깨진 파일입니다.') },
  signed: { icon: Signature, title: trLater('전자 서명이 든 양식입니다'), how: trLater('채우면 서명이 깨집니다. 서명하기 전의 양식을 고르세요.') },
  big: { icon: FileX, title: trLater('양식이 너무 큽니다'), how: trLater('파일은 20MB, 빈칸은 2,000개까지 쓸 수 있습니다. 큰 그림을 줄여 보세요.') }
}

export function Problem({ problem, name, children }: { problem: FormProblem; name: string; children: ReactNode }): ReactElement {
  const say = problem === 'missing' ? null : SAY[problem]
  return (
    <EmptyState bad icon={say?.icon ?? FileX} title={say ? tr(say.title) : tr('‘{name}’ 양식이 있던 자리에 없습니다', { name })}>
      <p>
        {say ? <><strong className="selectable">{name}</strong><br />{tr(say.how)}</> : tr('옮겼거나 이름을 바꾼 것 같습니다. 다시 고르면 전에 정한 칸을 그대로 씁니다.')}
      </p>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>{children}</div>
    </EmptyState>
  )
}
