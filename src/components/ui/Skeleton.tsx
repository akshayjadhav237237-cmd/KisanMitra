import type * as React from 'react';

export interface SkeletonProps {
  className?: string;
  lines?: number;
}

export function Skeleton({
  className = '',
  lines = 3,
}: SkeletonProps): React.JSX.Element {
  const safeLines = Math.max(1, Math.min(8, lines));
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading content"
      className={`space-y-2.5 ${className}`}
    >
      {Array.from({ length: safeLines }).map((_, index) => {
        const widthClass =
          index === 0
            ? 'w-2/3 h-5'
            : index === safeLines - 1
              ? 'w-4/5 h-4'
              : 'w-full h-4';
        return (
          <div
            key={index}
            className={`km-skeleton rounded-lg bg-stone-200/80 ${widthClass}`}
          />
        );
      })}
    </div>
  );
}

export default Skeleton;
