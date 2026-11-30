import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const WizardField = ({ children, issue, id }: { children: ReactNode; issue?: string; id?: string }) => {
  const issueId = useId()

  return (
    <div
      id={id}
      role={issue ? 'group' : undefined}
      aria-describedby={issue ? issueId : undefined}
      className={cn('space-y-2', issue && 'rounded-md border border-destructive bg-destructive/5 p-2')}
    >
      {children}
      {issue ? (
        <p id={issueId} className='text-sm text-destructive'>
          {issue}
        </p>
      ) : null}
    </div>
  )
}
