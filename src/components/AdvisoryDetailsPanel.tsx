import type * as React from 'react';
import { useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Database,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AdvisoryResponse } from '../types/contract';
import { Badge, Card } from './ui';

export interface AdvisoryDetailsPanelProps {
  advisory: AdvisoryResponse;
  doneActionIds: string[];
  onToggleAction: (actionId: string) => void;
  highContrast?: boolean;
}

function urgencyBadgeVariant(urgency: 'high' | 'medium' | 'low'): 'danger' | 'amber' | 'emerald' {
  if (urgency === 'high') return 'danger';
  if (urgency === 'medium') return 'amber';
  return 'emerald';
}

export function AdvisoryDetailsPanel({
  advisory,
  doneActionIds,
  onToggleAction,
  highContrast = false,
}: AdvisoryDetailsPanelProps): React.JSX.Element {
  const { t } = useTranslation();
  const [windowTab, setWindowTab] = useState<'today' | 'week'>('today');
  const [expandedEvidenceIds, setExpandedEvidenceIds] = useState<string[]>([]);

  const toggleEvidence = (id: string) => {
    setExpandedEvidenceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <Card ariaLabelledBy="actions-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="actions-heading" className="text-lg font-extrabold">
          {t('advisory.actions_title')}
        </h2>

        {/* Today / This Week Toggle */}
        {advisory.weeklyOutlook && (
          <div
            role="tablist"
            aria-label="Advisory timeframe"
            className={
              highContrast
                ? 'inline-flex rounded-xl border-2 border-black bg-white p-1'
                : 'inline-flex rounded-xl border border-stone-300 bg-[#f6f4ee] p-1'
            }
          >
            <button
              type="button"
              role="tab"
              aria-selected={windowTab === 'today'}
              onClick={() => setWindowTab('today')}
              className={`min-h-[48px] cursor-pointer rounded-lg px-3.5 py-2 text-xs font-extrabold transition-colors ${
                windowTab === 'today'
                  ? highContrast
                    ? 'bg-black text-yellow-300'
                    : 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-800 hover:bg-stone-200/70'
              }`}
            >
              {t('advisory.today_tab')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={windowTab === 'week'}
              onClick={() => setWindowTab('week')}
              className={`min-h-[48px] cursor-pointer rounded-lg px-3.5 py-2 text-xs font-extrabold transition-colors ${
                windowTab === 'week'
                  ? highContrast
                    ? 'bg-black text-yellow-300'
                    : 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-800 hover:bg-stone-200/70'
              }`}
            >
              {t('advisory.week_tab')}
            </button>
          </div>
        )}
      </div>

      {windowTab === 'week' && advisory.weeklyOutlook ? (
        <div className="mt-3 space-y-3 rounded-xl border border-stone-200 bg-[#fcfaf4] p-3.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-amber-950">
            <CalendarDays className="h-4 w-4 shrink-0" aria-hidden={true} />
            <span>{advisory.weeklyOutlook.windowLabel}</span>
          </div>
          <p className="text-sm font-bold text-slate-900">
            {advisory.weeklyOutlook.summary}
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-stone-200 bg-white p-3 text-xs">
              <div className="font-extrabold text-emerald-950">
                {t('advisory.irrigation_label')}
              </div>
              <p className="mt-1 text-slate-800">
                {advisory.weeklyOutlook.irrigationNote}
              </p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-3 text-xs">
              <div className="font-extrabold text-emerald-950">
                {t('advisory.spray_label')}
              </div>
              <p className="mt-1 text-slate-800">
                {advisory.weeklyOutlook.sprayNote}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {advisory.actions.map((action) => {
            const isDone = doneActionIds.includes(action.id);
            const isEvidenceOpen = expandedEvidenceIds.includes(action.id);
            const hasEvidence =
              Array.isArray(action.evidence) && action.evidence.length > 0;

            return (
              <li
                key={action.id}
                className={
                  highContrast
                    ? 'rounded-xl border-2 border-black bg-white p-3.5'
                    : isDone
                      ? 'rounded-xl border border-emerald-300 bg-emerald-50/75 p-3.5 transition-colors'
                      : 'rounded-xl border border-stone-200 bg-[#fcfaf4] p-3.5 transition-colors'
                }
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-extrabold">{action.title}</span>
                      <Badge variant={urgencyBadgeVariant(action.urgency)}>
                        {action.urgency.toUpperCase()}
                      </Badge>
                    </div>
                    <p className="text-sm text-slate-800">{action.detail}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleAction(action.id)}
                    aria-pressed={isDone}
                    className={
                      isDone
                        ? 'touch-target inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 py-2.5 text-xs font-bold text-white shadow-xs'
                        : 'touch-target inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border-2 border-emerald-800 bg-white px-3.5 py-2.5 text-xs font-bold text-emerald-950 hover:bg-emerald-50'
                    }
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4" aria-hidden={true} />
                    ) : (
                      <Circle className="h-4 w-4" aria-hidden={true} />
                    )}
                    <span>{isDone ? t('common.marked_done') : t('common.mark_done')}</span>
                  </button>
                </div>

                {/* Expandable "Why this advice" data evidence per action */}
                {hasEvidence && (
                  <div className="mt-2.5 border-t border-stone-200/80 pt-2">
                    <button
                      type="button"
                      aria-expanded={isEvidenceOpen}
                      onClick={() => toggleEvidence(action.id)}
                      className="inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-extrabold text-emerald-900 hover:bg-emerald-50"
                    >
                      <Database className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
                      <span>
                        {isEvidenceOpen
                          ? t('advisory.hide_details')
                          : t('advisory.why_this_advice')}
                      </span>
                      {isEvidenceOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0" aria-hidden={true} />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0" aria-hidden={true} />
                      )}
                    </button>

                    {isEvidenceOpen && (
                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {action.evidence!.map((ev, idx) => (
                          <div
                            key={`${action.id}-ev-${idx}`}
                            className="rounded-lg border border-stone-200 bg-white p-2.5 text-xs"
                          >
                            <div className="font-bold text-slate-800">{ev.label}</div>
                            <div className="mt-0.5 text-sm font-extrabold text-emerald-950">
                              {ev.value}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-600">
                              {t('common.source')}: {ev.source} · {t('common.date')}: {ev.date}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export default AdvisoryDetailsPanel;
