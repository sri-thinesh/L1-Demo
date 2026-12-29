'use client';

import * as React from 'react';
import Link from 'next/link';
import { RotateCw } from 'lucide-react';
import type { CircuitDef } from '@/content/registry';
import { formatWarning } from '@/lib/format';
import { AppShell, PresentToggle, ThemeToggle, TopBar } from '@/components/layout';
import { Button, SegmentedControl } from '@/components/ui';
import { CircuitStage } from '@/components/canvas/CircuitStage';
import { useWorkspaceStore } from '@/store/workspace-store';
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
  const setViewMode = useWorkspaceStore((s) => s.setViewMode);
  const setPresentMode = useWorkspaceStore((s) => s.setPresentMode);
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
          leftSlot={
            <div className="flex min-w-0 items-center gap-2">
              {!presentMode && (
                <Link
                  href="/"
                  className="inline-flex min-h-[44px] items-center px-1 text-sm font-semibold tracking-tight text-text-primary hover:text-accent"
                >
                  L1
                </Link>
              )}
              <span className="hidden truncate text-xs text-text-muted md:inline">
                / {circuit.name}
              </span>
              {warningText && !presentMode && (
                <span
                  title={warningText}
                  aria-label={warningText}
                  className="hidden items-center gap-1 text-xs text-warning lg:inline-flex"
                >
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-warning" />
                  {warnings[0] === 'oscillation-cap-hit' ? 'Cap hit' : 'Init X'}
                </span>
              )}
            </div>
          }
          centerSlot={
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
          }
          rightSlot={
            presentMode ? (
              <PresentToggle
                active={true}
                testId="present-exit"
                onToggle={() => setPresentMode(false)}
              />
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
        <div className="flex justify-center border-b border-border-subtle bg-surface px-2 py-1 sm:hidden">
          <SegmentedControl
            ariaLabel="Workspace view mobile"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'system', label: 'System' },
              { value: 'schematic', label: 'Schematic' },
              { value: 'xray', label: 'X-Ray' },
            ]}
          />
        </div>
        <UrlNotice />
        <CircuitStage circuit={circuit} />
        <PlaybackBar />
      </AppShell>
    </WorkspaceErrorBoundary>
  );
}
