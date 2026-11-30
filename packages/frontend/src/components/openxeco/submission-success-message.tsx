'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Link } from '@/components/ui/link'
import { Message } from '@/components/ui/message'

export function SubmissionSuccessMessage() {
  const params = useSearchParams()
  const outcome = params.get('outcome')
  const entityId = params.get('entityId')
  const [result, setResult] = useState({ outcome, entityId })

  useEffect(() => {
    if (outcome === 'imported' || outcome === 'rejected') {
      setResult({ outcome, entityId })
      const url = new URL(window.location.href)
      url.searchParams.delete('outcome')
      url.searchParams.delete('entityId')
      window.history.replaceState(null, '', url)
    }
  }, [outcome, entityId])

  if (result.outcome !== 'imported' && result.outcome !== 'rejected') {
    return null
  }

  return (
    <div ref={(notice) => notice?.scrollIntoView({ block: 'nearest' })} role='status'>
      <Message success durationSec={8}>
        {result.outcome === 'imported' ? (
          <>
            Submission imported as a draft.{' '}
            {result.entityId && (
              <Link href={`/entities/${encodeURIComponent(result.entityId)}`} variant='link' size='icon'>
                View entity
              </Link>
            )}
          </>
        ) : (
          'Submission rejected.'
        )}
      </Message>
    </div>
  )
}
