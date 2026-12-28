'use client';

import * as React from 'react';
import { cn } from './cn';

export interface PopoverProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly ariaLabel: string;
  readonly className?: string;
  readonly children: React.ReactNode;
}

export function Popover({ open, onClose, ariaLabel, className, children }: PopoverProps) {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    }
    function onPointerDown(event: PointerEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={ariaLabel}
      className={cn(
        'absolute z-40 rounded-[12px] bg-surface border border-border-subtle p-2 text-text-primary',
        className,
      )}
    >
      {children}
    </div>
  );
}
