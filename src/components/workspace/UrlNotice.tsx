'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useWorkspaceStore } from '@/store/workspace-store';

export function UrlNotice() {
  const urlResetNotice = useWorkspaceStore((s) => s.urlResetNotice);
  const dismiss = useWorkspaceStore((s) => s.dismissUrlResetNotice);

  if (!urlResetNotice) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="invalid-url-notice"
      className="z-20 flex items-center justify-between gap-3 border-b border-warning bg-surface px-4 py-1.5 text-xs text-warning"
    >
      <span>Some link settings were invalid and reset to defaults.</span>
      <Button
        variant="ghost"
        size="icon"
        data-testid="invalid-url-dismiss"
        aria-label="Dismiss notice"
        onClick={dismiss}
        className="min-h-[44px] min-w-[44px] text-warning hover:text-text-primary"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>
    </div>
  );
}
