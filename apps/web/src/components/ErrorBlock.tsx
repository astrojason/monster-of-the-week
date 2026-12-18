export function ErrorBlock({ error, className = "" }: { error: string; className?: string }) {
  if (!error) return null;
  return (
    <pre
      role="alert"
      className={`text-danger text-xs bg-surface border border-border rounded p-3 text-left whitespace-pre-wrap break-words select-all ${className}`}
    >
      {error}
    </pre>
  );
}
