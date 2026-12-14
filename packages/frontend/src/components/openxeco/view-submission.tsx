import type { OxeSubmission, OxeLocalQuestion, OxeValidationIssue, OxeAnswer } from '@/types'
import { CardContent, Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Clock } from 'lucide-react'
import { EntityDisplayField } from '@/components/entities/entity-display-field'
import { formatDate } from '@/lib/utils'

const flattenQuestions = (questions: OxeLocalQuestion[]): OxeLocalQuestion[] =>
  questions.flatMap((question) => [question, ...flattenQuestions(question.children ?? [])])

const sourceRefs = (issue: OxeValidationIssue) => issue.questionRefs ?? (issue.questionRef ? [issue.questionRef] : [])
const issueKey = (issue: OxeValidationIssue) =>
  JSON.stringify([issue.field, issue.code, issue.message, sourceRefs(issue), issue.relatedQuestionRefs ?? []])
const uniqueIssues = (issues: OxeValidationIssue[]) => [
  ...new Map(issues.map((issue) => [issueKey(issue), issue])).values(),
]
const concernsAnswer = (issue: OxeValidationIssue, answer: OxeAnswer) =>
  (answer.questionRef !== null && sourceRefs(issue).includes(answer.questionRef)) ||
  issue.field === `answers.${answer.id}`

const Issue = ({ issue, questions }: { issue: OxeValidationIssue; questions: Map<string, OxeLocalQuestion> }) => {
  const label = (ref: string) => `${ref}${questions.has(ref) ? ` — ${questions.get(ref)?.label}` : ''}`
  const refs = sourceRefs(issue)
  const fieldLabels: Record<string, string> = {
    userEmail: 'Submitting user email',
    companyName: 'Company name',
    submissionDate: 'Submission date',
  }
  return (
    <p className={'text-sm'}>
      {refs.length ? refs.map(label).join('; ') : (fieldLabels[issue.field] ?? issue.field)}: {issue.message}
      {issue.relatedQuestionRefs?.length ? (
        <span> Required because of: {issue.relatedQuestionRefs.map(label).join('; ')}.</span>
      ) : null}
    </p>
  )
}

export const OxeViewSubmission = ({
  submission,
  questions = [],
}: {
  submission: OxeSubmission
  questions?: OxeLocalQuestion[]
}) => {
  const byReference = new Map(flattenQuestions(questions).map((question) => [question.questionRef, question]))
  const errors = uniqueIssues(submission.validationIssues?.errors ?? [])
  const warnings = uniqueIssues(submission.validationIssues?.warnings ?? [])
  const userEmail = submission.userEmail?.trim()
  return (
    <div className='flex flex-col gap-4'>
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2'>
            <Clock className='h-5 w-5' />
            Metadata
          </CardTitle>
        </CardHeader>
        <CardContent className='space-y-4'>
          <EntityDisplayField
            title={userEmail ? 'User email' : 'Source user ID'}
            value={userEmail || String(submission.sourceUserId)}
          />
          <EntityDisplayField title='Submitted at' value={formatDate(submission.submissionDate.toString(), true)} />
          <EntityDisplayField title='Last fetched' value={formatDate(submission.lastFetchedAt.toString(), true)} />
          {submission.fetchedByUser ? (
            <EntityDisplayField title='Fetched by' value={submission.fetchedByUser.email} />
          ) : undefined}
          {submission.processedByUser ? (
            <EntityDisplayField title='Processed by' value={submission.processedByUser.email} />
          ) : undefined}
          {submission.entity ? <EntityDisplayField title='ATLAS entity' value={submission.entity.name} /> : undefined}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Answers</CardTitle>
        </CardHeader>
        <CardContent className='flex flex-col gap-4'>
          {errors.length || warnings.length ? (
            <details open={true}>
              <summary className='mb-4 cursor-pointer hover:underline'>Errors and warnings</summary>
              {errors.length ? (
                <div className='space-y-2 text-destructive'>
                  <h3 className={'p-2 bg-muted font-bold text-muted-foreground'}>Errors</h3>
                  {errors.map((issue) => (
                    <Issue key={`error_${issueKey(issue)}`} issue={issue} questions={byReference} />
                  ))}
                </div>
              ) : null}
              {warnings.length ? (
                <div className='mt-4 space-y-2 text-amber-800 dark:text-amber-300'>
                  <h3 className={'p-2 bg-muted font-bold text-muted-foreground'}>Warnings</h3>
                  {warnings.map((issue) => (
                    <Issue key={`warning_${issueKey(issue)}`} issue={issue} questions={byReference} />
                  ))}
                </div>
              ) : null}
            </details>
          ) : null}
          <details open={false}>
            <summary className='mb-4 cursor-pointer hover:underline'>List of fields</summary>
            <div className='flex flex-col gap-2'>
              {[...submission.answers]
                .sort((a, b) => (a.questionRef ?? '').localeCompare(b.questionRef ?? ''))
                .map((answer) => {
                  const question = answer.questionRef ? byReference.get(answer.questionRef) : undefined
                  const answerErrors = errors.filter((issue) => concernsAnswer(issue, answer))
                  const answerWarnings = warnings.filter((issue) => concernsAnswer(issue, answer))
                  const values = answer.value.split('|')
                  return (
                    <div
                      className={`rounded border p-2 ${answerErrors.length ? 'border-destructive' : answerWarnings.length ? 'border-amber-500' : 'border-border'}`}
                      key={answer.id}
                    >
                      <EntityDisplayField
                        title={
                          question
                            ? `${question.questionRef} ${question.label}`
                            : (answer.questionRef ?? `Unmapped question ${answer.form_question_id}`)
                        }
                        {...(values.length > 1
                          ? { value: values, fieldName: answer.questionRef ?? '' }
                          : { value: answer.value })}
                      />
                      {answerErrors.map((issue) => (
                        <div className='text-sm text-destructive' key={`error_${issueKey(issue)}`}>
                          <strong>Error: </strong>
                          <Issue issue={issue} questions={byReference} />
                        </div>
                      ))}
                      {answerWarnings.map((issue) => (
                        <div className='text-sm text-amber-800 dark:text-amber-300' key={`warning_${issueKey(issue)}`}>
                          <strong>Warning: </strong>
                          <Issue issue={issue} questions={byReference} />
                        </div>
                      ))}
                    </div>
                  )
                })}
            </div>
          </details>
        </CardContent>
      </Card>
    </div>
  )
}
