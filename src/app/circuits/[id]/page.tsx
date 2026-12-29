import { notFound } from 'next/navigation';
import { getCircuitDef, listCircuitDefs } from '@/content/registry';
import { WorkspaceShell } from '@/components/workspace/WorkspaceShell';

export function generateStaticParams() {
  return listCircuitDefs().map((circuit) => ({ id: circuit.id }));
}

export default async function CircuitWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const circuit = getCircuitDef(id);
  if (!circuit) {
    notFound();
  }
  return <WorkspaceShell circuit={circuit} />;
}
