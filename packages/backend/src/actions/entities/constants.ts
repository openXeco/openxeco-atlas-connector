import { ENTITY_STATUSES, SYNC_STATUSES } from '@/config/constants.js'
import { z } from 'zod'

export const baseEntitySchema = z.object({
  // Basic information (mandatory)
  name: z.string().min(1).max(500), // title (English) *
  nameNational: z.string().min(1).max(400).optional(), // field_institution_name_in_nation *
  entityDepartment: z.string().max(400).optional(),
  description: z.string().optional(),

  // Address (structured) - mandatory fields
  countryCode: z.string().length(2).optional(), // field_address.country_code *
  city: z.string().trim().min(1, 'City is required').max(400).default(''), // field_address.locality *
  streetAddress: z.string().max(400).optional(), // field_address.address_line *

  // Organisation details (mandatory)
  email: z.string().email().optional(), // field_general_contact_e_mail *
  phone: z.string().max(50).optional(),
  website: z.string().url().optional(), // field_url.uri *
  registrationNumber: z.string().max(100).optional(),

  // Headquarters information
  isHeadquarter: z.boolean().optional(), // field_question_headquarter *
  headquarterInfo: z.string().optional(), // required if isHeadquarter is false

  // Subsidiaries and ownership
  hasSubsidiaries: z.boolean().optional(), // field_question_subsidiaries *
  subsidiariesDetails: z.string().optional(), // required if hasSubsidiaries is true
  hasMajorityShares: z.boolean().optional(), // field_question_majority *
  majoritySharesDetails: z.string().optional(), // required if hasMajorityShares is true

  // Compliance (mandatory)
  article138Compliance: z.boolean().optional(), // field_article_136_compliance *
  dataShareConsent: z.boolean().optional(), // field_data_sharing_consent *

  // Contact person / Representative (mandatory)
  contactFirstName: z.string().max(400).optional(), // field_first_name *
  contactLastName: z.string().max(400).optional(), // field_family_name *
  contactEmail: z.string().email().optional(), // field_e_mail *
  contactPosition: z.string().max(400).optional(),
  contactPhone: z.string().max(50).optional(),

  // Expertise (mandatory)
  expertiseDescription: z.string().trim().min(1, 'Expertise description is required').max(800).default(''),
  goalsToAchieve: z.string().max(800).optional(),
  goalsToContribute: z.string().max(800).optional(),

  // Consent fields (ECCC form Step 4)
  dataProtectionConsent: z.boolean().optional(), // GDPR disclaimer acceptance
  formCompletionConfirmed: z.boolean().optional(), // Final submission confirmation

  // Taxonomy references
  countryId: z.string().uuid('Select a valid country').default(''),
  clusterTypeId: z.string().uuid().optional(), // field_cluster_type *

  // JRC Taxonomy relationships
  thematicAreaIds: z.array(z.string().uuid()).optional(), // Knowledge domains
  sectorIds: z.array(z.string().uuid()).optional(),
  technologyIds: z.array(z.string().uuid()).optional(),
  useCaseIds: z.array(z.string().uuid()).optional(),
  fieldsOfActivityIds: z.array(z.string().uuid()).min(1, 'Select at least one field of activity').default([]),

  // Workflow
  status: z.enum(['draft', 'ready_for_publication', 'to_be_rejected']).optional(),
})

export const createOrUpdateEntitySchema = baseEntitySchema
  .refine(
    (data) => {
      return !(data.isHeadquarter === false && !data.headquarterInfo)
    },
    {
      message: 'Headquarter information is required when organization is not the main headquarter',
      path: ['headquarterInfo'],
    },
  )
  .refine(
    (data) => {
      return !(data.hasSubsidiaries === true && !data.subsidiariesDetails)
    },
    {
      message: 'Subsidiaries details are required when organization has subsidiaries',
      path: ['subsidiariesDetails'],
    },
  )
  .refine(
    (data) => {
      return !(data.hasMajorityShares === true && !data.majoritySharesDetails)
    },
    {
      message: 'Majority shares details are required when organization holds majority shares',
      path: ['majoritySharesDetails'],
    },
  )
  .refine(
    (data) => {
      return !(data.status === 'ready_for_publication' && !data.dataProtectionConsent)
    },
    {
      message: 'Data protection consent is required for publication',
      path: ['dataProtectionConsent'],
    },
  )

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: z.enum(ENTITY_STATUSES).optional(),
  syncStatus: z.enum(SYNC_STATUSES).optional(),
  paginate: z.boolean().default(false).optional(),
})
