import React from 'react';

interface Fact {
  label: string;
  hint?: string;
  value: React.ReactNode;
}

/** Names with their values, one per line. */
export const FactList: React.FC<{ facts: Fact[] }> = ({ facts }) => (
  <dl>
    {facts.map(({ label, hint, value }) => (
      <div key={label} className="flex min-h-12 items-center justify-between gap-4 border-t border-ui-line py-2 text-[15px]">
        <dt className="text-ui-muted">
          {label}
          {hint && <span className="block text-[13px]">{hint}</span>}
        </dt>
        <dd className="font-ui-semibold text-end wrap-anywhere">
          <bdi>{value}</bdi>
        </dd>
      </div>
    ))}
  </dl>
);
