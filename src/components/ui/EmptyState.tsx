import type * as React from 'react';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}: EmptyStateProps): React.JSX.Element {
  return (
    <div
      className={`km-card flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-[#fcfaf4] px-5 py-8 text-center ${className}`}
    >
      {icon && (
        <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800">
          {icon}
        </div>
      )}
      <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
        {title}
      </h2>
      <p className="km-text-muted mt-1.5 max-w-md text-sm text-slate-700">
        {description}
      </p>
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export default EmptyState;
