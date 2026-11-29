import type * as React from 'react';
import { CloudRain } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ConfidenceLevel } from '../../types/contract';
import { Badge } from './Badge';

export interface RainBarProps {
  rainProbPct: number;
  rainMm: number;
  confidence: ConfidenceLevel;
  label?: string;
  highContrast?: boolean;
}

export function RainBar({
  rainProbPct,
  rainMm,
  confidence,
  label,
  highContrast = false,
}: RainBarProps): React.JSX.Element {
  const { t } = useTranslation();
  const pct = Math.max(0, Math.min(100, Math.round(rainProbPct)));
  const mm = Math.max(0, Math.round(rainMm * 10) / 10);

  const badgeVariant =
    confidence === 'high'
      ? 'emerald'
      : confidence === 'low'
        ? 'danger'
        : 'amber';

  return (
    <div
      className={
        highContrast
          ? 'rounded-xl border-2 border-black bg-white p-3 text-black'
          : 'rounded-xl border border-sky-200 bg-sky-50/75 p-3 text-slate-900'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold">
          <CloudRain className="h-4 w-4 shrink-0 text-sky-700" aria-hidden={true} />
          <span>{label || t('weather.rain_prob')}</span>
          <span className="text-sky-900">
            {pct}% · {mm} mm
          </span>
        </div>
        <Badge variant={badgeVariant}>
          {t('common.confidence')}: {t(`common.confidence_${confidence}`)}
        </Badge>
      </div>

      <div
        role="progressbar"
        aria-label={label || t('weather.rain_prob')}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className={
          highContrast
            ? 'mt-2 h-3 w-full overflow-hidden rounded-full border-2 border-black bg-white'
            : 'mt-2 h-3 w-full overflow-hidden rounded-full bg-sky-200/70'
        }
      >
        <div
          className={
            highContrast
              ? 'h-full bg-black transition-all duration-300'
              : 'h-full rounded-full bg-sky-700 transition-all duration-300'
          }
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default RainBar;
