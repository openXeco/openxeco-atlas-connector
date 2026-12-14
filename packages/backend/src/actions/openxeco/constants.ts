import type { OxeFieldMapping } from '@/actions/openxeco/types.js'
import { z } from 'zod'

export const oxeImportSubmissionsSchema = z
  .object({
    candidateIds: z.array(z.string().uuid()).transform((ids) => [...new Set(ids)]),
  })
  .strict()

export const oxeUpdateSubmissionSchema = z
  .object({
    importStatus: z.literal('rejected'),
    rejectionReason: z.string().trim().optional(),
  })
  .strict()

export const oxeSubmissionSchema = z.object({
  companyName: z.string().trim().min(1).max(255),
  userEmail: z.string().trim().email().max(255),
  submissionDate: z.date(),
})

export const oxeStoredAnswerSchema = z.object({
  id: z.number().int().positive(),
  form_question_id: z.number().int().positive(),
  user_id: z.number().int().positive(),
  value: z.string(),
  last_date: z.string(),
  sys_date: z.string(),
  questionRef: z.string().nullable(),
  field: z.string().nullable(),
})

/**
 * Complete mapping from ECCC form question references to entity fields
 */
export const QUESTION_TO_ENTITY_MAPPING: OxeFieldMapping[] = [
  // Step 1: Organisation
  {
    label: 'Name (in national language)',
    questionRef: 'FORM-ECCC-001-Q101',
    entityField: 'nameNational',
    fieldType: 'string',
  },
  { label: 'Name in English', questionRef: 'FORM-ECCC-001-Q101.b', entityField: 'name', fieldType: 'string' },
  {
    label: 'Entity / Department (if applicable)',
    questionRef: 'FORM-ECCC-001-Q101.c',
    entityField: 'entityDepartment',
    fieldType: 'string',
  },
  {
    label: 'Country',
    questionRef: 'FORM-ECCC-001-Q102',
    entityField: 'countryId',
    fieldType: 'taxonomy_single',
    taxonomyType: 'country',
  },
  {
    label: 'Street Address (street followed by number, no special characters, no postal code)',
    questionRef: 'FORM-ECCC-001-Q103',
    entityField: 'streetAddress',
    fieldType: 'string',
  },
  { label: 'City', questionRef: 'FORM-ECCC-001-Q104', entityField: 'city', fieldType: 'string' },
  {
    label: 'Company/organization registration number',
    questionRef: 'FORM-ECCC-001-Q105',
    entityField: 'registrationNumber',
    fieldType: 'string',
  },
  {
    label: 'Is this your main seat / headquarter?',
    questionRef: 'FORM-ECCC-001-Q106',
    entityField: 'isHeadquarter',
    fieldType: 'boolean',
  },
  {
    label: 'Main seat / headquarter details',
    questionRef: 'FORM-ECCC-001-Q106.b',
    entityField: 'headquarterInfo',
    fieldType: 'conditional_string',
    conditionalOn: 'FORM-ECCC-001-Q106',
    conditionalValue: false,
  },
  { label: 'Website', questionRef: 'FORM-ECCC-001-Q107', entityField: 'website', fieldType: 'string' },
  { label: 'Phone number', questionRef: 'FORM-ECCC-001-Q108', entityField: 'phone', fieldType: 'string' },
  { label: 'Email', questionRef: 'FORM-ECCC-001-Q109', entityField: 'email', fieldType: 'string' },
  {
    label: 'Type of organisation (Article 8(3))',
    questionRef: 'FORM-ECCC-001-Q110',
    entityField: 'clusterTypeId',
    fieldType: 'taxonomy_single',
    taxonomyType: 'cluster_type',
  },
  {
    label: 'Has subsidiaries in EU Member States?',
    questionRef: 'FORM-ECCC-001-Q111',
    entityField: 'hasSubsidiaries',
    fieldType: 'boolean',
  },
  {
    label: 'If yes, please specify',
    questionRef: 'FORM-ECCC-001-Q111.b',
    entityField: 'subsidiariesDetails',
    fieldType: 'conditional_string',
    conditionalOn: 'FORM-ECCC-001-Q111',
    conditionalValue: true,
  },
  {
    label: 'Holds majority shares outside Member States?',
    questionRef: 'FORM-ECCC-001-Q112',
    entityField: 'hasMajorityShares',
    fieldType: 'boolean',
  },
  {
    label: 'If yes, please specify',
    questionRef: 'FORM-ECCC-001-Q112.b',
    entityField: 'majoritySharesDetails',
    fieldType: 'conditional_string',
    conditionalOn: 'FORM-ECCC-001-Q112',
    conditionalValue: true,
  },
  {
    label: 'Article 138 Compliance',
    questionRef: 'FORM-ECCC-001-Q113',
    entityField: 'article138Compliance',
    fieldType: 'boolean',
  },

  // Step 2: Contact Person
  {
    label: 'Name (First Name)',
    questionRef: 'FORM-ECCC-001-Q201',
    entityField: 'contactFirstName',
    fieldType: 'string',
  },
  { label: 'Surname', questionRef: 'FORM-ECCC-001-Q202', entityField: 'contactLastName', fieldType: 'string' },
  { label: 'Position', questionRef: 'FORM-ECCC-001-Q203', entityField: 'contactPosition', fieldType: 'string' },
  { label: 'Email', questionRef: 'FORM-ECCC-001-Q205', entityField: 'contactEmail', fieldType: 'string' },
  {
    label: 'Phone number (direct)',
    questionRef: 'FORM-ECCC-001-Q206',
    entityField: 'contactPhone',
    fieldType: 'string',
  },

  // Step 3: Expertise
  {
    label: 'Fields of Activity (Article 8(3))',
    questionRef: 'FORM-ECCC-001-Q301',
    entityField: 'fieldsOfActivityIds',
    fieldType: 'taxonomy_multi',
    taxonomyType: 'fields_of_activity',
  },
  {
    label: 'Expertise - detailed description',
    questionRef: 'FORM-ECCC-001-Q302',
    entityField: 'expertiseDescription',
    fieldType: 'string',
  },
  {
    label: 'Expertise according to the Cybersecurity Taxonomy (Knowledge Domains)',
    questionRef: 'FORM-ECCC-001-Q303.1',
    entityField: 'thematicAreaIds',
    fieldType: 'taxonomy_multi',
    taxonomyType: 'cluster_thematic_area',
    children: [
      {
        label: 'Assurance, Audit, and Certification',
        questionRef: 'FORM-ECCC-001-Q303.1.1',
        taxonomyParentAtlasId: 'f05e6b27-77b6-4c97-aed8-747b1d5f934f',
      },
      {
        label: 'Cryptology (Cryptography and Cryptanalysis)',
        questionRef: 'FORM-ECCC-001-Q303.1.2',
        taxonomyParentAtlasId: '81419fc1-aed8-4d08-8665-98f8c0df0438',
      },
      {
        label: 'Data Security and Privacy',
        questionRef: 'FORM-ECCC-001-Q303.1.3',
        taxonomyParentAtlasId: 'f88f09ca-d30d-4cd3-a81a-d3a899f55662',
      },
      {
        label: 'Education and Training',
        questionRef: 'FORM-ECCC-001-Q303.1.4',
        taxonomyParentAtlasId: '35f781fa-6916-4e13-b484-ebb9019bb9dd',
      },
      {
        label: 'Human aspects',
        questionRef: 'FORM-ECCC-001-Q303.1.5',
        taxonomyParentAtlasId: '280a043d-5d19-4d6f-b2ad-700196cd601f',
      },
      {
        label: 'Identity Management',
        questionRef: 'FORM-ECCC-001-Q303.1.6',
        taxonomyParentAtlasId: '715bb49c-ba41-4b32-8d0e-6d8aaaae1fd1',
      },
      {
        label: 'Incident Handling and Digital Forensics',
        questionRef: 'FORM-ECCC-001-Q303.1.7',
        taxonomyParentAtlasId: 'c2c37b83-15e5-47f0-a9f4-d5196b06ee8b',
      },
      {
        label: 'Legal aspects',
        questionRef: 'FORM-ECCC-001-Q303.1.8',
        taxonomyParentAtlasId: 'f62609d8-3d14-44ad-86c7-610fce7cf69b',
      },
      {
        label: 'Network and Distributed Systems',
        questionRef: 'FORM-ECCC-001-Q303.1.9',
        taxonomyParentAtlasId: 'cb5ba234-3013-4158-8ae0-8e139038ce3c',
      },
      {
        label: 'Security Management and Governance',
        questionRef: 'FORM-ECCC-001-Q303.1.10',
        taxonomyParentAtlasId: '5e48b522-dbb3-4439-b1a6-f4e2429585eb',
      },
      {
        label: 'Security Measurements',
        questionRef: 'FORM-ECCC-001-Q303.1.11',
        taxonomyParentAtlasId: '3d97645a-e7ba-4930-b008-8cce6ac04869',
      },
      {
        label: 'Software and Hardware Security Engineering',
        questionRef: 'FORM-ECCC-001-Q303.1.12',
        taxonomyParentAtlasId: 'd804c494-ea80-436a-8ecc-ba927a0787e1',
      },
      {
        label: 'Steganography, Steganalysis and Watermarking',
        questionRef: 'FORM-ECCC-001-Q303.1.13',
        taxonomyParentAtlasId: '15ac16f3-68b6-450f-b593-aede52fd155b',
      },
      {
        label: 'Theoretical Foundations',
        questionRef: 'FORM-ECCC-001-Q303.1.14',
        taxonomyParentAtlasId: 'f4ececb0-f699-4402-b9ba-6d55793ddd2b',
      },
      {
        label: 'Trust Management and Accountability',
        questionRef: 'FORM-ECCC-001-Q303.1.15',
        taxonomyParentAtlasId: '888a384b-cdb6-4964-81dd-11b785ac0aa4',
      },
    ].map(
      (child): OxeFieldMapping => ({
        ...child,
        entityField: 'thematicAreaIds',
        fieldType: 'taxonomy_multi',
        taxonomyType: 'cluster_thematic_area',
      }),
    ),
  },
  {
    label: 'Sectors according to the Cybersecurity Taxonomy',
    questionRef: 'FORM-ECCC-001-Q303.3',
    entityField: 'sectorIds',
    fieldType: 'taxonomy_multi',
    taxonomyType: 'sectors',
  },
  {
    label: 'Technologies according to the Cybersecurity Taxonomy',
    questionRef: 'FORM-ECCC-001-Q303.5',
    entityField: 'technologyIds',
    fieldType: 'taxonomy_multi',
    taxonomyType: 'technologies',
  },
  {
    label: 'Use cases according to the Cybersecurity Taxonomy',
    questionRef: 'FORM-ECCC-001-Q303.7',
    entityField: 'useCaseIds',
    fieldType: 'taxonomy_multi',
    taxonomyType: 'use_cases',
  },
  {
    label: 'What do you seek to achieve by joining the community?',
    questionRef: 'FORM-ECCC-001-Q303.2',
    entityField: 'goalsToAchieve',
    fieldType: 'string',
  },
  {
    label: 'How and in which goals and tasks of the community can you contribute?',
    questionRef: 'FORM-ECCC-001-Q305',
    entityField: 'goalsToContribute',
    fieldType: 'string',
  },

  // Step 4: Confirmation
  {
    label: 'I accept the Confidentiality and Data Protection Notes',
    questionRef: 'FORM-ECCC-001-Q114',
    entityField: 'dataProtectionConsent',
    fieldType: 'boolean',
  },
  {
    label: 'I have finished filling the form and accept the answers to be reviewed by the NCC',
    questionRef: 'FORM-ECCC-001-Q501',
    entityField: 'formCompletionConfirmed',
    fieldType: 'boolean',
  },
] as const // Lookup maps for fast access

const flattenQuestionMappings = (mappings: OxeFieldMapping[]): OxeFieldMapping[] =>
  mappings.flatMap((mapping) => [mapping, ...flattenQuestionMappings(mapping.children ?? [])])

export const MAPPING_BY_QUESTION_REF = new Map<string, OxeFieldMapping>(
  flattenQuestionMappings(QUESTION_TO_ENTITY_MAPPING).map((m) => [m.questionRef, m]),
)

export const OXE_CONFIG = {
  confirmationQuestionRef: 'FORM-ECCC-001-Q501',
  companyNameQuestionRef: 'FORM-ECCC-001-Q101',
  textToBooleanQuestionRef: 'FORM-ECCC-001-Q114', // the question has no boolean but should be parsed as boolean
} as const

export const OXE_LOG_LEVELS = ['info', 'warn', 'error', 'success'] as const
export const OXE_OPERATIONS = [
  'connect',
  'check-questions',
  'check-submissions',
  'import',
  'import-multiple',
  'reject',
] as const
