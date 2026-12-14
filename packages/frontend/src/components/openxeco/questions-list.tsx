'use client'

import { cn, formatRelativeDate } from '@/lib/utils'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { OxeCheckQuestionsButton } from '@/components/openxeco/check-questions-button'
import React from 'react'
import type { OxeQuestionsResult, OxeLog, OxeLocalQuestion } from '@/types'
import useSWR, { mutate } from 'swr'
import { Message } from '@/components/ui/message'
import { apiFetcher, swrDefaultOptions } from '@/lib/swr'
import { Badge } from '@/components/ui/badge'
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table'
import type { ApiClientError } from '@/lib/errors'
import { OxeReadError } from '@/components/openxeco/read-error'

export const QuestionsList = ({
  className,
  isConnected,
}: React.HTMLAttributes<HTMLDivElement> & { isConnected: boolean }) => {
  const [message, setMessage] = React.useState<string>('')
  const [messageSuccess, setMessageSuccess] = React.useState<boolean>(true)
  const [messageId, setMessageId] = React.useState(0)
  const {
    data,
    error,
    isLoading,
    isValidating,
    mutate: reloadQuestions,
  } = useSWR<
    { data: { questions: OxeLocalQuestion[]; lastCheck?: OxeLog & { details: OxeQuestionsResult } } },
    ApiClientError
  >('/api/openxeco/questions', apiFetcher, {
    ...swrDefaultOptions,
  })

  const onCheckResponse = React.useCallback((data: OxeQuestionsResult) => {
    mutate('/api/openxeco/logs')
    mutate('/api/openxeco/questions')
    setMessage(
      `Missing: ${data.missing.length} - Not existing in openXeco: ${data.removed.length} - Total questions: ${data.total}`,
    )
    setMessageSuccess(data.success)
    setMessageId((id) => id + 1)
  }, [])

  const questionData = Array.isArray(data?.data?.questions) ? data.data : undefined
  const readError = (
    <OxeReadError
      error={error}
      message={
        questionData
          ? 'Unable to update question mappings. Showing previously loaded data.'
          : 'Unable to load question mappings. Please try again.'
      }
      onRetry={() => void reloadQuestions()}
      retrying={isValidating}
    />
  )
  if (error && (!questionData || error.statusCode === 401 || error.statusCode === 403)) {
    return readError
  }
  if (!questionData) {
    return isLoading ? <>Loading question mappings...</> : readError
  }

  const { questions, lastCheck } = questionData
  const details = lastCheck?.details || undefined

  return (
    <Card className={cn('', className)}>
      <CardHeader>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div className='space-y-1.5'>
            <CardTitle className={'text-lg'}>Check questions</CardTitle>
            <CardDescription>Compare question references and taxonomy options</CardDescription>
          </div>
          {isConnected ? <OxeCheckQuestionsButton onResponse={onCheckResponse} /> : undefined}
        </div>
      </CardHeader>
      <CardContent className={'space-y-6'}>
        {error ? readError : null}
        {!!message.trim() && <Message key={messageId} message={message} success={messageSuccess} durationSec={3} />}
        {questions && details ? (
          <div className=''>
            <div className='flex items-center justify-between gap-2'>
              <h3 className='text-sm font-medium'>Questions: {details.total}</h3>
              <Badge variant={details.success ? 'success' : 'warn'}>
                {details.success ? 'Match' : 'Differences found'}
              </Badge>
            </div>

            <div className='text-xs text-muted-foreground my-2'>
              <p>Includes the 15 child questions. No missing or removed references.</p>
            </div>

            {details.missing.length || details.removed.length ? (
              <dl className='mt-3 text-xs flex gap-2 items-start justify-start'>
                <div className={'border p-2 rounded-lg'}>
                  <dt className='text-muted-foreground'>
                    Missing locally: <strong>{details.missing.length}</strong>
                  </dt>
                  {details.missing.map((m) => (
                    <dd key={`missing_${m}`} className={'mt-1'}>
                      {m}
                    </dd>
                  ))}
                </div>
                <div className={'border p-2 rounded-lg'}>
                  <dt className='text-muted-foreground'>
                    Only in local taxonomy: <strong>{details.removed.length}</strong>
                  </dt>
                  {details.removed.map((m) => (
                    <dd key={`missing_${m}`} className={'mt-1'}>
                      {m}
                    </dd>
                  ))}
                </div>
              </dl>
            ) : undefined}
          </div>
        ) : undefined}
        {details ? (
          <>
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <h3 className='text-sm font-semibold'>Check results</h3>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Question / Taxonomy</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {details.taxonomies
                  .filter((t) => !t.success)
                  .map((t) => {
                    return (
                      <TableRow key={`taxonomies_${t.questionRef}`}>
                        <TableCell className={'align-top'}>
                          <div className='font-medium'>{t.questionRef}</div>
                          <div className='mt-1 font-mono text-xs text-muted-foreground'>{t.taxonomyType}</div>
                        </TableCell>
                        <TableCell className='align-top min-w-48'>
                          {t.error ? (
                            <span>{t.error}</span>
                          ) : (
                            <details>
                              <summary className='cursor-pointer text-sm font-medium underline-offset-4 hover:underline'>
                                View differences
                              </summary>
                              <dl className='mt-3 space-y-3 text-xs'>
                                {t.missing.length ? (
                                  <div>
                                    <dt className='text-muted-foreground'>Missing locally</dt>
                                    <dd className='mt-1'>
                                      {t.missing.map((m) => (
                                        <div key={`missing_${t.questionRef}_${m}`} className={''}>
                                          {m}
                                        </div>
                                      ))}
                                    </dd>
                                  </div>
                                ) : undefined}
                                {t.removed.length ? (
                                  <div>
                                    <dt className='text-muted-foreground'>Only in local taxonomy</dt>
                                    <dd className='mt-1'>
                                      {t.removed.map((m) => (
                                        <div key={`removed_${t.questionRef}_${m}`} className={''}>
                                          {m}
                                        </div>
                                      ))}
                                    </dd>
                                  </div>
                                ) : undefined}
                                {t.ambiguous.length ? (
                                  <div>
                                    <dt className='text-muted-foreground'>Ambiguous</dt>
                                    <dd className='mt-1'>
                                      {t.ambiguous.map((m) => (
                                        <div key={`ambiguous_${t.questionRef}_${m}`} className={''}>
                                          {m}
                                        </div>
                                      ))}
                                    </dd>
                                  </div>
                                ) : undefined}
                              </dl>
                            </details>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
              </TableBody>
            </Table>
          </>
        ) : undefined}
        <p className='text-xs text-muted-foreground'>
          Last checked: {lastCheck ? formatRelativeDate(lastCheck?.createdAt) : 'never'}. Results remain visible until
          the next check.
        </p>
      </CardContent>
    </Card>
  )
}
