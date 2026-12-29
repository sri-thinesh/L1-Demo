'use client';

import * as React from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { Button } from '../ui/Button';

export interface PresentToggleProps {
  readonly active?: boolean;
  readonly onToggle?: () => void;
  readonly testId?: string;
  readonly showLabel?: boolean;
}

export function PresentToggle({
  active = false,
  onToggle,
  testId = 'present-toggle',
  showLabel = false,
}: PresentToggleProps) {
  const label = active ? 'Exit present mode' : 'Enter present mode';
  return (
    <Button
      variant={showLabel ? 'default' : 'ghost'}
      size={showLabel ? 'sm' : 'icon'}
      data-testid={testId}
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onToggle}
    >
      {active ? (
        <Minimize2 className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Maximize2 className="h-4 w-4" aria-hidden="true" />
      )}
      {showLabel && <span>{active ? 'Exit' : 'Present'}</span>}
    </Button>
  );
}
