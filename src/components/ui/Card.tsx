import type * as React from 'react';

export type CardTone =
  | 'default'
  | 'earth'
  | 'emerald'
  | 'amber'
  | 'danger'
  | 'sky';

export interface CardProps {
  children: React.ReactNode;
  className?: string;
  tone?: CardTone;
  as?: 'section' | 'div' | 'article';
  ariaLabelledBy?: string;
}

const TONE_CLASSES: Record<CardTone, string> = {
  default: 'border-stone-200/90 bg-white text-slate-900',
  earth: 'border-amber-900/20 bg-[#fcfaf4] text-stone-900',
  emerald: 'border-emerald-200 bg-emerald-50/75 text-emerald-950',
  amber: 'border-amber-300 bg-amber-50/85 text-amber-950',
  danger: 'border-red-300 bg-red-50/85 text-red-950',
  sky: 'border-sky-200 bg-sky-50/75 text-sky-950',
};

export function Card({
  children,
  className = '',
  tone = 'default',
  as = 'section',
  ariaLabelledBy,
}: CardProps): React.JSX.Element {
  const Component = as;
  return (
    <Component
      aria-labelledby={ariaLabelledBy}
      className={`km-card rounded-2xl border p-4 shadow-xs transition-all duration-200 sm:p-5 ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </Component>
  );
}

export default Card;
