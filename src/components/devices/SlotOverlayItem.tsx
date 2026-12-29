'use client';

import * as React from 'react';
import { getDeviceDef } from '@/content/registry';
import type { Bit, BitVector, LayoutNodeRect, SlotDef } from '@/content/registry';
import {
  BuzzerIndDevice,
  ConstRailDevice,
  HexKeypadDevice,
  LogicProbePillDevice,
  TimingTapDevice,
} from './ExtraDevices';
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
import { SlotSwapPopover } from './SlotSwapPopover';

export interface SlotOverlayItemProps {
  readonly slot: SlotDef;
  readonly rect: LayoutNodeRect;
  readonly viewBox: { readonly w: number; readonly h: number };
  readonly deviceId: string;
  readonly value: BitVector;
  readonly prevValue?: BitVector;
  readonly muted: boolean;
  readonly onToggleMuted: () => void;
  readonly timingActive: boolean;
  readonly timingChannelCount: number;
  readonly onToggleTimingTap: (netId: string) => boolean;
  readonly onToggleBit: (netId: string, bitIndex: number) => void;
  readonly onSetBit: (netId: string, bitIndex: number, bit: Bit) => void;
  readonly onSetVector: (netId: string, vec: BitVector) => void;
  readonly onSelectDevice: (slotId: string, deviceId: string) => void;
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
  prevValue,
  muted,
  onToggleMuted,
  timingActive,
  timingChannelCount,
  onToggleTimingTap,
  onToggleBit,
  onSetBit,
  onSetVector,
  onSelectDevice,
  onPushReset,
  onClockStep,
  onClockHalfEdge,
  autoRun,
  onToggleAutoRun,
  onSelectCausalBit,
}: SlotOverlayItemProps) {
  const [swapOpen, setSwapOpen] = React.useState(false);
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
    zIndex: swapOpen ? 40 : undefined,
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
    else if (deviceId === 'hex-keypad') {
      body = (
        <HexKeypadDevice
          slotId={slot.id}
          netId={slot.netId}
          value={value}
          onSetVector={(vec) => onSetVector(slot.netId, vec)}
        />
      );
    } else if (deviceId === 'const-rail') {
      body = (
        <ConstRailDevice
          slotId={slot.id}
          netId={slot.netId}
          width={slot.width}
          value={value}
          onSetBit={(bitIndex, bit) => onSetBit(slot.netId, bitIndex, bit)}
          onSetVector={(vec) => onSetVector(slot.netId, vec)}
        />
      );
    } else {
      body = <ToggleBankDevice {...props} />;
    }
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
    else if (deviceId === 'logic-probe-pill') {
      body = (
        <LogicProbePillDevice netId={slot.netId} value={value} prevValue={prevValue} />
      );
    } else if (deviceId === 'buzzer-ind') {
      body = (
        <BuzzerIndDevice
          slotId={slot.id}
          netId={slot.netId}
          value={value}
          muted={muted}
          onToggleMuted={onToggleMuted}
        />
      );
    } else if (deviceId === 'timing-tap') {
      body = (
        <TimingTapDevice
          slotId={slot.id}
          netId={slot.netId}
          active={timingActive}
          channelCount={timingChannelCount}
          onToggleTap={() => onToggleTimingTap(slot.netId)}
        />
      );
    } else {
      body = <LedDiscreteDevice {...props} />;
    }
  }

  return (
    <div
      style={style}
      data-testid={`slot-${slot.id}`}
      data-device-id={deviceId}
      className="pointer-events-auto absolute flex flex-col rounded-[10px] border border-border-subtle bg-surface"
    >
      <button
        type="button"
        data-testid={`slot-${slot.id}-swap`}
        aria-label={`Swap device on ${slot.id} (${device?.name ?? deviceId})`}
        aria-expanded={swapOpen}
        onClick={() => setSwapOpen((v) => !v)}
        className="flex h-[18px] w-full shrink-0 items-center justify-between gap-1 rounded-t-[9px] border-b border-border-subtle px-1.5 pb-[1px] text-[9.5px] leading-tight hover:bg-well cursor-pointer"
      >
        <span className="shrink-0 font-mono font-medium text-text-primary">
          {titleText}
        </span>
        <span className="truncate text-text-muted">{device?.name ?? deviceId}</span>
      </button>
      <SlotSwapPopover
        slot={slot}
        activeDeviceId={deviceId}
        open={swapOpen}
        onClose={() => setSwapOpen(false)}
        onSelectDevice={(devId) => onSelectDevice(slot.id, devId)}
      />
      <div
        data-testid={slot.direction === 'output' ? `output-${slot.id}` : undefined}
        className="flex min-h-0 flex-1 items-center"
      >
        {body}
      </div>
    </div>
  );
}
