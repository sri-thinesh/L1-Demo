import { vectorsEqual } from '../core/logic3';
import type { NetSnapshot } from '../core/types';

/** Returns set of net IDs whose settled BitVector differs between two snapshots. */
export function computeSettledDiff(
  prevSettled: NetSnapshot,
  nextSettled: NetSnapshot,
): ReadonlySet<string> {
  const changed = new Set<string>();
  const allKeys = new Set<string>([
    ...Object.keys(prevSettled),
    ...Object.keys(nextSettled),
  ]);
  for (const key of allKeys) {
    const prev = prevSettled[key];
    const next = nextSettled[key];
    if (!prev || !next || !vectorsEqual(prev, next)) {
      changed.add(key);
    }
  }
  return changed;
}
