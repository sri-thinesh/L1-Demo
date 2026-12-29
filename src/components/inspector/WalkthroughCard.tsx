'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { getWalkthroughDef, listWalkthroughDefs } from '@/content/registry';
import Wt01Mdx from '@/content/walkthroughs/wt-01.mdx';
import Wt02Mdx from '@/content/walkthroughs/wt-02.mdx';
import Wt03Mdx from '@/content/walkthroughs/wt-03.mdx';
import Wt04Mdx from '@/content/walkthroughs/wt-04.mdx';
import Wt05Mdx from '@/content/walkthroughs/wt-05.mdx';
import Wt06Mdx from '@/content/walkthroughs/wt-06.mdx';
import { Button } from '@/components/ui/Button';
import { cn } from '@/components/ui/cn';
import { useWorkspaceStore } from '@/store/workspace-store';

const MDX_NOTES: Readonly<Record<string, React.ComponentType>> = {
  'wt-01': Wt01Mdx,
  'wt-02': Wt02Mdx,
  'wt-03': Wt03Mdx,
  'wt-04': Wt04Mdx,
  'wt-05': Wt05Mdx,
  'wt-06': Wt06Mdx,
};

/**
 * Non-blocking guided walkthrough card (300 px max-width desktop, compact sheet phone).
 * Never traps focus and never locks manual switches, swaps, or zoom navigation.
 */
export function WalkthroughCard() {
  const activeWalkthrough = useWorkspaceStore((s) => s.activeWalkthrough);
  const openDrawer = useWorkspaceStore((s) => s.openDrawer);
  const loadWalkthrough = useWorkspaceStore((s) => s.loadWalkthrough);
  const stepWalkthrough = useWorkspaceStore((s) => s.stepWalkthrough);
  const closeWalkthrough = useWorkspaceStore((s) => s.closeWalkthrough);
  const setOpenDrawer = useWorkspaceStore((s) => s.setOpenDrawer);

  const visible = activeWalkthrough !== null || openDrawer === 'walkthrough';
  if (!visible) return null;

  const timingOpen = openDrawer === 'timing';
  const positionClass = cn(
    'fixed left-3 right-3 z-30 flex flex-col gap-2 rounded-[12px] border border-border-subtle bg-surface p-3.5 text-text-primary sm:right-auto sm:left-4 sm:w-[300px]',
    timingOpen ? 'bottom-[236px]' : 'bottom-[68px]',
  );

  if (!activeWalkthrough) {
    const list = listWalkthroughDefs();
    return (
      <aside
        aria-label="Guided walkthroughs"
        data-testid="walkthrough-card"
        className={positionClass}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold">Guided Walkthroughs</span>
          <Button
            variant="ghost"
            size="icon"
            data-testid="walkthrough-close"
            aria-label="Close walkthrough list"
            onClick={() => setOpenDrawer('walkthrough')}
            className="min-h-[32px] min-w-[32px]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
        <div className="flex flex-col gap-1">
          {list.map((wt) => (
            <button
              key={wt.id}
              type="button"
              onClick={() => loadWalkthrough(wt.id, 0)}
              className="flex min-h-[36px] items-center gap-2 rounded-[8px] px-2 py-1 text-left text-xs hover:bg-well cursor-pointer"
            >
              <span className="font-mono font-medium uppercase text-accent">{wt.id}</span>
              <span className="truncate text-text-primary">{wt.title}</span>
            </button>
          ))}
        </div>
      </aside>
    );
  }

  const wt = getWalkthroughDef(activeWalkthrough.id);
  const step = wt?.steps[activeWalkthrough.stepIndex];
  const Note = wt ? MDX_NOTES[wt.id] : undefined;
  if (!wt || !step) return null;

  const isFirst = activeWalkthrough.stepIndex === 0;
  const isLast = activeWalkthrough.stepIndex >= wt.steps.length - 1;

  return (
    <aside
      aria-label={`${wt.id} walkthrough`}
      data-testid="walkthrough-card"
      className={positionClass}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-medium uppercase text-text-muted l1-tabular">
          {wt.id} · Step {activeWalkthrough.stepIndex + 1} / {wt.steps.length}
        </span>
        <Button
          variant="ghost"
          size="icon"
          data-testid="walkthrough-close"
          aria-label="Close walkthrough"
          onClick={closeWalkthrough}
          className="min-h-[32px] min-w-[32px]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
      <div className="space-y-1">
        <h2 className="text-sm font-semibold leading-snug text-text-primary">
          {step.title}
        </h2>
        <p className="text-xs leading-relaxed text-text-muted">{step.body}</p>
        {Note && (
          <div className="border-t border-border-subtle pt-1.5 text-[11px] leading-relaxed text-text-muted">
            <Note />
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 pt-1">
        <Button
          variant="default"
          size="sm"
          data-testid="walkthrough-prev"
          disabled={isFirst}
          onClick={() => stepWalkthrough(-1)}
          className="min-h-[36px] px-2.5 text-xs"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Prev
        </Button>
        <Button
          variant="primary"
          size="sm"
          data-testid="walkthrough-next"
          disabled={isLast}
          onClick={() => stepWalkthrough(1)}
          className="min-h-[36px] px-2.5 text-xs"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    </aside>
  );
}
