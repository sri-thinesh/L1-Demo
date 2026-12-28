import * as React from 'react';
import { cn } from '../ui/cn';

export interface TopBarProps {
  readonly leftSlot?: React.ReactNode;
  readonly centerSlot?: React.ReactNode;
  readonly rightSlot?: React.ReactNode;
  readonly className?: string;
}

export function TopBar({ leftSlot, centerSlot, rightSlot, className }: TopBarProps) {
  return (
    <header
      className={cn(
        'sticky top-0 z-20 flex min-h-[48px] w-full items-center justify-between gap-2 border-b border-border-subtle bg-surface px-3 sm:px-4',
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2">{leftSlot}</div>
      <div className="flex shrink-0 items-center justify-center">{centerSlot}</div>
      <div className="flex shrink-0 items-center gap-1.5">{rightSlot}</div>
    </header>
  );
}
