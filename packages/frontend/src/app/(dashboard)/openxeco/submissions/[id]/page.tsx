'use client'

import React from 'react'
import useSWR from 'swr'
import type { OxeSubmissionDetail, OxeQuestionsResult, OxeLocalQuestion, OxeLog } from '@/types'
import { apiFetcher, swrDefaultOptions } from '@/lib/swr'
import { Link } from '@/components/ui/link'
import { ArrowLeft } from 'lucide-react'
import { OxeViewSubmission } from '@/components/openxeco/view-submission'
import { OxeSubmissionReviewWizard } from '@/components/openxeco/submission-review-wizard'
import { OxeReadError } from '@/components/openxeco/read-error'
import { Button } from '@/components/ui/button'
import type { ApiClientError } from '@/lib/errors'

export default function ViewSubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = React.use(params)

  const { data, error, isLoading, isValidating, mutate } = useSWR<{ data: OxeSubmissionDetail }, ApiClientError>(
    `/api/openxeco/submissions/${id}`,
    apiFetcher,
    swrDefaultOptions,
  )

  const {
    data: questionsData,
    error: questionsError,
    isLoading: isQuestionsLoading,
    isValidating: isQuestionsValidating,
    mutate: reloadQuestions,
  } = useSWR<
    { data: { questions: OxeLocalQuestion[]; lastCheck?: OxeLog & { details: OxeQuestionsResult } } },
    ApiClientError
  >('/api/openxeco/questions', apiFetcher, {
    ...swrDefaultOptions,
  })

  const submission = data?.data
  if (error?.statusCode === 404) {
    return (
      <div className='flex min-h-[50vh] items-center justify-center'>
        <div className='text-center'>
          <h2 className='text-2xl font-bold'>Submission not found</h2>
          <p className='mt-2 text-muted-foreground'>
            This candidate may have been removed. Reload the submissions list.
          </p>
          <Link href='/openxeco?tab=submissions' variant='ghost'>
            Back to Submissions
          </Link>
          <Button type='button' variant='outline' onClick={() => void mutate()} disabled={isValidating}>
            {isValidating ? 'Retrying...' : 'Try again'}
          </Button>
        </div>
      </div>
    )
  }

  const readError = (
    <OxeReadError
      error={error}
      message={
        submission
          ? 'Unable to update this submission. Showing previously loaded data.'
          : 'Unable to load this submission. Please try again.'
      }
      onRetry={() => void mutate()}
      retrying={isValidating}
    />
  )
  if (error && (!submission || error.statusCode === 401 || error.statusCode === 403)) {
    return readError
  }
  if (!submission) {
    return isLoading ? <>Loading submission...</> : readError
  }

  const hasQuestionData = Array.isArray(questionsData?.data?.questions)
  const canUseQuestions = hasQuestionData && questionsError?.statusCode !== 401 && questionsError?.statusCode !== 403
  const questions = canUseQuestions ? questionsData.data.questions : []

  return (
    <>
      {error ? readError : null}
      <div className='mb-6 flex items-center justify-between'>
        <div className='flex items-center gap-4'>
          <Link href='/openxeco?tab=submissions' variant='ghost' aria-label='Back to submissions'>
            <ArrowLeft className={'h-5 w-5'} />
          </Link>
          <div>
            <h2 className='text-2xl font-bold tracking-tight'>{submission.companyName}</h2>
            <div className='mt-1 flex items-center gap-2'>
              {submission.importStatus === 'rejected' ? 'Rejected' : submission.validationStatus}
            </div>
          </div>
        </div>
      </div>
      {questionsError || (!isQuestionsLoading && !hasQuestionData) ? (
        <OxeReadError
          error={questionsError}
          message={
            canUseQuestions
              ? 'Unable to update question labels. Showing previously loaded labels.'
              : 'Unable to load question labels. Answers are shown without labels.'
          }
          onRetry={() => void reloadQuestions()}
          retrying={isQuestionsValidating}
        />
      ) : isQuestionsLoading && !hasQuestionData ? (
        <p role='status' className='mb-4 text-sm text-muted-foreground'>
          Loading question labels...
        </p>
      ) : null}
      <OxeViewSubmission submission={submission} questions={questions} />
      <OxeSubmissionReviewWizard key={submission.id} submission={submission} />
    </>
  )
}
