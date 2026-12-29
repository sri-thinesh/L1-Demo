'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import {
  toBinaryString,
  toHexString,
  toSignedInt,
  toUnsignedInt,
} from '@/content/registry';
import type { NetSnapshot } from '@/content/registry';
import { Button } from '@/components/ui/Button';

export interface PinnedProbesDrawerProps {
  readonly open: boolean;
  readonly pinnedProbes: readonly string[];
  readonly snapshot: NetSnapshot;
  readonly capNotice?: boolean;
  readonly onUnpin: (netId: string) => void;
  readonly onClose: () => void;
}

/** Collapsible Pinned Probes Drawer (hard cap 4 probes; 280 px desktop / <= 45dvh phone sheet). */
export function PinnedProbesDrawer({
  open,
  pinnedProbes,
  snapshot,
  capNotice = false,
  onUnpin,
  onClose,
}: PinnedProbesDrawerProps) {
  if (!open) return null;

  return (
    <aside
      aria-label="Pinned probes"
      className="fixed right-3 bottom-[68px] left-3 z-30 flex max-h-[45dvh] flex-col gap-2 overflow-y-auto rounded-[12px] border border-border-subtle bg-surface p-3 sm:top-[64px] sm:right-4 sm:bottom-auto sm:left-auto sm:max-h-[calc(100dvh-140px)] sm:w-[280px]"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-text-primary">
          Pinned Probes ({pinnedProbes.length} / 4)
        </span>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close probes drawer"
          onClick={onClose}
          className="min-h-[36px] min-w-[36px]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>

      {capNotice && (
        <p className="rounded-[8px] border border-warning px-2 py-1 text-[11px] text-warning">
          Max 4 probes pinned. Unpin one first.
        </p>
      )}

      {pinnedProbes.length === 0 ? (
        <p className="py-2 text-xs text-text-muted">
          Click any wire to pin up to 4 live probes.
        </p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {pinnedProbes.map((netId) => {
            const vec = snapshot[netId];
            const bin = vec ? toBinaryString(vec) : '?';
            const hex = vec ? toHexString(vec) : '?';
            const u = vec ? toUnsignedInt(vec) : null;
            const s = vec ? toSignedInt(vec) : null;
            return (
              <div
                key={netId}
                data-testid={`pinned-probe-${netId}`}
                className="flex items-center justify-between rounded-[8px] border border-border-subtle bg-well px-2.5 py-2"
              >
                <div className="flex flex-col font-mono l1-tabular">
                  <span className="text-xs font-semibold text-text-primary">{netId}</span>
                  <span className="text-[11px] text-text-muted">
                    {bin} · Hex {hex} · {u ?? 'X'} / {s ?? 'X'}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label={`Unpin ${netId}`}
                  onClick={() => onUnpin(netId)}
                  className="rounded-[6px] p-1 text-text-muted hover:text-text-primary cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
