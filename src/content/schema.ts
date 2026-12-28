import { z } from 'zod';
import type { CircuitDataDef } from '../engine/core/types';

export const BitSchema = z.union([z.literal(0), z.literal(1), z.literal('X')]);

export const BitVectorSchema = z.array(BitSchema).min(1).max(8);

export const MsbBitStringSchema = z
  .string()
  .regex(/^[01X]+$/, "Bit strings may contain only '0', '1', or 'X'.");

export const NetRoleSchema = z.enum([
  'input',
  'internal',
  'control',
  'clock',
  'reset',
  'flag',
  'output',
]);

export const NodeKindSchema = z.enum(['block', 'gate', 'register', 'mux', 'io-slot']);

export const CmosGateTypeSchema = z.enum(['NOT', 'NAND2', 'NOR2']);

export const ViewModeSchema = z.enum(['system', 'schematic', 'xray']);

export const DeviceDirectionSchema = z.enum(['input', 'output']);

export const WalkthroughActionSchema = z.enum([
  'none',
  'triggerClockRising',
  'tickReset',
]);

export const NetDefSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    width: z.number().int().min(1).max(8),
    initialState: BitVectorSchema,
    role: NetRoleSchema,
  })
  .superRefine((net, ctx) => {
    if (net.initialState.length !== net.width) {
      ctx.addIssue({
        code: 'custom',
        message: `Net '${net.id}' initialState length (${net.initialState.length}) must equal width (${net.width}).`,
        input: net.initialState,
      });
    }
  });

export const NodeDefSchema = z.object({
  id: z.string().min(1),
  kind: NodeKindSchema,
  label: z.string().min(1),
  delayTicks: z.number().int().min(0),
  inputs: z.array(z.string().min(1)),
  outputs: z.array(z.string().min(1)),
  causalInputs: z.array(z.string().min(1)).optional(),
  subCircuitId: z.string().min(1).optional(),
  cmosGateType: CmosGateTypeSchema.optional(),
});

export const SlotDefSchema = z.object({
  id: z.string().min(1),
  direction: DeviceDirectionSchema,
  width: z.number().int().min(1).max(8),
  netId: z.string().min(1),
  defaultDevice: z.string().min(1),
  allowedDevices: z.array(z.string().min(1)).min(1),
});

export const LayoutPointSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

export const LayoutNodeRectSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  w: z.number().finite().positive(),
  h: z.number().finite().positive(),
});

export const LayoutWirePathSchema = z.object({
  netId: z.string().min(1),
  points: z.array(LayoutPointSchema).min(2),
});

export const CircuitLayoutSchema = z.object({
  viewBox: z.object({
    w: z.number().finite().positive(),
    h: z.number().finite().positive(),
  }),
  nodes: z.record(z.string(), LayoutNodeRectSchema),
  slots: z.record(z.string(), LayoutNodeRectSchema),
  wires: z.array(LayoutWirePathSchema),
});

export const SubCircuitDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  nets: z.array(NetDefSchema).min(1),
  nodes: z.array(NodeDefSchema).min(1),
  layout: CircuitLayoutSchema,
});

export const PresetDefSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  inputs: z.record(z.string(), MsbBitStringSchema),
});

export const CircuitDefSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, 'Circuit ID must be lowercase kebab-case.'),
  name: z.string().min(1),
  tagline: z.string().min(1),
  level: z.enum(['starter', 'intermediate', 'advanced']),
  bitWidth: z.number().int().min(1).max(8),
  learningGoals: z.array(z.string().min(1)).min(1),
  registerIds: z.array(z.string().min(1)),
  defaultTimingChannels: z.array(z.string().min(1)).max(8),
  nets: z.array(NetDefSchema).min(1),
  nodes: z.array(NodeDefSchema).min(1),
  slots: z.array(SlotDefSchema).min(1),
  subCircuits: z.array(SubCircuitDefSchema),
  layouts: z.object({
    system: CircuitLayoutSchema,
    schematic: CircuitLayoutSchema,
  }),
  presets: z.array(PresetDefSchema),
});

export const DeviceDefSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/, 'Device ID must be lowercase kebab-case.'),
    name: z.string().min(1),
    direction: DeviceDirectionSchema,
    minWidth: z.number().int().min(1).max(8),
    maxWidth: z.number().int().min(1).max(8),
    supportsUnknown: z.boolean(),
    summary: z.string().min(1),
  })
  .superRefine((device, ctx) => {
    if (device.minWidth > device.maxWidth) {
      ctx.addIssue({
        code: 'custom',
        message: `Device '${device.id}' minWidth (${device.minWidth}) exceeds maxWidth (${device.maxWidth}).`,
        input: device.minWidth,
      });
    }
  });

