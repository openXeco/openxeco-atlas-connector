'use client'

import { Button } from '@/components/ui/button'
import type { ApiClientError } from '@/lib/errors'

export const OxeReadError = ({
  error,
  message,
  onRetry,
  retrying,
}: {
  error?: ApiClientError
  message: string
  onRetry: () => void
  retrying: boolean
}) => {
  let description = message
  if (error?.statusCode === 503) {
    description = error.message
  } else if (error?.statusCode === 401) {
    description = 'Your connector session could not be authenticated. Please sign in again.'
  } else if (error?.statusCode === 403) {
    description = 'You do not have permission to access this data.'
  }

  return (
    <div role='alert' className='flex flex-wrap items-center gap-3 rounded-md bg-destructive/10 p-4'>
      <p className='flex-1 text-sm text-destructive'>{description}</p>
      <Button type='button' variant='outline' onClick={onRetry} disabled={retrying}>
        {retrying ? 'Retrying...' : 'Try again'}
      </Button>
    </div>
  )
}
