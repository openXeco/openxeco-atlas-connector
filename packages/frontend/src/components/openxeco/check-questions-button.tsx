import { oxeCheckQuestions } from '@/app/actions/openxeco'
import React from 'react'
import { mutate } from 'swr'
import { ActionButton } from '@/components/ui/action-button'
import type { OxeQuestionsResult } from '@/types'

export const OxeCheckQuestionsButton = ({ onResponse }: { onResponse: (data: OxeQuestionsResult) => void }) => {
  const [state, formAction, pending] = React.useActionState(oxeCheckQuestions, undefined)

  React.useEffect(() => {
    if (state?.success && state?.data) {
      mutate('/api/openxeco')
      onResponse(state?.data)
    }
  }, [state, onResponse])

  return (
    <ActionButton formAction={formAction} pending={pending} state={state} label={'Check questions'} variant={'check'} />
  )
}
