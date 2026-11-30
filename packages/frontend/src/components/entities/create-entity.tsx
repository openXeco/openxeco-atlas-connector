'use client'

import type { EntityTaxonomies } from '@/types'
import { EntityWizard, type ManageEntityState } from '@/components/entities/entity-wizard'
import { useEntityWizardForm } from '@/components/entities/entity-wizard/use-entity-wizard-form'
import { useRouter } from 'next/navigation'
import { useActionState, useEffect } from 'react'
import { createEntity } from '@/app/actions/entities'
import { Message } from '@/components/ui/message'
import { SettingsCheck } from '@/components/dashboard/settings-check'

export const CreateEntity = ({
  taxonomies,
  defaultCountry,
}: {
  taxonomies: EntityTaxonomies
  defaultCountry?: string
  defaultCountryCode?: string
}) => {
  const router = useRouter()

  const useFormParams = useEntityWizardForm({ countryId: defaultCountry })

  const [state, formAction, pending] = useActionState<ManageEntityState | null, FormData>(createEntity, null)

  useEffect(() => {
    if (state?.success) {
      router.back()
    }
  }, [state, router])

  return (
    <>
      <div className={'pt-2 pb-6 w-3/5 m-auto'}>
        <SettingsCheck />
      </div>

      {state?.success === false && (
        <div className={'pt-2 pb-6 w-3/5 m-auto'}>
          <Message message={'Error while creating entity. Please check the logs'} success={false} durationSec={99} />
        </div>
      )}
      <EntityWizard
        onCancelAction={() => {
          router.back()
        }}
        taxonomies={taxonomies}
        useFormParams={useFormParams}
        formAction={formAction}
        isPending={pending}
      />
    </>
  )
}
