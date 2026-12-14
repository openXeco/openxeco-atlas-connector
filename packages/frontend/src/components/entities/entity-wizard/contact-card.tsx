import { WizardField } from '@/components/entities/entity-wizard/wizard-field'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import type { CardProps } from '@/components/entities/entity-wizard/types'

export const ContactCard = ({
  useFormParams: {
    formState: { errors },
    register,
  },
  reviewIssue,
}: CardProps) => {
  return (
    <>
      <WizardField issue={reviewIssue?.('contactFirstName')}>
        <Label htmlFor='FORM-ECCC-001-Q201'>Name (First Name) *</Label>
        <Input id='FORM-ECCC-001-Q201' {...register('contactFirstName')} placeholder='First name' />
        {errors.contactFirstName && <p className='text-sm text-destructive'>{errors.contactFirstName.message}</p>}
      </WizardField>

      <WizardField issue={reviewIssue?.('contactLastName')}>
        <Label htmlFor='FORM-ECCC-001-Q202'>Surname *</Label>
        <Input id='FORM-ECCC-001-Q202' {...register('contactLastName')} placeholder='Last name' />
        {errors.contactLastName && <p className='text-sm text-destructive'>{errors.contactLastName.message}</p>}
      </WizardField>

      <WizardField issue={reviewIssue?.('contactPosition')}>
        <Label htmlFor='FORM-ECCC-001-Q203'>Position</Label>
        <Input id='FORM-ECCC-001-Q203' {...register('contactPosition')} placeholder='Position' />
      </WizardField>

      <WizardField issue={reviewIssue?.('contactEmail')}>
        <Label htmlFor='FORM-ECCC-001-Q205'>Email *</Label>
        <Input id='FORM-ECCC-001-Q205' {...register('contactEmail')} placeholder='contact@example.org' type='email' />
        {errors.contactEmail && <p className='text-sm text-destructive'>{errors.contactEmail.message}</p>}
      </WizardField>

      <WizardField issue={reviewIssue?.('contactPhone')}>
        <Label htmlFor='FORM-ECCC-001-Q206'>Phone number (direct)</Label>
        <Input id='FORM-ECCC-001-Q206' {...register('contactPhone')} placeholder='Phone number' />
      </WizardField>
    </>
  )
}
