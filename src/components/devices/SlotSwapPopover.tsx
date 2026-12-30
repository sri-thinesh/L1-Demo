'use client';

import * as React from 'react';
import { getCompatibleDevicesForSlot } from '@/content/registry';
import type { SlotDef } from '@/content/registry';
import { Popover } from '@/components/ui/Popover';
import { cn } from '@/components/ui/cn';

export interface SlotSwapPopoverProps {
  readonly slot: SlotDef;
  readonly activeDeviceId: string;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onSelectDevice: (deviceId: string) => void;
}

/** Compatibility-filtered swap popover: incompatible devices never render. */
export function SlotSwapPopover({
  slot,
  activeDeviceId,
  open,
  onClose,
  onSelectDevice,
}: SlotSwapPopoverProps) {
  const options = React.useMemo(() => getCompatibleDevicesForSlot(slot), [slot]);

  return (
    <Popover
      open={open}
      onClose={onClose}
      ariaLabel={`Swap device for ${slot.id}`}
      className={cn(
        'top-[20px] z-40 w-52 p-1.5',
        slot.direction === 'output' ? 'right-0' : 'left-0',
      )}
    >
      <p className="px-2 py-1 text-[10px] font-medium text-text-muted">
        Swap {slot.id} ({slot.width}-bit {slot.direction})
      </p>
      <div className="flex flex-col gap-0.5">
        {options.map((dev) => {
          const active = dev.id === activeDeviceId;
          return (
            <button
              key={dev.id}
              type="button"
              data-testid={`slot-device-option-${dev.id}`}
              aria-current={active ? 'true' : undefined}
              onClick={() => {
                onSelectDevice(dev.id);
                onClose();
              }}
              className={cn(
                'flex min-h-[44px] w-full items-center justify-between rounded-[8px] border px-2.5 text-left text-xs transition-colors duration-150 ease-out cursor-pointer',
                active
                  ? 'border-accent bg-well font-medium text-text-primary'
                  : 'border-transparent bg-transparent text-text-primary hover:bg-well',
              )}
            >
              <span className="truncate">{dev.name}</span>
              {active && (
                <span className="ml-2 font-mono text-[10px] text-accent">on</span>
              )}
            </button>
          );
        })}
      </div>
    </Popover>
  );
}
