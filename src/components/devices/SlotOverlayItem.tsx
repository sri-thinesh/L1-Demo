'use client';

import * as React from 'react';
import { getDeviceDef } from '@/content/registry';
import type { BitVector, LayoutNodeRect, SlotDef } from '@/content/registry';
import {
  ClockGenDevice,
  DipBank4Device,
  PushButtonDevice,
  ToggleBankDevice,
  ToggleSwitchDevice,
} from './InputDevices';
import {
  FlagLampsDevice,
  LedBankDevice,
  LedBarDevice,
  LedDiscreteDevice,
  SevenSegHexDevice,
  ValueReadoutDevice,
} from './OutputDevices';

export interface SlotOverlayItemProps {
  readonly slot: SlotDef;
  readonly rect: LayoutNodeRect;
  readonly viewBox: { readonly w: number; readonly h: number };
  readonly deviceId: string;
  readonly value: BitVector;
  readonly onToggleBit: (netId: string, bitIndex: number) => void;
  readonly onPushReset: () => void;
  readonly onClockStep: () => void;
  readonly onClockHalfEdge: () => void;
  readonly autoRun: boolean;
  readonly onToggleAutoRun: () => void;
  readonly onSelectCausalBit?: (target: string) => void;
}

export function SlotOverlayItem({
  slot,
  rect,
  viewBox,
  deviceId,
  value,
  onToggleBit,
  onPushReset,
  onClockStep,
  onClockHalfEdge,
  autoRun,
  onToggleAutoRun,
  onSelectCausalBit,
}: SlotOverlayItemProps) {
  const device = getDeviceDef(deviceId);
  const titleText =
    slot.netId === 'REG_MODE'
      ? 'MODE'
      : slot.netId === 'ALU_OUT'
        ? 'RAW ALU'
        : slot.netId;

  const style: React.CSSProperties = {
    left: `${(rect.x / viewBox.w) * 100}%`,
    top: `${(rect.y / viewBox.h) * 100}%`,
    width: `${(rect.w / viewBox.w) * 100}%`,
    height: `${(rect.h / viewBox.h) * 100}%`,
  };

  let body: React.ReactNode;
  if (slot.direction === 'input') {
    const props = {
      slotId: slot.id,
      netId: slot.netId,
      width: slot.width,
      value,
      onToggleBit: (bitIndex: number) => onToggleBit(slot.netId, bitIndex),
      onPushReset,
      onClockStep,
      onClockHalfEdge,
      autoRun,
      onToggleAutoRun,
    };
    if (deviceId === 'dip-bank-4') body = <DipBank4Device {...props} />;
    else if (deviceId === 'toggle-bank') body = <ToggleBankDevice {...props} />;
    else if (deviceId === 'toggle-switch') body = <ToggleSwitchDevice {...props} />;
    else if (deviceId === 'push-button') body = <PushButtonDevice {...props} />;
    else if (deviceId === 'clock-gen') body = <ClockGenDevice {...props} />;
    else body = <ToggleBankDevice {...props} />;
  } else {
    const props = {
      slotId: slot.id,
      netId: slot.netId,
      width: slot.width,
      value,
      onSelectCausalBit,
    };
    if (deviceId === 'seven-seg-hex') body = <SevenSegHexDevice {...props} />;
    else if (deviceId === 'led-bank') body = <LedBankDevice {...props} />;
    else if (deviceId === 'led-bar') body = <LedBarDevice {...props} />;
    else if (deviceId === 'value-readout') body = <ValueReadoutDevice {...props} />;
    else if (deviceId === 'flag-lamps') body = <FlagLampsDevice {...props} />;
    else body = <LedDiscreteDevice {...props} />;
  }

  return (
    <div
      style={style}
      data-testid={`slot-${slot.id}`}
      data-device-id={deviceId}
      className="pointer-events-auto absolute flex flex-col overflow-hidden rounded-[10px] border border-border-subtle bg-surface"
    >
      <div className="flex h-[18px] shrink-0 items-center justify-between border-b border-border-subtle px-2 pb-[1px] text-[10px] leading-tight">
        <span className="font-mono font-medium text-text-primary">{titleText}</span>
        <span className="truncate pl-1 text-text-muted">{device?.name ?? deviceId}</span>
      </div>
      <div
        data-testid={slot.direction === 'output' ? `output-${slot.id}` : undefined}
        className="flex min-h-0 flex-1 items-center"
      >
        {body}
      </div>
    </div>
  );
}
