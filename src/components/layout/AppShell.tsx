import * as React from 'react';
import { cn } from '../ui/cn';

export interface AppShellProps {
  readonly presentMode?: boolean;
  readonly className?: string;
  readonly children: React.ReactNode;
}

export function AppShell({ presentMode = false, className, children }: AppShellProps) {
  return (
    <div
      data-present={presentMode ? 'true' : 'false'}
      className={cn('min-h-dvh w-full bg-bg text-text-primary flex flex-col', className)}
    >
      {children}
    </div>
  );
}
