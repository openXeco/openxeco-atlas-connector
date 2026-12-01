import { oxeRefreshSubmissions } from '@/app/actions/openxeco'
import React from 'react'
import { mutate } from 'swr'
import { ActionButton } from '@/components/ui/action-button'

export const OxeRefreshSubmissionsButton = () => {
  const [state, formAction, pending] = React.useActionState(oxeRefreshSubmissions, undefined)

  React.useEffect(() => {
    if (state?.success) {
      mutate('/api/openxeco')
      mutate('/api/openxeco/logs')
      mutate('/api/openxeco/submissions')
    }
  }, [state])

  return (
    <div className='space-y-2'>
      <ActionButton
        formAction={formAction}
        pending={pending}
        state={state}
        label={'Refresh submissions'}
        variant={'refresh'}
      />
      {!pending && state?.success && state.data && state.data.failed > 0 ? (
        <p role='status' className='rounded-md bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300'>
          {state.data.failed} submission(s) could not be refreshed. Other submissions were processed. See the refresh
          log for source user IDs and failure reasons.
        </p>
      ) : null}
    </div>
  )
}
