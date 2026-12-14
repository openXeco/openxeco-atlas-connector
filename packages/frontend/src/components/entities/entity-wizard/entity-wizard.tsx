'use client'

import { startTransition } from 'react'
import { Wizard } from '@/components/ui/wizard'
import { WIZARD_STEPS } from '@/data/entities'
import type { EntityFormData, EntityTaxonomies } from '@/types'
import { getCard } from '@/components/entities/entity-wizard/entity-wizard-cards'
import type { Step, CardProps } from '@/components/entities/entity-wizard/types'

type EntityWizardProps = {
  onCancelAction: () => void
  taxonomies: EntityTaxonomies
  useFormParams: CardProps['useFormParams']
  formAction?: (formData: FormData) => void | Promise<void>
  onSubmitValues?: (values: EntityFormData) => void
  submitLabel?: string
  isPending?: boolean
  entityId?: string
  reviewIssue?: CardProps['reviewIssue']
}

export const EntityWizard = ({
  onCancelAction,
  taxonomies,
  useFormParams,
  formAction,
  onSubmitValues,
  submitLabel,
  isPending,
  entityId,
  reviewIssue,
}: EntityWizardProps) => {
  const onSubmit = useFormParams.handleSubmit(async (data) => {
    // avoid double submit
    if (isPending) {
      return
    }
    if (onSubmitValues) {
      startTransition(() => onSubmitValues(data))
      return
    }
    if (!formAction) {
      return
    }

    const formData = new FormData()

    Object.entries(data).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        value.forEach((v) => {
          formData.append(key, v)
        })
      } else {
        formData.append(key, String(value))
      }
    })

    if (entityId) {
      formData.append('id', String(entityId))
    }

    startTransition(() => {
      formAction(formData)
    })
  })

  return (
    <form onSubmit={(event) => event.preventDefault()}>
      {entityId ? <input type={'hidden'} name={'id'} value={entityId} /> : undefined}
      <Wizard
        steps={WIZARD_STEPS.map((s) => ({
          ...s,
          content: getCard(s.id as Step, { ...taxonomies, useFormParams, reviewIssue }),
        }))}
        handleCancelAction={onCancelAction}
        handleSubmitAction={formAction || onSubmitValues ? onSubmit : undefined}
        submitLabel={submitLabel}
        isPending={isPending}
      />
    </form>
  )
}
