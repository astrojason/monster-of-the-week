"use client";

import { Search } from "lucide-react";

/** A search box with a leading magnifier icon. */
export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <div className="relative">
      <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="w-full bg-background border border-border rounded pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-accent"
      />
    </div>
  );
}
