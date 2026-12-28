import { z } from 'zod';
import {
  CLOCK_RATE_OPTIONS,
  fromMsbString,
  getDeviceDef,
  isDeviceCompatibleWithSlot,
  toBinaryString,
} from '../content/registry';
import type {
  BitVector,
  CircuitDef,
  ClockRateHz,
  RegisterState,
} from '../content/registry';

export const MAX_PINNED_PROBES = 4;
export const MAX_TIMING_CHANNELS = 8;

const MsbStringSchema = z.string().regex(/^[01X]+$/);

const ClockHzSchema = z.union([
  z.literal(0.25),
  z.literal(0.5),
  z.literal(1),
  z.literal(2),
  z.literal(4),
]);

const UiPrefsSchema = z.object({
  version: z.literal(1),
  theme: z.enum(['light', 'dark', 'system']).optional(),
  clockHz: ClockHzSchema.optional(),
});

const CircuitPrefsSchema = z.object({
  version: z.literal(1),
  inputValues: z.record(z.string(), MsbStringSchema).optional(),
  registerState: z.record(z.string(), MsbStringSchema).optional(),
  slotDevices: z.record(z.string(), z.string()).optional(),
  pinnedProbes: z.array(z.string()).max(MAX_PINNED_PROBES).optional(),
  timingChannels: z.array(z.string()).max(MAX_TIMING_CHANNELS).optional(),
});

export interface StoredUiPrefs {
  readonly version: 1;
  readonly theme: 'light' | 'dark' | 'system';
  readonly clockHz: ClockRateHz;
}

export interface StoredCircuitPrefs {
  readonly inputValues?: Readonly<Record<string, BitVector>>;
  readonly registerState?: Partial<RegisterState>;
  readonly slotDevices?: Readonly<Record<string, string>>;
  readonly pinnedProbes?: readonly string[];
  readonly timingChannels?: readonly string[];
}

export interface PersistedCircuitPayload {
  readonly inputValues: Readonly<Record<string, BitVector>>;
  readonly registerState: RegisterState;
  readonly slotDevices: Readonly<Record<string, string>>;
  readonly pinnedProbes: readonly string[];
  readonly timingChannels: readonly string[];
}

export function getUiStorageKey(): string {
  return 'l1:v1:ui';
}

export function getCircuitStorageKey(circuitId: string): string {
  return `l1:v1:circuit:${circuitId}`;
}

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadUiPrefs(storage?: Storage | null): StoredUiPrefs {
  const defaults: StoredUiPrefs = {
    version: 1,
    theme: 'system',
    clockHz: 1,
  };
  const target = storage === undefined ? getSafeLocalStorage() : storage;
  if (!target) return defaults;

  try {
    const raw = target.getItem(getUiStorageKey());
    if (!raw) return defaults;
    const parsed = UiPrefsSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return defaults;
    const hz =
      parsed.data.clockHz !== undefined &&
      CLOCK_RATE_OPTIONS.includes(parsed.data.clockHz)
        ? parsed.data.clockHz
        : 1;
    return {
      version: 1,
      theme: parsed.data.theme ?? 'system',
      clockHz: hz,
    };
  } catch {
    return defaults;
  }
}

export function saveUiPrefs(
  patch: Partial<Pick<StoredUiPrefs, 'theme' | 'clockHz'>>,
  storage?: Storage | null,
): void {
  const target = storage === undefined ? getSafeLocalStorage() : storage;
  if (!target) return;

  try {
    const prev = loadUiPrefs(target);
    const next: StoredUiPrefs = {
      version: 1,
      theme: patch.theme ?? prev.theme,
      clockHz: patch.clockHz ?? prev.clockHz,
    };
    target.setItem(getUiStorageKey(), JSON.stringify(next));
  } catch {
    // Ignore storage quota or security errors cleanly.
  }
}

const INPUT_ROLES = new Set(['input', 'control', 'clock', 'reset']);

