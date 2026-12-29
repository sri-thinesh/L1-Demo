'use client';

import * as React from 'react';
import Link from 'next/link';
import type { CircuitDef } from '@/content/registry';
import { useWorkspaceStore } from '@/store/workspace-store';

export interface BreadcrumbBarProps {
  readonly circuit: CircuitDef;
  readonly presentMode?: boolean;
}

export function BreadcrumbBar({ circuit, presentMode = false }: BreadcrumbBarProps) {
  const viewMode = useWorkspaceStore((s) => s.viewMode);
  const zoomPath = useWorkspaceStore((s) => s.zoomPath);
  const xrayGate = useWorkspaceStore((s) => s.xrayGate);
  const setViewMode = useWorkspaceStore((s) => s.setViewMode);
  const setZoomPath = useWorkspaceStore((s) => s.setZoomPath);

  const subId = viewMode === 'schematic' ? zoomPath[0] : undefined;
  const sub = subId ? circuit.subCircuits.find((s) => s.id === subId) : undefined;

  return (
    <nav
      aria-label="Circuit breadcrumb"
      data-testid="zoom-breadcrumb"
      className="flex min-w-0 items-center gap-1.5 text-xs"
    >
      {!presentMode && (
        <Link
          href="/"
          className="inline-flex min-h-[44px] shrink-0 items-center px-1 text-sm font-semibold tracking-tight text-text-primary hover:text-accent"
        >
          L1
        </Link>
      )}

      {!presentMode && (
        <span aria-hidden="true" className="hidden text-text-muted sm:inline">
          /
        </span>
      )}

      {viewMode === 'system' ? (
        <span className="hidden truncate text-text-muted md:inline">{circuit.name}</span>
      ) : (
        <button
          type="button"
          onClick={() => setViewMode('system')}
          className="hidden min-h-[44px] shrink-0 items-center rounded-[6px] px-1 text-text-muted hover:text-text-primary sm:inline-flex cursor-pointer"
        >
          System
        </button>
      )}

      {viewMode === 'schematic' && (
        <>
          <span aria-hidden="true" className="hidden text-text-muted sm:inline">
            /
          </span>
          {sub ? (
            <>
              <button
                type="button"
                onClick={() => setZoomPath([])}
                className="inline-flex min-h-[44px] shrink-0 items-center rounded-[6px] px-1 text-text-muted hover:text-text-primary cursor-pointer"
              >
                Schematic
              </button>
              <span aria-hidden="true" className="text-text-muted">
                /
              </span>
              <span className="truncate font-medium text-text-primary">{sub.name}</span>
            </>
          ) : (
            <span className="truncate font-medium text-text-primary">Schematic</span>
          )}
        </>
      )}

      {viewMode === 'xray' && (
        <>
          <span aria-hidden="true" className="hidden text-text-muted sm:inline">
            /
          </span>
          <button
            type="button"
            onClick={() => {
              setViewMode('schematic');
              setZoomPath([]);
            }}
            className="hidden min-h-[44px] shrink-0 items-center rounded-[6px] px-1 text-text-muted hover:text-text-primary sm:inline-flex cursor-pointer"
          >
            Schematic
          </button>
          <span aria-hidden="true" className="hidden text-text-muted sm:inline">
            /
          </span>
          <span className="truncate font-mono font-medium text-text-primary">
            {zoomPath[0] ?? xrayGate}
          </span>
        </>
      )}
    </nav>
  );
}
