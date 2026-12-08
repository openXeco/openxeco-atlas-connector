'use client'

import { oxeDisconnect } from '@/app/actions/openxeco'
import { ActionButton } from '@/components/ui/action-button'
import { mutate } from 'swr'
import React from 'react'

export const OxeLogoutButton = () => {
  const [state, formAction, pending] = React.useActionState(oxeDisconnect, undefined)

  React.useEffect(() => {
    if (state?.success) {
      mutate('/api/openxeco')
      mutate('/api/openxeco/submissions')
      mutate('/api/openxeco/logs')
    }
  }, [state])

  return (
    <ActionButton formAction={formAction} pending={pending} state={state} label={'Disconnect'} variant={'logout'} />
  )
}
