'use client'

import { useId, useState } from 'react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { ActionState } from '@/types'

export const RejectSubmissionDialog = ({
  action,
  state,
  pending,
  disabled,
}: {
  action: (data: FormData) => void
  state: ActionState | null
  pending: boolean
  disabled: boolean
}) => {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const reasonId = useId()
  const error = submitted && !pending && state?.success === false ? state.error : undefined

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) {
          return
        }
        setOpen(next)
        if (!next) {
          setReason('')
          setSubmitted(false)
        }
      }}
    >
      <AlertDialogTrigger asChild>
        <Button type='button' variant='destructive' disabled={disabled}>
          Reject submission
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reject this submission?</AlertDialogTitle>
          <AlertDialogDescription>
            The submission will move to Rejected and will no longer be eligible for import.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <form
          className='space-y-4'
          action={(data) => {
            if (!pending && !disabled) {
              setSubmitted(true)
              action(data)
            }
          }}
        >
          <div className='space-y-2'>
            <Label htmlFor={reasonId}>Reason (optional)</Label>
            <Textarea
              id={reasonId}
              name='rejectionReason'
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              disabled={pending}
            />
          </div>
          {error ? (
            <p role='alert' className='text-sm text-destructive'>
              {error}
            </p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel type='button' disabled={pending}>
              Cancel
            </AlertDialogCancel>
            <Button type='submit' variant='destructive' disabled={pending || disabled}>
              {pending ? 'Rejecting...' : 'Reject submission'}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  )
}