export const WalkthroughStepSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  body: z.string().min(1),
  view: ViewModeSchema,
  zoomPath: z.array(z.string().min(1)),
  preset: z.record(z.string(), MsbBitStringSchema).optional(),
  baselinePreset: z.record(z.string(), MsbBitStringSchema).optional(),
  action: WalkthroughActionSchema.optional(),
  slotDevices: z.record(z.string(), z.string().min(1)).optional(),
  highlightNets: z.array(z.string().min(1)).optional(),
  selectedCausalNet: z.string().min(1).nullable().optional(),
  pinnedProbes: z.array(z.string().min(1)).max(4).optional(),
  openTimingStrip: z.boolean().optional(),
  timingChannels: z.array(z.string().min(1)).max(8).optional(),
  diffEnabled: z.boolean().optional(),
  expectedOutputs: z.record(z.string(), MsbBitStringSchema).optional(),
});

export const WalkthroughDefSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, 'Walkthrough ID must be lowercase kebab-case.'),
  circuitId: z.string().min(1),
  title: z.string().min(1),
  goal: z.string().min(1),
  preset: z.record(z.string(), MsbBitStringSchema),
  baselinePreset: z.record(z.string(), MsbBitStringSchema).optional(),
  slotDevices: z.record(z.string(), z.string().min(1)).optional(),
  steps: z.array(WalkthroughStepSchema).min(1).max(5),
});

export type DeviceDirection = z.infer<typeof DeviceDirectionSchema>;
export type DeviceDef = z.infer<typeof DeviceDefSchema>;
export type CircuitDef = CircuitDataDef;
export type WalkthroughAction = z.infer<typeof WalkthroughActionSchema>;
export type WalkthroughStepDef = z.infer<typeof WalkthroughStepSchema>;
export type WalkthroughDef = z.infer<typeof WalkthroughDefSchema>;

const INPUT_ROLES = new Set(['input', 'control', 'clock', 'reset']);
const CMOS_GATES = new Set(['NOT', 'NAND2', 'NOR2']);
const MSB_BIT_PATTERN = /^[01X]+$/;

function checkDeviceFitsSlot(
  device: DeviceDef,
  slot: { id: string; direction: string; width: number },
  scope: string,
): string | null {
  if (device.direction !== slot.direction) {
    return `${scope}: device '${device.id}' has direction '${device.direction}', expected '${slot.direction}' for slot '${slot.id}'.`;
  }
  if (slot.width < device.minWidth || slot.width > device.maxWidth) {
    return `${scope}: device '${device.id}' supports widths ${device.minWidth}..${device.maxWidth}, incompatible with slot '${slot.id}' width ${slot.width}.`;
  }
  return null;
}

function validatePresetMap(
  inputs: Readonly<Record<string, string>>,
  netMap: ReadonlyMap<string, { id: string; width: number; role: string }>,
  scope: string,
  errors: string[],
): void {
  for (const [netId, value] of Object.entries(inputs)) {
    const net = netMap.get(netId);
    if (!net) {
      errors.push(`${scope}: unknown net '${netId}'.`);
      continue;
    }
    if (!INPUT_ROLES.has(net.role)) {
      errors.push(
        `${scope}: net '${netId}' has role '${net.role}' and cannot be driven by a preset.`,
      );
      continue;
    }
    if (!MSB_BIT_PATTERN.test(value)) {
      errors.push(
        `${scope}: net '${netId}' value '${value}' contains invalid bit characters.`,
      );
      continue;
    }
    if (value.length !== net.width) {
      errors.push(
        `${scope}: net '${netId}' value '${value}' has length ${value.length}, expected ${net.width}.`,
      );
    }
  }
}

function validateSlotDeviceMap(
  bindings: Readonly<Record<string, string>>,
  slotMap: ReadonlyMap<
    string,
    {
      id: string;
      direction: string;
      width: number;
      allowedDevices: readonly string[];
    }
  >,
  deviceMap: ReadonlyMap<string, DeviceDef>,
  scope: string,
  errors: string[],
): void {
  for (const [slotId, deviceId] of Object.entries(bindings)) {
    const slot = slotMap.get(slotId);
    if (!slot) {
      errors.push(`${scope}: unknown slot '${slotId}'.`);
      continue;
    }
    const device = deviceMap.get(deviceId);
    if (!device) {
      errors.push(`${scope}: unknown device '${deviceId}' for slot '${slotId}'.`);
      continue;
    }
    const fitError = checkDeviceFitsSlot(device, slot, scope);
    if (fitError) errors.push(fitError);
    if (!slot.allowedDevices.includes(deviceId)) {
      errors.push(
        `${scope}: device '${deviceId}' is not listed in slot '${slotId}'.allowedDevices.`,
      );
    }
  }
}

