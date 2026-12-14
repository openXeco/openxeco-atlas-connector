import { cn } from '@/lib/utils'
import { Check } from 'lucide-react'
import { Label } from '@/components/ui/label'

export interface ConsentCheckboxProps {
  id: string
  label: string
  description?: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  required?: boolean
  disabled?: boolean
  error?: string
  className?: string
}

export function ConsentCheckbox({
  id,
  label,
  description,
  checked,
  onCheckedChange,
  required,
  disabled,
  error,
  className,
}: ConsentCheckboxProps) {
  return (
    <div className={cn('space-y-2', className)}>
      <div className='flex items-start gap-3'>
        <div className='relative mt-0.5 h-5 w-5 shrink-0'>
          <input
            id={id}
            type='checkbox'
            checked={checked}
            required={required}
            aria-invalid={!!error}
            disabled={disabled}
            onChange={(event) => onCheckedChange(event.currentTarget.checked)}
            className={cn(
              'block h-full w-full appearance-none rounded border border-primary bg-transparent',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              'cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
              checked && 'bg-primary',
              error && 'border-destructive',
            )}
          />
          {checked && (
            <Check
              aria-hidden='true'
              className={cn(
                'pointer-events-none absolute left-px top-1/2 h-4 w-4 -translate-y-1/2 text-primary-foreground',
                disabled && 'opacity-50',
              )}
            />
          )}
        </div>
        <div className='space-y-1.5'>
          <Label
            htmlFor={id}
            className={cn(
              'text-sm font-medium leading-none cursor-pointer',
              disabled && 'cursor-not-allowed opacity-70',
            )}
          >
            {label}
            {required && <span className='text-destructive ml-1'>*</span>}
          </Label>
          {description && (
            <div
              className='paragraph text-sm text-muted-foreground leading-relaxed prose prose-sm max-w-none'
              // biome-ignore lint/security/noDangerouslySetInnerHtml: Fine here
              dangerouslySetInnerHTML={{ __html: description }}
            />
          )}
        </div>
      </div>
      {error && <p className='text-sm text-destructive'>{error}</p>}
    </div>
  )
}
