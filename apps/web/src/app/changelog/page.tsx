'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { ErrorToast } from '@/components/ErrorToast';
import { errorMessage } from '@/lib/errors';
import { STRIPE } from '@/lib/styles';

type ChangelogData = {
  version: string;
  entries: { hash: string; message: string; date: string }[];
};

export default function ChangelogPage() {
  const [data, setData] = useState<ChangelogData | null>(null);

  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/changelog')
      .then(async (r) => {
        if (!r.ok) throw new Error(`GET /api/changelog failed: ${r.status} ${await r.text()}`);
        setData(await r.json());
      })
      .catch((err) => setError(errorMessage(err)));
  }, []);

  if (error) {
    return (
      <div className="p-6 text-muted">
        Could not load the changelog.
        <ErrorToast error={error} />
      </div>
    );
  }

  if (!data) {
    return (
      <div role="status" className="flex items-center justify-center gap-2 min-h-[60vh] text-muted">
        <Loader2 className="w-6 h-6 animate-spin text-accent" /> Loading…
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-8">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/" className="text-muted hover:text-foreground text-sm transition-colors">
          ← Back
        </Link>
        <h1 className="text-2xl font-bold text-foreground">
          Changelog <span className="text-accent font-mono text-lg">v{data.version}</span>
        </h1>
      </div>
      <ul>
        {data.entries.map(e => (
          <li key={e.hash} className={`flex items-baseline gap-3 px-2 py-2 text-sm ${STRIPE}`}>
            <span className="text-muted font-mono text-xs w-24 shrink-0">{e.date}</span>
            <code className="text-accent font-mono text-xs shrink-0">{e.hash}</code>
            <span className="text-foreground">{e.message}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