function formatZodIssues(label: string, issues: readonly z.core.$ZodIssue[]): string[] {
  return issues.map((issue) => {
    const path = issue.path.length > 0 ? `.${issue.path.join('.')}` : '';
    return `${label}${path}: ${issue.message}`;
  });
}

/** Validates a device catalog array (schema + duplicate IDs). */
export function validateDeviceCatalog(devices: readonly unknown[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  devices.forEach((raw, idx) => {
    const parsed = DeviceDefSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push(...formatZodIssues(`devices[${idx}]`, parsed.error.issues));
      return;
    }
    if (seen.has(parsed.data.id)) {
      errors.push(`devices[${idx}]: duplicate device id '${parsed.data.id}'.`);
    }
    seen.add(parsed.data.id);
  });
  return errors;
}

/** Validates a circuit definition (Zod schema + cross-reference graph integrity). */
export function validateCircuitGraph(
  rawCircuit: unknown,
  devices: readonly DeviceDef[],
): string[] {
  const parsed = CircuitDefSchema.safeParse(rawCircuit);
  if (!parsed.success) {
    return formatZodIssues('circuit', parsed.error.issues);
  }
  const circuit = parsed.data;
  const scope = `circuit '${circuit.id}'`;
  const errors: string[] = [];

  const deviceMap = new Map(devices.map((d) => [d.id, d]));
  const netMap = new Map<string, (typeof circuit.nets)[number]>();
  for (const net of circuit.nets) {
    if (netMap.has(net.id)) {
      errors.push(`${scope}: duplicate net id '${net.id}'.`);
    }
    netMap.set(net.id, net);
  }

  const subIds = new Set<string>();
  for (const sub of circuit.subCircuits) {
    if (subIds.has(sub.id)) {
      errors.push(`${scope}: duplicate sub-circuit id '${sub.id}'.`);
    }
    subIds.add(sub.id);
  }

  const nodeIds = new Set<string>();
  for (const node of circuit.nodes) {
    if (nodeIds.has(node.id)) {
      errors.push(`${scope}: duplicate node id '${node.id}'.`);
    }
    nodeIds.add(node.id);
    for (const netId of [...node.inputs, ...node.outputs, ...(node.causalInputs ?? [])]) {
      if (!netMap.has(netId)) {
        errors.push(`${scope} node '${node.id}': unknown net '${netId}'.`);
      }
    }
    if (node.subCircuitId && !subIds.has(node.subCircuitId)) {
      errors.push(
        `${scope} node '${node.id}': unknown subCircuitId '${node.subCircuitId}'.`,
      );
    }
  }

  for (const regId of circuit.registerIds) {
    if (!netMap.has(regId)) {
      errors.push(`${scope}: unknown register net '${regId}'.`);
    }
  }

  for (const ch of circuit.defaultTimingChannels) {
    if (!netMap.has(ch)) {
      errors.push(`${scope}: unknown defaultTimingChannel net '${ch}'.`);
    }
  }

  const slotIds = new Set<string>();
  for (const slot of circuit.slots) {
    if (slotIds.has(slot.id)) {
      errors.push(`${scope}: duplicate slot id '${slot.id}'.`);
    }
    slotIds.add(slot.id);
    if (!netMap.has(slot.netId)) {
      errors.push(`${scope} slot '${slot.id}': unknown net '${slot.netId}'.`);
    } else {
      const net = netMap.get(slot.netId);
      if (net && net.width !== slot.width) {
        errors.push(
          `${scope} slot '${slot.id}': width (${slot.width}) differs from net '${net.id}' width (${net.width}).`,
        );
      }
    }
    const defaultDev = deviceMap.get(slot.defaultDevice);
    if (!defaultDev) {
      errors.push(
        `${scope} slot '${slot.id}': unknown defaultDevice '${slot.defaultDevice}'.`,
      );
    } else {
      const fitError = checkDeviceFitsSlot(
        defaultDev,
        slot,
        `${scope} slot '${slot.id}'`,
      );
      if (fitError) errors.push(fitError);
    }
    if (!slot.allowedDevices.includes(slot.defaultDevice)) {
      errors.push(
        `${scope} slot '${slot.id}': defaultDevice '${slot.defaultDevice}' is missing from allowedDevices.`,
      );
    }
    for (const devId of slot.allowedDevices) {
      const dev = deviceMap.get(devId);
      if (!dev) {
        errors.push(`${scope} slot '${slot.id}': unknown allowedDevice '${devId}'.`);
        continue;
      }
      const fitError = checkDeviceFitsSlot(dev, slot, `${scope} slot '${slot.id}'`);
      if (fitError) errors.push(fitError);
    }
  }

  for (const sub of circuit.subCircuits) {
    const subScope = `${scope} subCircuit '${sub.id}'`;
    const subNetIds = new Set<string>();
    for (const net of sub.nets) {
      if (subNetIds.has(net.id)) {
        errors.push(`${subScope}: duplicate net id '${net.id}'.`);
      }
      subNetIds.add(net.id);
    }
    const subNodeIds = new Set<string>();
    for (const node of sub.nodes) {
      if (subNodeIds.has(node.id)) {
        errors.push(`${subScope}: duplicate node id '${node.id}'.`);
      }
      subNodeIds.add(node.id);
      for (const netId of [
        ...node.inputs,
        ...node.outputs,
        ...(node.causalInputs ?? []),
      ]) {
        if (!subNetIds.has(netId)) {
          errors.push(`${subScope} node '${node.id}': unknown net '${netId}'.`);
        }
      }
      if (node.subCircuitId && !subIds.has(node.subCircuitId)) {
        errors.push(
          `${subScope} node '${node.id}': unknown subCircuitId '${node.subCircuitId}'.`,
        );
      }
    }
    for (const nodeKey of Object.keys(sub.layout.nodes)) {
      if (!subNodeIds.has(nodeKey)) {
        errors.push(`${subScope} layout.nodes: unknown node '${nodeKey}'.`);
      }
    }
    for (const wire of sub.layout.wires) {
      if (!subNetIds.has(wire.netId)) {
        errors.push(`${subScope} layout.wires: unknown net '${wire.netId}'.`);
      }
    }
  }

  for (const [layoutName, layout] of [
    ['system', circuit.layouts.system],
    ['schematic', circuit.layouts.schematic],
  ] as const) {
    for (const [nodeKey, rect] of Object.entries(layout.nodes)) {
      if (nodeIds.has(nodeKey) || subIds.has(nodeKey)) continue;
      // Allow circuit-agnostic visual group frames that enclose >= 2 real node/sub-circuit rects.
      let containedCount = 0;
      for (const [otherKey, otherRect] of Object.entries(layout.nodes)) {
        if (otherKey === nodeKey) continue;
        if (!nodeIds.has(otherKey) && !subIds.has(otherKey)) continue;
        const inside =
          otherRect.x >= rect.x &&
          otherRect.y >= rect.y &&
          otherRect.x + otherRect.w <= rect.x + rect.w &&
          otherRect.y + otherRect.h <= rect.y + rect.h;
        if (inside) containedCount += 1;
      }
      if (containedCount < 2) {
        errors.push(`${scope} layouts.${layoutName}.nodes: unknown node '${nodeKey}'.`);
      }
    }
    for (const slotKey of Object.keys(layout.slots)) {
      if (!slotIds.has(slotKey)) {
        errors.push(`${scope} layouts.${layoutName}.slots: unknown slot '${slotKey}'.`);
      }
    }
    for (const wire of layout.wires) {
      if (!netMap.has(wire.netId)) {
        errors.push(`${scope} layouts.${layoutName}.wires: unknown net '${wire.netId}'.`);
      }
    }
  }

  const presetIds = new Set<string>();
  for (const preset of circuit.presets) {
    if (presetIds.has(preset.id)) {
      errors.push(`${scope}: duplicate preset id '${preset.id}'.`);
    }
    presetIds.add(preset.id);
    validatePresetMap(preset.inputs, netMap, `${scope} preset '${preset.id}'`, errors);
  }

  return errors;
}

