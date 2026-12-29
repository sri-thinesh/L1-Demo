'use client';

import * as React from 'react';
import { RotateCw } from 'lucide-react';
import type { CircuitDef } from '@/content/registry';
import { formatWarning } from '@/lib/format';
import { AppShell, PresentToggle, ThemeToggle, TopBar } from '@/components/layout';
import { Button, SegmentedControl } from '@/components/ui';
import { CircuitStage } from '@/components/canvas/CircuitStage';
import { TimingStrip } from '@/components/canvas/TimingStrip';
import { WalkthroughCard } from '@/components/inspector/WalkthroughCard';
import { useWorkspaceStore } from '@/store/workspace-store';
import { BreadcrumbBar } from './BreadcrumbBar';
import { PlaybackBar } from './PlaybackBar';
import { ShareButton } from './ShareButton';
import { UrlNotice } from './UrlNotice';

export interface WorkspaceShellProps {
  readonly circuit: CircuitDef;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class WorkspaceErrorBoundary extends React.Component<
  {
    readonly children: React.ReactNode;
    readonly onReset: () => void;
  },
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg p-6 text-center text-text-primary">
        <h1 className="text-lg font-semibold">Workspace could not load</h1>
        <p className="max-w-sm text-sm text-text-muted">
          An unexpected rendering error occurred. Retry or reset this circuit to defaults.
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="default"
            data-testid="error-retry"
            onClick={() => this.setState({ hasError: false })}
          >
            Retry
          </Button>
          <Button
            variant="primary"
            data-testid="error-reset"
            onClick={() => {
              this.props.onReset();
              this.setState({ hasError: false });
            }}
          >
            Reset
          </Button>
        </div>
      </main>
    );
  }
}

