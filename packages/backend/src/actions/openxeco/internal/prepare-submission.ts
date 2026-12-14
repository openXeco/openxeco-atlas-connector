import { z } from 'zod'
import { MAPPING_BY_QUESTION_REF, OXE_CONFIG, oxeSubmissionSchema } from '@/actions/openxeco/constants.js'
import { parseOxeBoolean, transformOxeAnswers } from '@/actions/openxeco/utils/transformer.js'
import type {
  OxeFormAnswer,
  OxePreparedSubmission,
  OxeStoredAnswer,
  OxeValidationIssue,
} from '@/actions/openxeco/types.js'
import type { Taxonomy } from '@/db/schema.js'

const answerSchema = z
  .object({
    id: z.number().int().positive(),
    form_question_id: z.number().int().positive(),
    user_id: z.number().int().positive(),
    value: z.string(),
    last_date: z.string(),
    sys_date: z.string(),
  })
  .passthrough()

export type SubmissionOutcome =
  | { kind: 'save'; submission: OxePreparedSubmission }
  | { kind: 'remove'; reason: string; failed: boolean }
  | { kind: 'preserve'; reason: string; failed: true }

const selectLatestAnswers = (answers: OxeFormAnswer[]): OxeFormAnswer[] => {
  const byQuestion = new Map<number, OxeFormAnswer[]>()
  for (const answer of answers) {
    const group = byQuestion.get(answer.form_question_id)
    if (group) {
      group.push(answer)
    } else {
      byQuestion.set(answer.form_question_id, [answer])
    }
  }
  return [...byQuestion.values()].map((group) => {
    // An unusable timestamp makes chronological ordering ambiguous for the whole group.
    const useId = group.some((answer) => !Number.isFinite(Date.parse(answer.last_date)))
    return group.reduce((latest, answer) => {
      const difference = useId ? 0 : Date.parse(answer.last_date) - Date.parse(latest.last_date)
      return difference > 0 || (difference === 0 && answer.id > latest.id) ? answer : latest
    })
  })
}

export const prepareSubmission = async ({
  sourceUserId,
  rawAnswers,
  references,
  taxonomies,
  fetchedBy,
  fetchedAt,
  getUserEmail,
}: {
  sourceUserId: number
  rawAnswers: unknown[]
  references: Map<number, string | null>
  taxonomies: Taxonomy[]
  fetchedBy: string
  fetchedAt: Date
  getUserEmail: () => Promise<string>
}): Promise<SubmissionOutcome> => {
  const parsed = z.array(answerSchema).safeParse(rawAnswers)
  if (!parsed.success) {
    return {
      kind: 'remove',
      failed: true,
      reason: `Malformed source answers: ${parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`,
    }
  }
  if (parsed.data.some((answer) => answer.user_id !== sourceUserId)) {
    return { kind: 'remove', failed: true, reason: 'Source answer user ID does not match the submission.' }
  }

  const answers: OxeStoredAnswer[] = selectLatestAnswers(parsed.data).map((answer) => {
    const questionRef = references.get(answer.form_question_id) ?? null
    return {
      ...answer,
      questionRef,
      field: questionRef ? (MAPPING_BY_QUESTION_REF.get(questionRef)?.entityField ?? null) : null,
    }
  })
  const confirmation = answers.find((answer) => answer.questionRef === OXE_CONFIG.confirmationQuestionRef)
  if (!confirmation) {
    return { kind: 'remove', failed: false, reason: 'Missing Q501 confirmation.' }
  }
  const confirmed = parseOxeBoolean(confirmation.value)
  if (confirmed !== true) {
    return {
      kind: 'remove',
      failed: confirmed === undefined,
      reason: confirmed === false ? 'Q501 is false.' : 'Unrecognizable Q501 value.',
    }
  }
  const submissionDate = new Date(confirmation.last_date)
  if (!Number.isFinite(submissionDate.getTime())) {
    return { kind: 'remove', failed: true, reason: 'Invalid Q501 submission date.' }
  }

  const companyName =
    answers.find((answer) => answer.questionRef === OXE_CONFIG.companyNameQuestionRef)?.value.trim() ?? ''
  const { validationIssues } = transformOxeAnswers(answers, taxonomies)
  let userEmail = ''
  const userIssues: OxeValidationIssue[] = []
  try {
    userEmail = await getUserEmail()
  } catch (error) {
    if (!(error instanceof z.ZodError)) {
      return { kind: 'preserve', failed: true, reason: 'Could not fetch the submitting user.' }
    }
    userIssues.push(...error.issues.map((issue) => ({ field: 'userEmail', code: issue.code, message: issue.message })))
  }
  const metadata = oxeSubmissionSchema.safeParse({ companyName, userEmail, submissionDate })
  if (!metadata.success) {
    for (const issue of metadata.error.issues) {
      if (issue.path[0] === 'userEmail' && userIssues.length) {
        continue
      }
      const questionRef =
        issue.path[0] === 'companyName'
          ? OXE_CONFIG.companyNameQuestionRef
          : issue.path[0] === 'submissionDate'
            ? OXE_CONFIG.confirmationQuestionRef
            : undefined
      validationIssues.errors.push({
        field: issue.path.join('.'),
        code: issue.code,
        message: issue.message,
        ...(questionRef ? { questionRef } : {}),
      })
    }
  }
  validationIssues.errors.push(...userIssues)
  return {
    kind: 'save',
    submission: {
      sourceUserId,
      answers,
      companyName: companyName.slice(0, 255),
      userEmail: userEmail.slice(0, 255),
      submissionDate,
      validationStatus: validationIssues.errors.length ? 'invalid' : 'valid',
      validationIssues,
      lastFetchedAt: fetchedAt,
      fetchedBy,
    },
  }
}
