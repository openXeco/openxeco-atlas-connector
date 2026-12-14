'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { entitySchema } from '@/schema'
import type { EntityFormData } from '@/types'

export const useEntityWizardForm = (initialValues: Partial<EntityFormData>) =>
  useForm<EntityFormData>({
    resolver: zodResolver(entitySchema),
    defaultValues: {
      fieldsOfActivityIds: [],
      thematicAreaIds: [],
      sectorIds: [],
      technologyIds: [],
      useCaseIds: [],
      dataProtectionConsent: false,
      formCompletionConfirmed: false,
      ...initialValues,
    },
  })
