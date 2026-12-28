'use client';

import * as React from 'react';
import { Link2 } from 'lucide-react';
import { getCircuitDef } from '@/content/registry';
import { Button } from '@/components/ui/Button';
import { serializeWorkspaceUrl } from '@/lib/url-state';
import { useWorkspaceStore } from '@/store/workspace-store';

export function ShareButton() {
  const [copied, setCopied] = React.useState(false);
  const timerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    const state = useWorkspaceStore.getState();
    const circuit = getCircuitDef(state.circuitId);
    if (!circuit) return;

    const query = serializeWorkspaceUrl(
      {
        inputValues: state.inputValues,
        registerState: state.registerState,
        slotDevices: state.slotDevices,
        viewMode: state.viewMode,
        zoomPath: state.zoomPath,
        timingChannels: state.timingChannels,
        activeWalkthroughId: state.activeWalkthrough?.id ?? null,
        presentMode: state.presentMode,
      },
      circuit,
    );
    const url = `${window.location.origin}${window.location.pathname}?${query}`;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const input = document.createElement('textarea');
        input.value = url;
        input.setAttribute('readonly', 'true');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
    } catch {
      // Clipboard blocked in restricted context; do not crash workspace.
      return;
    }

    setCopied(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 2000);
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        data-testid="share-copy"
        aria-label="Copy share link"
        title="Copy share link"
        onClick={handleCopy}
      >
        <Link2 className="h-4 w-4" aria-hidden="true" />
      </Button>
      {copied && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 left-1/2 z-50 -translate-x-1/2 rounded-[8px] border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-text-primary"
        >
          Link copied
        </div>
      )}
    </>
  );
}
