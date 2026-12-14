'use client'

import { useRef, useState } from 'react'
import { useSWRConfig } from 'swr'
import { oxeImportSelectedSubmissions, type OxeBulkImportState } from '@/app/actions/openxeco'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Link } from '@/components/ui/link'
import type { OxeSubmission } from '@/types'

type ImportAttempt = {
  submissions: OxeSubmission[]
  result?: OxeBulkImportState
}

const SubmissionIdentity = ({ submission }: { submission: OxeSubmission }) => (
  <>
    <p className='break-words font-medium'>{submission.companyName || 'Unnamed submission'}</p>
    <p className='break-words text-sm text-muted-foreground'>
      {submission.userEmail?.trim() || `User ID: ${submission.sourceUserId}`}
    </p>
  </>
)

export const BulkImportDialog = ({
  submissions,
  onImported,
}: {
  submissions: OxeSubmission[]
  onImported: (submissionIds: string[]) => void
}) => {
  const [open, setOpen] = useState(false)
  const [attempt, setAttempt] = useState<ImportAttempt>()
  const inFlight = useRef(false)
  const { mutate } = useSWRConfig()
  const result = attempt?.result
  const pending = !!attempt && !result
  const completed = result?.success === true
  const reviewed = attempt?.submissions ?? submissions
  const byId = new Map(reviewed.map((submission) => [submission.id, submission]))
  const groups = completed
    ? [
        { label: 'Imported', items: result.data.created },
        { label: 'Skipped', items: result.data.skipped },
        { label: 'Failed', items: result.data.failed },
      ]
    : []

  const confirm = async () => {
    if (inFlight.current || !submissions.length) {
      return
    }

    inFlight.current = true
    const confirmed = submissions
    const candidateIds = confirmed.map(({ id }) => id)
    setAttempt({ submissions: confirmed })

    let outcome: OxeBulkImportState
    try {
      outcome = await oxeImportSelectedSubmissions(candidateIds)
    } catch {
      outcome = {
        success: false,
        error: 'Unable to confirm the bulk import outcome. Check the queue before trying again.',
      }
    }

    setAttempt({ submissions: confirmed, result: outcome })
    inFlight.current = false

    if (outcome.success) {
      onImported(outcome.data.created.map(({ submissionId }) => submissionId))
    }

    const detailKeys = new Set(candidateIds.map((id) => `/api/openxeco/submissions/${id}`))
    void mutate(
      (key) =>
        typeof key === 'string' &&
        (key === '/api/openxeco/submissions' ||
          key === '/api/openxeco/logs' ||
          detailKeys.has(key) ||
          key === '/api/entities' ||
          key.startsWith('/api/entities?')),
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (inFlight.current) {
          return
        }
        setOpen(next)
        if (!next) {
          setAttempt(undefined)
        }
      }}
    >
      <DialogTrigger asChild>
        <Button type='button' size='sm' disabled={submissions.length === 0}>
          Import selected
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{completed ? 'Bulk import results' : 'Review selected submissions'}</DialogTitle>
          <DialogDescription>
            {completed
              ? `${result.data.created.length} imported, ${result.data.skipped.length} skipped, ${result.data.failed.length} failed.`
              : `${reviewed.length} selected for draft import, including selections on other pages or hidden by filters.`}
          </DialogDescription>
        </DialogHeader>
        {result?.success === false ? (
          <p role='alert' className='text-sm text-destructive'>
            {result.error}
          </p>
        ) : null}
        {completed && result.message ? (
          <p role='status' className='text-sm'>
            {result.message}
          </p>
        ) : null}
        {completed ? (
          <div className='max-h-[50vh] space-y-4 overflow-y-auto'>
            {groups.map(({ label, items }) =>
              items.length ? (
                <section key={label} aria-label={label}>
                  <h3 className='mb-2 text-sm font-semibold'>
                    {label} ({items.length})
                  </h3>
                  <ul className='divide-y rounded-md border'>
                    {items.map((item) => {
                      const submission = byId.get(item.submissionId)
                      return (
                        <li key={item.submissionId} className='px-3 py-2'>
                          {submission ? <SubmissionIdentity submission={submission} /> : <p>{item.submissionId}</p>}
                          {'entityId' in item ? (
                            <Link href={`/entities/${item.entityId}`} variant='link' className='h-auto p-0'>
                              View entity
                            </Link>
                          ) : (
                            <p className='mt-1 text-sm'>{item.reason}</p>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ) : null,
            )}
          </div>
        ) : reviewed.length ? (
          <ul className='max-h-[50vh] divide-y overflow-y-auto rounded-md border' aria-label='Selected submissions'>
            {reviewed.map((submission) => (
              <li key={submission.id} className='px-3 py-2'>
                <SubmissionIdentity submission={submission} />
              </li>
            ))}
          </ul>
        ) : (
          <p role='status' className='text-sm text-muted-foreground'>
            No selected submissions are still eligible.
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button type='button' variant='outline' disabled={pending}>
              {result ? 'Close' : 'Cancel'}
            </Button>
          </DialogClose>
          {!result ? (
            <Button type='button' onClick={() => void confirm()} disabled={pending || !submissions.length}>
              {pending ? 'Importing...' : 'Confirm draft import'}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
