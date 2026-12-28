import { DEVICES, listCircuitDefs, WALKTHROUGHS } from '../src/content/registry';
import {
  validateCircuitGraph,
  validateDeviceCatalog,
  validateWalkthroughGraph,
} from '../src/content/schema';

function main(): void {
  const errors: string[] = [];

  errors.push(...validateDeviceCatalog(DEVICES));

  const circuits = listCircuitDefs();
  if (circuits.length === 0) {
    errors.push('circuits: expected at least 1 registered circuit.');
  }
  for (const circuit of circuits) {
    errors.push(...validateCircuitGraph(circuit, DEVICES));
  }

  for (const walkthrough of WALKTHROUGHS) {
    errors.push(...validateWalkthroughGraph(walkthrough, circuits, DEVICES));
  }

  if (errors.length > 0) {
    console.error(`Content validation failed with ${errors.length} error(s):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `Content valid: ${DEVICES.length} devices, ${circuits.length} circuit(s), ${WALKTHROUGHS.length} walkthroughs.`,
  );
}

main();