/** Validates a walkthrough definition against registered circuits and devices. */
export function validateWalkthroughGraph(
  rawWalkthrough: unknown,
  circuits: readonly CircuitDataDef[],
  devices: readonly DeviceDef[],
): string[] {
  const parsed = WalkthroughDefSchema.safeParse(rawWalkthrough);
  if (!parsed.success) {
    return formatZodIssues('walkthrough', parsed.error.issues);
  }
  const wt = parsed.data;
  const scope = `walkthrough '${wt.id}'`;
  const errors: string[] = [];

  const circuit = circuits.find((c) => c.id === wt.circuitId);
  if (!circuit) {
    return [`${scope}: unknown circuitId '${wt.circuitId}'.`];
  }

  const netMap = new Map(circuit.nets.map((n) => [n.id, n]));
  const slotMap = new Map(circuit.slots.map((s) => [s.id, s]));
  const subIds = new Set(circuit.subCircuits.map((s) => s.id));
  const deviceMap = new Map(devices.map((d) => [d.id, d]));

  validatePresetMap(wt.preset, netMap, `${scope} preset`, errors);
  if (wt.baselinePreset) {
    validatePresetMap(wt.baselinePreset, netMap, `${scope} baselinePreset`, errors);
  }
  if (wt.slotDevices) {
    validateSlotDeviceMap(
      wt.slotDevices,
      slotMap,
      deviceMap,
      `${scope} slotDevices`,
      errors,
    );
  }

  const stepIds = new Set<string>();
  for (const step of wt.steps) {
    const stepScope = `${scope} step '${step.id}'`;
    if (stepIds.has(step.id)) {
      errors.push(`${stepScope}: duplicate step id.`);
    }
    stepIds.add(step.id);

    if (step.view === 'system' && step.zoomPath.length > 0) {
      errors.push(`${stepScope}: view 'system' must have empty zoomPath.`);
    }
    if (step.view === 'schematic') {
      if (step.zoomPath.length > 1) {
        errors.push(
          `${stepScope}: view 'schematic' zoomPath supports at most 1 sub-circuit ID.`,
        );
      }
      const target = step.zoomPath[0];
      if (target !== undefined && !subIds.has(target)) {
        errors.push(`${stepScope}: unknown schematic zoom target '${target}'.`);
      }
    }
    if (step.view === 'xray') {
      if (step.zoomPath.length > 1) {
        errors.push(
          `${stepScope}: view 'xray' zoomPath supports at most 1 CMOS gate ID.`,
        );
      }
      const gate = step.zoomPath[0];
      if (gate !== undefined && !CMOS_GATES.has(gate)) {
        errors.push(`${stepScope}: invalid xray gate '${gate}'.`);
      }
    }

    if (step.preset) {
      validatePresetMap(step.preset, netMap, `${stepScope} preset`, errors);
    }
    if (step.baselinePreset) {
      validatePresetMap(
        step.baselinePreset,
        netMap,
        `${stepScope} baselinePreset`,
        errors,
      );
    }
    if (step.slotDevices) {
      validateSlotDeviceMap(
        step.slotDevices,
        slotMap,
        deviceMap,
        `${stepScope} slotDevices`,
        errors,
      );
    }

    for (const netId of step.highlightNets ?? []) {
      if (!netMap.has(netId)) {
        errors.push(`${stepScope} highlightNets: unknown net '${netId}'.`);
      }
    }
    for (const netId of step.pinnedProbes ?? []) {
      if (!netMap.has(netId)) {
        errors.push(`${stepScope} pinnedProbes: unknown net '${netId}'.`);
      }
    }
    for (const netId of step.timingChannels ?? []) {
      if (!netMap.has(netId)) {
        errors.push(`${stepScope} timingChannels: unknown net '${netId}'.`);
      }
    }
    if (step.selectedCausalNet) {
      const [netId, bitStr] = step.selectedCausalNet.split(':');
      const net = netId ? netMap.get(netId) : undefined;
      if (!net) {
        errors.push(
          `${stepScope} selectedCausalNet: unknown net '${step.selectedCausalNet}'.`,
        );
      } else if (bitStr !== undefined) {
        if (!/^\d+$/.test(bitStr)) {
          errors.push(`${stepScope} selectedCausalNet: invalid bit index '${bitStr}'.`);
        } else {
          const bitIndex = Number(bitStr);
          if (bitIndex < 0 || bitIndex >= net.width) {
            errors.push(
              `${stepScope} selectedCausalNet: bit index ${bitIndex} out of range 0..${net.width - 1} for net '${net.id}'.`,
            );
          }
        }
      }
    }
    for (const [netId, expected] of Object.entries(step.expectedOutputs ?? {})) {
      const net = netMap.get(netId);
      if (!net) {
        errors.push(`${stepScope} expectedOutputs: unknown net '${netId}'.`);
      } else if (expected.length !== net.width) {
        errors.push(
          `${stepScope} expectedOutputs: net '${netId}' expected '${expected}' length ${expected.length} !== width ${net.width}.`,
        );
      }
    }
  }

  return errors;
}
