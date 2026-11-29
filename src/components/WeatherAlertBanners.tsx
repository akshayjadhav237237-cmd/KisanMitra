import type * as React from 'react';
import { CloudRain, Flame } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { WeatherResponse } from '../types/contract';

export interface WeatherAlertBannersProps {
  weather: WeatherResponse | null;
  highContrast?: boolean;
}

export function WeatherAlertBanners({
  weather,
  highContrast = false,
}: WeatherAlertBannersProps): React.JSX.Element | null {
  const { t } = useTranslation();
  if (!weather || !Array.isArray(weather.days) || weather.days.length === 0) {
    return null;
  }

  const next72 = weather.days.slice(0, 3);
  let maxRainMm = 0;
  let rainDate = '';
  let maxTempC = -Infinity;
  let heatDate = '';

  for (const day of next72) {
    if (day.rainMm > maxRainMm) {
      maxRainMm = day.rainMm;
      rainDate = day.date;
    }
    if (day.tempMaxC > maxTempC) {
      maxTempC = day.tempMaxC;
      heatDate = day.date;
    }
  }

  const heavyRainAlert = maxRainMm >= 20 || weather.summary?.heavyRainRisk === true;
  const heavyRainSevere = maxRainMm >= 35;
  const heatAlert = Number.isFinite(maxTempC) && maxTempC >= 40;

  if (!heavyRainAlert && !heatAlert) {
    return null;
  }

  return (
    <div className="space-y-2" role="region" aria-label="Weather alerts">
      {heavyRainAlert && (
        <div
          role="alert"
          className={
            highContrast
              ? 'flex items-start gap-2.5 rounded-2xl border-2 border-black bg-yellow-300 p-3.5 text-sm font-extrabold text-black'
              : heavyRainSevere
                ? 'flex items-start gap-2.5 rounded-2xl border border-red-300 bg-red-50 p-3.5 text-sm font-bold text-red-950'
                : 'flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-sm font-bold text-amber-950'
          }
        >
          <CloudRain className="mt-0.5 h-5 w-5 shrink-0" aria-hidden={true} />
          <div>
            <p className="font-extrabold">{t('advisory.heavy_rain_banner')}</p>
            <p className="mt-0.5 text-xs font-semibold">
              {Math.round(maxRainMm * 10) / 10} mm · {rainDate || weather.dataDateRange.start} ·{' '}
              {weather.source}
            </p>
          </div>
        </div>
      )}

      {heatAlert && (
        <div
          role="alert"
          className={
            highContrast
              ? 'flex items-start gap-2.5 rounded-2xl border-2 border-black bg-yellow-300 p-3.5 text-sm font-extrabold text-black'
              : 'flex items-start gap-2.5 rounded-2xl border border-orange-300 bg-orange-50 p-3.5 text-sm font-bold text-orange-950'
          }
        >
          <Flame className="mt-0.5 h-5 w-5 shrink-0" aria-hidden={true} />
          <div>
            <p className="font-extrabold">{t('advisory.heat_alert_banner')}</p>
            <p className="mt-0.5 text-xs font-semibold">
              {Math.round(maxTempC * 10) / 10}°C · {heatDate || weather.dataDateRange.start} ·{' '}
              {weather.source}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default WeatherAlertBanners;
