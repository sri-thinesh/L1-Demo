import * as React from 'react';
import { cn } from './cn';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  readonly elevated?: boolean;
}

export function Card({ className, elevated = false, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-[12px] bg-surface border border-border-subtle text-text-primary',
        elevated && 'z-30',
        className,
      )}
      {...props}
    />
  );
}
