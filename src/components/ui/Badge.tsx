import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-[8px] px-2 py-0.5 text-xs font-medium whitespace-nowrap border',
  {
    variants: {
      tone: {
        neutral: 'bg-surface text-text-muted border-border-subtle',
        accent: 'bg-surface text-accent border-accent',
        warning: 'bg-surface text-warning border-warning',
        error: 'bg-surface text-error border-error',
        sig0: 'bg-surface text-sig-0 border-sig-0',
        sig1: 'bg-surface text-sig-1 border-sig-1',
        sigX: 'bg-surface text-sig-x border-sig-x border-dashed',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
