'use client'

import { useActionState, useEffect, useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useWatch } from 'react-hook-form'
import useSWR, { useSWRConfig, type Arguments } from 'swr'
import { oxeImportDraft, oxeRejectSubmission, type OxeDraftImportState } from '@/app/actions/openxeco'
import { EntityWizard } from '@/components/entities/entity-wizard'
import { useEntityWizardForm } from '@/components/entities/entity-wizard/use-entity-wizard-form'
import { OxeReadError } from '@/components/openxeco/read-error'
import { RejectSubmissionDialog } from '@/components/openxeco/reject-submission-dialog'
import { Button } from '@/components/ui/button'
import type { ApiClientError } from '@/lib/errors'
import { apiFetcher, swrDefaultOptions } from '@/lib/swr'
import { entitySchema } from '@/schema'
import type { EntityFormData, EntityTaxonomies, OxeSubmissionDetail } from '@/types'
import { FIELD_LABELS } from '@/data/entities'

type ImportControls = {
  state: OxeDraftImportState | null
  pending: boolean
  submit: (values: EntityFormData) => void
}

export const OxeSubmissionReviewWizard = ({ submission }: { submission: OxeSubmissionDetail }) => {
  const [editor, setEditor] = useState<'unopened' | 'open' | 'hidden'>('unopened')
  const editorId = useId()
  const toggleRef = useRef<HTMLButtonElement>(null)
  const expanded = editor === 'open'
  const { mutate } = useSWRConfig()
  const router = useRouter()
  const [state, submit, pending] = useActionState(oxeImportDraft.bind(null, submission.id), null)
  const [rejection, reject, rejecting] = useActionState(oxeRejectSubmission.bind(null, submission.id), null)
  const importedEntityId = state?.success ? state.entityId : undefined
  const rejected = rejection?.success === true

  useEffect(() => {
    if (importedEntityId || rejected) {
      void mutate(
        (key: Arguments) =>
          typeof key === 'string' &&
          (key === '/api/openxeco/submissions' ||
            key === `/api/openxeco/submissions/${submission.id}` ||
            key === '/api/openxeco/logs' ||
            (importedEntityId &&
              (key === '/api/entities' ||
                key.startsWith('/api/entities?') ||
                key === `/api/entities/${importedEntityId}`))),
      )
      const params = new URLSearchParams({ tab: 'submissions', outcome: importedEntityId ? 'imported' : 'rejected' })
      if (importedEntityId) {
        params.set('entityId', importedEntityId)
      }
      router.replace(`/openxeco?${params}`)
    }
  }, [importedEntityId, mutate, rejected, router, submission.id])

  if (importedEntityId || rejected) {
    return null
  }

  const canReplace = submission.importStatus === 'imported' && !submission.entityId
  if (!pending && !rejecting && submission.importStatus !== 'pending' && !canReplace) {
    return null
  }

  return (
    <section className='mt-6 space-y-4' aria-label='Submission actions'>
      <div className='flex flex-wrap gap-3'>
        <Button
          ref={toggleRef}
          type='button'
          aria-expanded={expanded}
          aria-controls={editorId}
          disabled={pending || rejecting}
          onClick={() => setEditor(expanded ? 'hidden' : 'open')}
        >
          {expanded ? 'Hide wizard' : canReplace ? 'Create replacement draft' : 'Correct and import'}
        </Button>
        {submission.importStatus === 'pending' || rejecting ? (
          <RejectSubmissionDialog action={reject} state={rejection} pending={rejecting} disabled={pending} />
        ) : null}
      </div>
      <div id={editorId} hidden={!expanded}>
        {editor !== 'unopened' ? (
          <ReviewEditor
            submission={submission}
            importControls={{ state, pending: pending || rejecting, submit }}
            onCancel={() => {
              setEditor('unopened')
              toggleRef.current?.focus()
            }}
          />
        ) : null}
      </div>
    </section>
  )
}

const ReviewEditor = ({
  submission,
  onCancel,
  importControls,
}: {
  submission: OxeSubmissionDetail
  onCancel: () => void
  importControls: ImportControls
}) => {
  const { data, error, isLoading, isValidating, mutate } = useSWR<{ data: EntityTaxonomies }, ApiClientError>(
    '/api/taxonomies',
    apiFetcher,
    swrDefaultOptions,
  )

  if (error?.statusCode === 401 || error?.statusCode === 403 || (!data?.data && (!isLoading || error))) {
    return (
      <OxeReadError
        error={error}
        message='Unable to load taxonomy options for the review.'
        onRetry={() => void mutate()}
        retrying={isValidating}
      />
    )
  }
  if (!data?.data) {
    return <p role='status'>Loading review options...</p>
  }

  return (
    <ReviewForm submission={submission} taxonomies={data.data} onCancel={onCancel} importControls={importControls} />
  )
}

const ReviewForm = ({
  submission,
  taxonomies,
  onCancel,
  importControls: { state, pending, submit },
}: {
  submission: OxeSubmissionDetail
  taxonomies: EntityTaxonomies
  onCancel: () => void
  importControls: ImportControls
}) => {
  const [submittedValues, setSubmittedValues] = useState<EntityFormData>()
  const { prefill } = submission
  const country = taxonomies.countries.find(({ id }) => id === prefill.countryId)
  const isoCode = country?.metadata?.field_iso_code
  const form = useEntityWizardForm({
    ...prefill,
    countryCode: prefill.countryCode ?? (typeof isoCode === 'string' && isoCode.length === 2 ? isoCode : undefined),
  })
  const values = useWatch({ control: form.control })
  const validation = entitySchema.safeParse(values)
  const fieldIssues = new Map<string, string>()
  const failure = submittedValues && !pending && state?.success === false ? state : undefined
  const failureMessages = new Set(
    failure?.fieldIssues?.map(({ path, message }) =>
      path.length ? `${FIELD_LABELS[String(path[0])] ?? path.join('.')}: ${message}` : message,
    ),
  )

  if (!validation.success) {
    for (const issue of validation.error.issues) {
      const field = issue.path[0]
      if (typeof field === 'string' && !fieldIssues.has(field)) {
        fieldIssues.set(field, issue.message)
      }
    }
  }

  const reviewIssue = (field: keyof EntityFormData) => {
    if (failure && submittedValues && JSON.stringify(values[field]) === JSON.stringify(submittedValues[field])) {
      const issue = failure.fieldIssues?.find(({ path }) => path[0] === field)
      if (issue) {
        return issue.message
      }
    }
    const initialValue = form.formState.defaultValues?.[field]
    if (JSON.stringify(values[field]) === JSON.stringify(initialValue)) {
      const issue = submission.validationIssues?.errors.find((error) => error.field.split('.')[0] === field)
      if (issue) {
        return issue.message
      }
    }
    return fieldIssues.get(field)
  }

  return (
    <section aria-label='Editable entity review' className='mb-8'>
      {failure ? (
        <div
          role='alert'
          className='mx-auto mb-4 max-w-4xl space-y-2 rounded-md bg-destructive/10 p-4 text-sm text-destructive'
        >
          <p>{failure.error}</p>
          {failureMessages.size ? (
            <ul className='list-disc pl-5'>
              {[...failureMessages].map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      <EntityWizard
        onCancelAction={onCancel}
        taxonomies={taxonomies}
        useFormParams={form}
        reviewIssue={reviewIssue}
        isPending={pending}
        submitLabel='Import as draft'
        onSubmitValues={(values) => {
          setSubmittedValues(values)
          submit(values)
        }}
      />
    </section>
  )
}