export function WorkspaceShell({ circuit }: WorkspaceShellProps) {
  const viewMode = useWorkspaceStore((s) => s.viewMode);
  const warnings = useWorkspaceStore((s) => s.currentRun.warnings);
  const presentMode = useWorkspaceStore((s) => s.presentMode);
  const diffEnabled = useWorkspaceStore((s) => s.diffEnabled);
  const openDrawer = useWorkspaceStore((s) => s.openDrawer);
  const pinnedCount = useWorkspaceStore((s) => s.pinnedProbes.length);
  const timingChannels = useWorkspaceStore((s) => s.timingChannels);
  const timingHistory = useWorkspaceStore((s) => s.timingHistory);
  const activeWalkthrough = useWorkspaceStore((s) => s.activeWalkthrough);
  const setViewMode = useWorkspaceStore((s) => s.setViewMode);
  const setPresentMode = useWorkspaceStore((s) => s.setPresentMode);
  const toggleDiffEnabled = useWorkspaceStore((s) => s.toggleDiffEnabled);
  const setOpenDrawer = useWorkspaceStore((s) => s.setOpenDrawer);
  const hydrateCircuit = useWorkspaceStore((s) => s.hydrateCircuit);
  const resetWorkspace = useWorkspaceStore((s) => s.resetWorkspace);

  React.useEffect(() => {
    hydrateCircuit(circuit.id, window.location.search);
  }, [circuit.id, hydrateCircuit]);

  React.useEffect(() => {
    if (!presentMode) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setPresentMode(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [presentMode, setPresentMode]);

  const warningText = warnings.length > 0 ? formatWarning(warnings[0]!) : null;

  return (
    <WorkspaceErrorBoundary onReset={resetWorkspace}>
      <AppShell presentMode={presentMode}>
        <TopBar
          className={
            presentMode
              ? 'fixed top-0 right-0 left-0 z-30 border-b-0 bg-transparent px-3 pt-3 pointer-events-none'
              : undefined
          }
          leftSlot={
            presentMode ? (
              viewMode !== 'system' ? (
                <div className="pointer-events-auto hidden rounded-[10px] border border-border-subtle bg-surface px-2 py-0.5 sm:flex">
                  <BreadcrumbBar circuit={circuit} presentMode={true} />
                </div>
              ) : null
            ) : (
              <div className="flex min-w-0 items-center gap-2">
                <BreadcrumbBar circuit={circuit} presentMode={false} />
                {warningText && (
                  <span
                    title={warningText}
                    aria-label={warningText}
                    className="hidden items-center gap-1 text-xs text-warning lg:inline-flex"
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-warning"
                    />
                    {warnings[0] === 'oscillation-cap-hit' ? 'Cap hit' : 'Init X'}
                  </span>
                )}
              </div>
            )
          }
          centerSlot={
            <div
              className={
                presentMode
                  ? 'pointer-events-auto sm:absolute sm:left-1/2 sm:-translate-x-1/2'
                  : undefined
              }
            >
              <SegmentedControl
                ariaLabel="Workspace view"
                value={viewMode}
                onChange={setViewMode}
                className="hidden sm:inline-flex"
                options={[
                  {
                    value: 'system',
                    label: 'System',
                    testId: 'view-switch-system',
                  },
                  {
                    value: 'schematic',
                    label: 'Schematic',
                    testId: 'view-switch-schematic',
                  },
                  { value: 'xray', label: 'X-Ray', testId: 'view-switch-xray' },
                ]}
              />
            </div>
          }
          rightSlot={
            presentMode ? (
              <div className="pointer-events-auto">
                <PresentToggle
                  active={true}
                  showLabel={true}
                  testId="present-exit"
                  onToggle={() => setPresentMode(false)}
                />
              </div>
            ) : (
              <>
                <ShareButton />
                <Button
                  variant="ghost"
                  size="icon"
                  data-testid="reset-setup"
                  aria-label="Reset circuit setup"
                  title="Reset setup"
                  onClick={resetWorkspace}
                >
                  <RotateCw className="h-4 w-4" aria-hidden="true" />
                </Button>
                <PresentToggle active={false} onToggle={() => setPresentMode(true)} />
                <ThemeToggle />
              </>
            )
          }
        />
        <div
          data-testid="mobile-view-switch"
          className={
            presentMode
              ? 'fixed top-[76px] right-0 left-0 z-20 flex justify-center px-2 pointer-events-none sm:hidden'
              : 'flex justify-center border-b border-border-subtle bg-surface px-2 py-1 sm:hidden'
          }
        >
          <SegmentedControl
            ariaLabel="Workspace view mobile"
            value={viewMode}
            onChange={setViewMode}
            className={presentMode ? 'pointer-events-auto bg-surface' : undefined}
            options={[
              { value: 'system', label: 'System' },
              { value: 'schematic', label: 'Schematic' },
              { value: 'xray', label: 'X-Ray' },
            ]}
          />
        </div>
        {!presentMode && <UrlNotice />}
        <CircuitStage circuit={circuit} />
        {!presentMode && (
          <>
            <TimingStrip
              open={openDrawer === 'timing'}
              channels={timingChannels}
              history={timingHistory}
              onClose={() => setOpenDrawer('timing')}
            />
            <WalkthroughCard />
            <div className="fixed bottom-[68px] left-3 z-20 flex items-center gap-0.5 rounded-[10px] border border-border-subtle bg-surface p-0.5 sm:bottom-4 sm:left-4 sm:gap-1 sm:p-1">
              <Button
                variant={diffEnabled ? 'primary' : 'ghost'}
                size="sm"
                data-testid="diff-toggle"
                aria-pressed={diffEnabled}
                onClick={toggleDiffEnabled}
                className="min-h-[44px] px-2 text-xs"
              >
                Diff
              </Button>
              <Button
                variant={openDrawer === 'timing' ? 'primary' : 'ghost'}
                size="sm"
                data-testid="timing-toggle"
                aria-pressed={openDrawer === 'timing'}
                onClick={() => setOpenDrawer('timing')}
                className="min-h-[44px] px-2 text-xs"
              >
                Timing
              </Button>
              <Button
                variant={openDrawer === 'inspector' ? 'primary' : 'ghost'}
                size="sm"
                data-testid="inspector-toggle"
                aria-pressed={openDrawer === 'inspector'}
                onClick={() => setOpenDrawer('inspector')}
                className="min-h-[44px] px-2 text-xs"
              >
                Probes{pinnedCount > 0 ? ` (${pinnedCount})` : ''}
              </Button>
              <Button
                variant={
                  activeWalkthrough !== null || openDrawer === 'walkthrough'
                    ? 'primary'
                    : 'ghost'
                }
                size="sm"
                data-testid="walkthrough-toggle"
                aria-pressed={activeWalkthrough !== null || openDrawer === 'walkthrough'}
                onClick={() => setOpenDrawer('walkthrough')}
                className="min-h-[44px] px-2 text-xs"
              >
                Guide
              </Button>
            </div>
          </>
        )}
        <PlaybackBar />
      </AppShell>
    </WorkspaceErrorBoundary>
  );
}
