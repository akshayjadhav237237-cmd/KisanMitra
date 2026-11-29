import type * as React from 'react';
import { useTranslation } from 'react-i18next';

export interface SoilGaugeProps {
  topValue: number;
  rootValue: number;
  category: 'dry' | 'moderate' | 'wet';
  trend: 'drying' | 'stable' | 'wetting';
  highContrast?: boolean;
}

function clampPct(val: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num * 100)));
}

export function SoilGauge({
  topValue,
  rootValue,
  category,
  trend,
  highContrast = false,
}: SoilGaugeProps): React.JSX.Element {
  const { t } = useTranslation();
  const topPct = clampPct(topValue);
  const rootPct = clampPct(rootValue);

  return (
    <div
      className={
        highContrast
          ? 'rounded-xl border-2 border-black bg-white p-3 text-black'
          : 'rounded-xl border border-amber-900/15 bg-[#fcfaf4] p-3 text-stone-900'
      }
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span>
          {t(`soil.category_${category}`)} · {t(`soil.trend_${trend}`)}
        </span>
        <span className="text-stone-700">
          {t('soil.surface_wetness')}: {topValue.toFixed(2)} |{' '}
          {t('soil.root_wetness')}: {rootValue.toFixed(2)}
        </span>
      </div>

      {/* 3-zone wetness meter (0-35% dry, 35-65% moderate, 65-100% wet) */}
      <div
        role="progressbar"
        aria-label={t('soil.root_wetness')}
        aria-valuenow={rootPct}
        aria-valuemin={0}
        aria-valuemax={100}
        className={
          highContrast
            ? 'relative h-4 w-full overflow-hidden rounded-full border-2 border-black bg-white'
            : 'relative flex h-4 w-full overflow-hidden rounded-full border border-stone-300'
        }
      >
        {!highContrast && (
          <>
            <div className="h-full w-[35%] bg-amber-300/80" />
            <div className="h-full w-[30%] bg-emerald-300/80" />
            <div className="h-full w-[35%] bg-sky-300/85" />
          </>
        )}
        {highContrast && (
          <div
            className="h-full bg-black"
            style={{ width: `${rootPct}%` }}
          />
        )}

        {/* Root-zone marker */}
        <span
          title={`${t('soil.root_wetness')}: ${rootPct}%`}
          className="absolute top-0 bottom-0 w-1.5 -translate-x-1/2 bg-emerald-950 ring-2 ring-white"
          style={{ left: `${rootPct}%` }}
        />
        {/* Surface marker */}
        <span
          title={`${t('soil.surface_wetness')}: ${topPct}%`}
          className="absolute top-0.5 bottom-0.5 w-1 -translate-x-1/2 rounded-full bg-amber-900 ring-1 ring-white"
          style={{ left: `${topPct}%` }}
        />
      </div>

      <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold text-stone-700">
        <span>{t('soil.category_dry')} (&lt;0.35)</span>
        <span>{t('soil.category_moderate')} (0.35–0.65)</span>
        <span>{t('soil.category_wet')} (&gt;0.65)</span>
      </div>
    </div>
  );
}

export default SoilGauge;
