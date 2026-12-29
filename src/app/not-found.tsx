import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg p-6 text-center text-text-primary">
      <h1 className="text-xl font-semibold">Circuit not found</h1>
      <p className="max-w-sm text-sm text-text-muted">
        That route does not match any registered circuit in L1.
      </p>
      <Link
        href="/"
        className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border-strong bg-surface px-4 text-sm font-medium text-text-primary hover:bg-well"
      >
        Back to Home
      </Link>
    </main>
  );
}
