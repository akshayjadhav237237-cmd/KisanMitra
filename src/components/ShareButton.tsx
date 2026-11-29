import { useEffect, useState } from 'react';
import type * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, MessageCircle, Share2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { LanguageCode } from '../types/contract';

export interface ShareButtonProps {
  title: string;
  summaryText: string;
}

interface ShareCopy {
  shareDevice: string;
  copySummary: string;
  copied: string;
  shared: string;
  whatsapp: string;
  whatsappAria: string;
  copyFailed: string;
}

const SHARE_COPY: Record<LanguageCode, ShareCopy> = {
  en: {
    shareDevice: 'Share',
    copySummary: 'Copy Text',
    copied: 'Copied',
    shared: 'Shared',
    whatsapp: 'WhatsApp',
    whatsappAria: 'Share summary on WhatsApp',
    copyFailed: 'Could not copy automatically. Please use WhatsApp or select text manually.',
  },
  hi: {
    shareDevice: 'साझा करें',
    copySummary: 'कॉपी करें',
    copied: 'कॉपी हुआ',
    shared: 'साझा किया',
    whatsapp: 'व्हाट्सऐप',
    whatsappAria: 'व्हाट्सऐप पर सारांश साझा करें',
    copyFailed: 'स्वतः कॉपी नहीं हो सका। कृपया व्हाट्सऐप बटन उपयोग करें।',
  },
  mr: {
    shareDevice: 'शेअर करा',
    copySummary: 'कॉपी करा',
    copied: 'कॉपी झाले',
    shared: 'शेअर केले',
    whatsapp: 'व्हॉट्सअॅप',
    whatsappAria: 'व्हॉट्सअॅपवर सारांश शेअर करा',
    copyFailed: 'आपोआप कॉपी झाले नाही. कृपया व्हॉट्सअॅप बटण वापरा.',
  },
};

async function copyTextFallback(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy fallback
    }
  }

  if (typeof document === 'undefined') {
    return false;
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function buildShareBody(title: string, summaryText: string): string {
  const cleanTitle = title.trim();
  const cleanSummary = summaryText.trim();
  if (!cleanTitle) return cleanSummary;
  if (!cleanSummary) return cleanTitle;
  if (cleanSummary.startsWith(cleanTitle)) return cleanSummary;
  return `${cleanTitle}\n\n${cleanSummary}`;
}

export function ShareButton({ title, summaryText }: ShareButtonProps): React.JSX.Element {
  const { t } = useTranslation();
  const { language, a11y } = useApp();
  const lang: LanguageCode = language === 'hi' || language === 'mr' ? language : 'en';
  const copy = SHARE_COPY[lang];

  const [status, setStatus] = useState<'idle' | 'shared' | 'copied' | 'error'>('idle');

  const supportsWebShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const fullText = buildShareBody(title, summaryText);
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(fullText)}`;

  useEffect(() => {
    if (status === 'idle') return undefined;
    const timer = window.setTimeout(() => setStatus('idle'), 2600);
    return () => window.clearTimeout(timer);
  }, [status]);

  const handlePrimaryShare = async (): Promise<void> => {
    if (supportsWebShare) {
      try {
        await navigator.share({
          title: title.trim() || t('common.app_name', { defaultValue: 'KisanMitra' }),
          text: fullText,
        });
        setStatus('shared');
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        // Fallback to clipboard copy if Web Share fails
      }
    }

    const ok = await copyTextFallback(fullText);
    setStatus(ok ? 'copied' : 'error');
  };

  const primaryBtnClass = a11y.highContrast
    ? 'touch-target inline-flex items-center justify-center gap-2 rounded-xl border-2 border-black bg-white px-4 py-2.5 text-sm font-bold text-black hover:bg-slate-100 cursor-pointer'
    : 'touch-target inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-xs transition-colors hover:border-emerald-600 hover:bg-emerald-50 cursor-pointer';

  const whatsappBtnClass = a11y.highContrast
    ? 'touch-target inline-flex items-center justify-center gap-2 rounded-xl border-2 border-black bg-black px-4 py-2.5 text-sm font-bold text-yellow-300'
    : 'touch-target inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-800 bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800';

  const primaryLabel =
    status === 'copied'
      ? copy.copied
      : status === 'shared'
        ? copy.shared
        : supportsWebShare
          ? copy.shareDevice
          : copy.copySummary;

  return (
    <div className="flex flex-col gap-1.5">
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label={t('saved.share_whatsapp', { defaultValue: 'Share via WhatsApp / Device' })}
      >
        <button
          type="button"
          onClick={() => {
            void handlePrimaryShare();
          }}
          className={primaryBtnClass}
          aria-label={`${primaryLabel}: ${title}`}
        >
          {status === 'copied' || status === 'shared' ? (
            <Check className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          ) : supportsWebShare ? (
            <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{primaryLabel}</span>
        </button>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${copy.whatsappAria}: ${title}`}
          className={whatsappBtnClass}
        >
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.whatsapp}</span>
        </a>
      </div>

      {status === 'error' && (
        <p role="alert" className="text-xs font-medium text-red-700">
          {copy.copyFailed}
        </p>
      )}
    </div>
  );
}

export default ShareButton;
