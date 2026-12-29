import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getCircuitDef, listWalkthroughsForCircuit } from '@/content/registry';
import { ThemeToggle } from '@/components/layout';

const FEATURED_CIRCUIT_ID = 'alu-4bit-datapath';

function CircuitPreview() {
  return (
    <svg
      viewBox="0 0 220 100"
      aria-hidden="true"
      className="h-auto w-full max-w-[220px] shrink-0 select-none"
    >
      <rect
        x="1"
        y="1"
        width="218"
        height="98"
        rx="10"
        fill="var(--well)"
        stroke="var(--border-subtle)"
        strokeWidth="1"
      />
      {/* Orthogonal signal paths */}
      <polyline
        points="48,34 86,34"
        fill="none"
        stroke="var(--sig-1)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <polyline
        points="48,66 86,66"
        fill="none"
        stroke="var(--sig-0)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <line
        x1="138"
        y1="50"
        x2="172"
        y2="50"
        stroke="var(--sig-1)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Pulse bead */}
      <circle cx="155" cy="50" r="3.5" fill="var(--sig-pulse)" />
      {/* Input block */}
      <rect
        x="18"
        y="24"
        width="30"
        height="20"
        rx="4"
        fill="var(--surface)"
        stroke="var(--border-strong)"
        strokeWidth="1"
      />
      <rect
        x="18"
        y="56"
        width="30"
        height="20"
        rx="4"
        fill="var(--surface)"
        stroke="var(--border-strong)"
        strokeWidth="1"
      />
      {/* ALU core block */}
      <rect
        x="86"
        y="22"
        width="52"
        height="56"
        rx="6"
        fill="var(--surface)"
        stroke="var(--accent)"
        strokeWidth="1.5"
      />
      <circle cx="94" cy="30" r="2" fill="var(--text-muted)" />
      <text
        x="112"
        y="54"
        textAnchor="middle"
        fontSize="11"
        fontFamily="var(--font-mono)"
        fontWeight="600"
        fill="var(--text-primary)"
      >
        ALU
      </text>
      {/* Output block */}
      <rect
        x="172"
        y="34"
        width="30"
        height="32"
        rx="4"
        fill="var(--surface)"
        stroke="var(--border-strong)"
        strokeWidth="1"
      />
      <circle cx="187" cy="50" r="3" fill="var(--sig-1)" />
    </svg>
  );
}

export default function HomePage() {
  const circuit = getCircuitDef(FEATURED_CIRCUIT_ID);
  if (!circuit) {
    throw new Error(`Missing required starter circuit '${FEATURED_CIRCUIT_ID}'.`);
  }
  const walkthroughs = listWalkthroughsForCircuit(circuit.id);

  return (
    <div className="min-h-dvh w-full bg-bg text-text-primary">
      <header className="mx-auto flex max-w-2xl items-center justify-end px-6 pt-4">
        <ThemeToggle />
      </header>

      <main className="mx-auto flex max-w-2xl flex-col px-6 pt-6 pb-16 sm:pt-10">
        <section aria-labelledby="home-title" className="flex flex-col gap-2">
          <h1
            id="home-title"
            className="text-4xl font-semibold tracking-tight text-text-primary"
          >
            L1
          </h1>
          <p className="max-w-lg text-sm leading-relaxed text-text-muted">
            Interactive signal-flow visualizer for learning VLSI — from system blocks to
            CMOS transistors.
          </p>
        </section>

        <section aria-label="Featured circuit" className="mt-8">
          <article
            data-testid={`home-circuit-card-${circuit.id}`}
            className="flex flex-col gap-5 rounded-[12px] border border-border-subtle bg-surface p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
              <CircuitPreview />
              <div className="flex flex-col gap-1.5">
                <h2 className="text-base font-semibold tracking-tight text-text-primary">
                  {circuit.name}
                </h2>
                <p className="text-xs text-text-muted">System · Schematic · CMOS X-Ray</p>
                <div className="pt-2">
                  <Link
                    href={`/circuits/${circuit.id}`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-accent bg-accent px-4 text-sm font-medium text-surface transition-opacity duration-150 ease-out hover:opacity-90"
                  >
                    <span>Open Circuit</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </article>
        </section>

        <section aria-labelledby="walkthroughs-heading" className="mt-10">
          <h2
            id="walkthroughs-heading"
            className="text-xs font-medium tracking-wider text-text-muted uppercase"
          >
            Guided Walkthroughs
          </h2>
          <ol className="mt-3 divide-y divide-border-subtle border-y border-border-subtle">
            {walkthroughs.map((wt, index) => {
              const num = String(index + 1).padStart(2, '0');
              return (
                <li key={wt.id}>
                  <Link
                    href={`/circuits/${circuit.id}?wt=${wt.id}`}
                    data-testid={`home-walkthrough-link-${wt.id}`}
                    className="group flex min-h-[56px] items-start justify-between gap-4 py-3.5 transition-colors duration-150 ease-out hover:text-accent"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span className="mt-0.5 shrink-0 font-mono text-xs text-text-muted l1-tabular">
                        {num}
                      </span>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-sm font-medium text-text-primary transition-colors duration-150 ease-out group-hover:text-accent">
                          {wt.title}
                        </span>
                        <span className="text-xs leading-relaxed text-text-muted">
                          {wt.goal}
                        </span>
                      </div>
                    </div>
                    <ArrowRight
                      aria-hidden="true"
                      className="mt-1 h-4 w-4 shrink-0 text-text-muted transition-colors duration-150 ease-out group-hover:text-accent"
                    />
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      </main>
    </div>
  );
}
