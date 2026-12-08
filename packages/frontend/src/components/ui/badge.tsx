import type * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground shadow hover:bg-primary/80',
        info: 'bg-purple-500/10 text-gray-700 hover:bg-purple-500/20',
        success: 'bg-green-500/10 text-green-700 hover:bg-green-500/20',
        warn: 'bg-yellow-500/10 text-yellow-700 hover:bg-yellow-500/20',
        danger: 'border-transparent bg-destructive text-destructive-foreground shadow hover:bg-destructive/80',
        secondary: 'border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80',
        primary: 'border-transparent bg-primary text-primary-foreground hover:bg-primary/80',
        muted: 'border-transparent bg-muted text-muted-foreground hover:bg-muted/80',
        outline: 'text-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn('max-w-max', badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
