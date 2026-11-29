import type {
  CalendarOverrideRecord,
  CropReminder,
  CropStageTemplate,
  LanguageCode,
} from '../types/contract';

export type StageStatus = 'completed' | 'active' | 'upcoming';

export interface ComputedCropStage extends CropStageTemplate {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: StageStatus;
  daysAfterSowing: number;
  isOverridden: boolean;
}

interface IsoDateParts {
  year: number;
  month: number;
  day: number;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const DATE_LOCALES: Record<LanguageCode, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

function parseIsoDateParts(dateStr: string): IsoDateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToIsoDate(dateStr: string, days: number): string {
  const parts = parseIsoDateParts(dateStr) ??
    parseIsoDateParts(getTodayIsoDate()) ?? { year: 2026, month: 1, day: 1 };
  const target = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  const year = target.getUTCFullYear();
  const month = String(target.getUTCMonth() + 1).padStart(2, '0');
  const day = String(target.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function computeRawDaysAfterSowing(sowingDate: string, referenceDate?: string): number {
  const sowParts = parseIsoDateParts(sowingDate);
  const refParts = parseIsoDateParts(referenceDate ?? getTodayIsoDate());
  if (!sowParts || !refParts) return 0;
  const sowMs = Date.UTC(sowParts.year, sowParts.month - 1, sowParts.day);
  const refMs = Date.UTC(refParts.year, refParts.month - 1, refParts.day);
  return Math.floor((refMs - sowMs) / MS_PER_DAY);
}

export function getDaysAfterSowing(sowingDate: string, referenceDate?: string): number {
  return Math.max(0, computeRawDaysAfterSowing(sowingDate, referenceDate));
}

export function formatCalendarDate(isoDate: string, language: LanguageCode): string {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return isoDate;
  const utcDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  try {
    return new Intl.DateTimeFormat(DATE_LOCALES[language] ?? 'en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(utcDate);
  } catch {
    return isoDate;
  }
}

export function isNotificationSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    typeof window.Notification === 'function'
  );
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationSupported()) {
    return 'unsupported';
  }
  try {
    const result = await Promise.resolve(window.Notification.requestPermission());
    return result;
  } catch {
    return window.Notification.permission ?? 'denied';
  }
}

export function sendLocalNotification(title: string, body: string): boolean {
  if (!isNotificationSupported()) {
    return false;
  }
  if (window.Notification.permission !== 'granted') {
    return false;
  }
  const tag = `kisanmitra-${title.slice(0, 32)}`;
  try {
    new window.Notification(title, {
      body,
      icon: '/icons/icon-192.svg',
      tag,
    });
    return true;
  } catch {
    // Some mobile browsers require ServiceWorkerRegistration.showNotification()
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker
        .getRegistration()
        .then((registration) => {
          if (registration) {
            return registration.showNotification(title, {
              body,
              icon: '/icons/icon-192.svg',
              tag,
            });
          }
          return undefined;
        })
        .catch(() => undefined);
    }
    return false;
  }
}

export function computeStageDates(
  sowingDate: string,
  stages: CropStageTemplate[],
  overrides?: CalendarOverrideRecord | null,
  referenceDate?: string
): ComputedCropStage[] {
  const safeSowingDate = parseIsoDateParts(sowingDate) ? sowingDate : getTodayIsoDate();
  const rawDas = computeRawDaysAfterSowing(safeSowingDate, referenceDate);
  const clampedDas = Math.max(0, rawDas);

  return stages.map((stage) => {
    const override = overrides?.stages?.[stage.id];
    const startDay =
      override && typeof override.startDayAfterSowing === 'number' && Number.isFinite(override.startDayAfterSowing)
        ? Math.max(0, Math.round(override.startDayAfterSowing))
        : stage.startDayAfterSowing;
    const endDay =
      override && typeof override.endDayAfterSowing === 'number' && Number.isFinite(override.endDayAfterSowing)
        ? Math.max(startDay, Math.round(override.endDayAfterSowing))
        : Math.max(startDay, stage.endDayAfterSowing);

    const startDate = addDaysToIsoDate(safeSowingDate, startDay);
    const endDate = addDaysToIsoDate(safeSowingDate, endDay);

    let status: StageStatus;
    if (rawDas > endDay) {
      status = 'completed';
    } else if (rawDas >= startDay && rawDas <= endDay) {
      status = 'active';
    } else {
      status = 'upcoming';
    }

    const isOverridden =
      startDay !== stage.startDayAfterSowing || endDay !== stage.endDayAfterSowing;

    return {
      ...stage,
      startDayAfterSowing: startDay,
      endDayAfterSowing: endDay,
      startDate,
      endDate,
      status,
      daysAfterSowing: clampedDas,
      isOverridden,
    };
  });
}

export function checkDueReminders(
  reminders: CropReminder[],
  referenceDate?: string
): CropReminder[] {
  const today =
    referenceDate && parseIsoDateParts(referenceDate) ? referenceDate : getTodayIsoDate();

  return reminders
    .filter(
      (reminder) =>
        reminder.enabled &&
        !reminder.dismissed &&
        Boolean(parseIsoDateParts(reminder.dueDate)) &&
        reminder.dueDate <= today
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
