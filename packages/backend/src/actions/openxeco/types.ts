import type { ExternalApiError } from '@/actions/shared/types.js'
import type { getOxeSessionManager } from '@/actions/openxeco/utils/openxeco-session.js'
import type { OxeLog, OxeSubmission } from '@/db/schema.js'
import type { OXE_LOG_LEVELS, OXE_OPERATIONS } from '@/actions/openxeco/constants.js'

export type OxeCredentials = {
  email: string
  password: string
}

export type OxeSession = {
  accessToken: string
  refreshToken?: string
}

export type OxeConnectionStatus = {
  connected: boolean
  email: string | null
}

export type OxeClientConfig = {
  baseUrl: URL
  timeout?: number
  httpsProxy?: string
}

export type OxeQueryParams = Record<string, boolean | number | string | null | undefined>

export type OxeRequestParams = {
  body?: unknown
  params?: OxeQueryParams
}

export interface OxeApiError extends ExternalApiError {}

export type OxeSessionManager = ReturnType<typeof getOxeSessionManager>
export type OxeActionDependencies = {
  oxeSessionManager: OxeSessionManager
}

export type OxeOperation = (typeof OXE_OPERATIONS)[number]

export type OxeFormQuestion = {
  id: number
  form_id: number
  value: string // The question text
  type: string // TEXT, SELECT, CHECKBOX, TEXTAREA, etc.
  reference: string | null // e.g., "FORM-ECCC-001-Q101"
  status: string
  position: number
  options: string | null // Pipe-separated option labels
}

export type OxeFormAnswer = {
  id: number
  form_question_id: number
  user_id: number
  value: string
  last_date: string
  sys_date: string
}

export type OxeUser = {
  email: string
}

export type OxeStoredAnswer = OxeFormAnswer & { questionRef: string | null; field: string | null }

export type OxeValidationIssue = {
  field: string
  message: string
  code: string
  questionRef?: string
  questionRefs?: string[]
  relatedQuestionRefs?: string[]
}

export type OxeValidationIssues = {
  errors: OxeValidationIssue[]
  warnings: OxeValidationIssue[]
}

export type OxeTransformedAnswers = {
  entity: Record<string, unknown>
  validationIssues: OxeValidationIssues
}

export type OxeSubmissionDetail = OxeSubmission & {
  prefill: OxeTransformedAnswers['entity']
}

export type OxeImportSubmissionResult = {
  submissionId: string
  entityId: string
  importStatus: 'imported'
}

export type OxeImportSubmissionsResult = {
  created: OxeImportSubmissionResult[]
  skipped: { submissionId: string; reason: string }[]
  failed: { submissionId: string; reason: string }[]
}

export type OxePreparedSubmission = Pick<
  OxeSubmission,
  'sourceUserId' | 'companyName' | 'userEmail' | 'submissionDate'
> & {
  answers: OxeStoredAnswer[]
  validationStatus: 'valid' | 'invalid'
  validationIssues: OxeValidationIssues
  lastFetchedAt: Date
  fetchedBy: string
}

export type OxeGetAnswersResult = {
  inserted: number
  updated: number
  valid: number
  invalid: number
  skippedProcessed: number
  skippedIncomplete: number
  removedIncomplete: number
  removed: number
  failed: number
  failures: { sourceUserId: number; reason: string }[]
}

export type OxeFieldType = 'string' | 'boolean' | 'taxonomy_single' | 'taxonomy_multi' | 'conditional_string'

export type OxeFieldMapping = {
  label: string
  questionRef: string
  entityField: string
  fieldType: OxeFieldType
  taxonomyType?: string
  taxonomyParentAtlasId?: string
  children?: OxeFieldMapping[]
  conditionalOn?: string
  conditionalValue?: boolean
}

export type OxeLogLevel = (typeof OXE_LOG_LEVELS)[number]

export type CheckQuestionsResult = {
  success: boolean
  total: number
  missing: string[]
  removed: string[]
  taxonomies: TaxonomyComparison[]
}

export type GetOxeQuestionsResult<D> = {
  questions: OxeFieldMapping[]
  lastCheck: (OxeLog & { details?: D }) | null
}

export type TaxonomyComparison = {
  questionRef: string
  taxonomyType: string | null
  success: boolean
  total: number
  /** OpenXeco options without a corresponding local term. */
  missing: string[]
  /** Local terms absent from this question's options. */
  removed: string[]
  /** Names matching multiple local terms after normalization. */
  ambiguous: string[]
  error?: string
}