export function loadCircuitPrefs(
  circuit: CircuitDef,
  storage?: Storage | null,
): StoredCircuitPrefs | null {
  const target = storage === undefined ? getSafeLocalStorage() : storage;
  if (!target) return null;

  try {
    const raw = target.getItem(getCircuitStorageKey(circuit.id));
    if (!raw) return null;
    const parsed = CircuitPrefsSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;

    const netMap = new Map(circuit.nets.map((n) => [n.id, n]));
    const slotMap = new Map(circuit.slots.map((s) => [s.id, s]));
    const regSet = new Set(circuit.registerIds);

    const inputValues: Record<string, BitVector> = {};
    if (parsed.data.inputValues) {
      for (const [netId, str] of Object.entries(parsed.data.inputValues)) {
        const net = netMap.get(netId);
        if (!net || !INPUT_ROLES.has(net.role) || str.length !== net.width) {
          continue;
        }
        inputValues[netId] = fromMsbString(str, net.width);
      }
    }

    const registerState: Record<string, BitVector> = {};
    if (parsed.data.registerState) {
      for (const [regId, str] of Object.entries(parsed.data.registerState)) {
        const net = netMap.get(regId);
        if (!net || !regSet.has(regId) || str.length !== net.width) continue;
        registerState[regId] = fromMsbString(str, net.width);
      }
    }

    const slotDevices: Record<string, string> = {};
    if (parsed.data.slotDevices) {
      for (const [slotId, deviceId] of Object.entries(parsed.data.slotDevices)) {
        const slot = slotMap.get(slotId);
        const device = getDeviceDef(deviceId);
        if (!slot || !device || !isDeviceCompatibleWithSlot(device, slot)) {
          continue;
        }
        slotDevices[slotId] = deviceId;
      }
    }

    const pinnedProbes = parsed.data.pinnedProbes
      ?.filter((id) => netMap.has(id))
      .filter((id, idx, arr) => arr.indexOf(id) === idx)
      .slice(0, MAX_PINNED_PROBES);

    const timingChannels = parsed.data.timingChannels
      ?.filter((id) => netMap.has(id))
      .filter((id, idx, arr) => arr.indexOf(id) === idx)
      .slice(0, MAX_TIMING_CHANNELS);

    return {
      inputValues: Object.keys(inputValues).length > 0 ? inputValues : undefined,
      registerState:
        Object.keys(registerState).length > 0
          ? (registerState as Partial<RegisterState>)
          : undefined,
      slotDevices: Object.keys(slotDevices).length > 0 ? slotDevices : undefined,
      pinnedProbes,
      timingChannels:
        timingChannels && timingChannels.length > 0 ? timingChannels : undefined,
    };
  } catch {
    return null;
  }
}

export function saveCircuitPrefs(
  circuitId: string,
  payload: PersistedCircuitPayload,
  storage?: Storage | null,
): void {
  const target = storage === undefined ? getSafeLocalStorage() : storage;
  if (!target) return;

  try {
    const inputValues: Record<string, string> = {};
    for (const [netId, vec] of Object.entries(payload.inputValues)) {
      inputValues[netId] = toBinaryString(vec);
    }
    const registerState: Record<string, string> = {};
    for (const [regId, vec] of Object.entries(payload.registerState)) {
      registerState[regId] = toBinaryString(vec);
    }
    target.setItem(
      getCircuitStorageKey(circuitId),
      JSON.stringify({
        version: 1,
        inputValues,
        registerState,
        slotDevices: payload.slotDevices,
        pinnedProbes: payload.pinnedProbes.slice(0, MAX_PINNED_PROBES),
        timingChannels: payload.timingChannels.slice(0, MAX_TIMING_CHANNELS),
      }),
    );
  } catch {
    // Ignore storage quota or security errors cleanly.
  }
}

export function clearCircuitPrefs(circuitId: string, storage?: Storage | null): void {
  const target = storage === undefined ? getSafeLocalStorage() : storage;
  if (!target) return;

  try {
    target.removeItem(getCircuitStorageKey(circuitId));
  } catch {
    // Ignore storage errors cleanly.
  }
}
