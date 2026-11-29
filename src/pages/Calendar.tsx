import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleDashed,
  Clock,
  Droplets,
  Info,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Sprout,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import cropCalendarJson from '../data/cropCalendar.json';
import { useApp } from '../context/AppContext';
import {
  deleteReminder,
  getCalendarOverrides,
  listReminders,
  saveCalendarOverrides,
  saveReminder,
} from '../lib/db';
import {
  addDaysToIsoDate,
  checkDueReminders,
  computeStageDates,
  formatCalendarDate,
  getDaysAfterSowing,
  getNotificationPermission,
  getTodayIsoDate,
  isNotificationSupported,
  requestNotificationPermission,
  sendLocalNotification,
  type ComputedCropStage,
  type StageStatus,
} from '../lib/reminders';
import type {
  CalendarOverrideRecord,
  CropCalendarCrop,
  CropId,
  CropReminder,
  LanguageCode,
  SpeechLocale,
} from '../types/contract';

const CROP_CALENDARS = cropCalendarJson as CropCalendarCrop[];

const SPEECH_LOCALES: Record<LanguageCode, SpeechLocale> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

interface CalendarCopy {
  sowingDateLabel: string;
  durationLabel: string;
  daysUnit: string;
  dayPrefix: string;
  changeProfileLink: string;
  stageTimelineHeading: string;
  statusCompleted: string;
  statusActive: string;
  statusUpcoming: string;
  waterNeedLabel: string;
  sensitivityHigh: string;
  sensitivityMedium: string;
  sensitivityLow: string;
  customEditedBadge: string;
  startDayLabel: string;
  endDayLabel: string;
  previewDatesLabel: string;
  invalidRangeError: string;
  datesSavedMsg: string;
  datesResetMsg: string;
  remindForStage: string;
  stageLabel: string;
  customDateOption: string;
  reminderTitleLabel: string;
  reminderTitlePlaceholder: string;
  dueDateLabel: string;
  reminderSavedMsg: string;
  invalidReminderError: string;
  notificationsEnabled: string;
  notificationsBlocked: string;
  notificationsPromptHint: string;
  notificationConfirmTitle: string;
  notificationConfirmBody: string;
  dueBannerHeading: string;
  dueNowBadge: string;
  undoDone: string;
  afterHarvestNote: string;
  beforeSowingNote: string;
  sourceHeading: string;
  sourceText: string;
  privacyNote: string;
}

const UI_COPY: Record<LanguageCode, CalendarCopy> = {
  en: {
    sowingDateLabel: 'Sowing date',
    durationLabel: 'Typical cycle',
    daysUnit: 'days',
    dayPrefix: 'Day',
    changeProfileLink: 'Change crop or sowing date',
    stageTimelineHeading: 'Growth Stages & Field Tasks',
    statusCompleted: 'Completed',
    statusActive: 'Active Now',
    statusUpcoming: 'Upcoming',
    waterNeedLabel: 'Water sensitivity',
    sensitivityHigh: 'High water sensitivity',
    sensitivityMedium: 'Medium water sensitivity',
    sensitivityLow: 'Low water sensitivity',
    customEditedBadge: 'Custom dates',
    startDayLabel: 'Start day (DAS)',
    endDayLabel: 'End day (DAS)',
    previewDatesLabel: 'Calendar dates',
    invalidRangeError: 'Start day must be 0 or more, and end day must be at least start day (max 365).',
    datesSavedMsg: 'Custom stage dates saved on this device.',
    datesResetMsg: 'Stage dates reset to default timeline.',
    remindForStage: 'Remind me',
    stageLabel: 'Crop stage',
    customDateOption: 'Custom date',
    reminderTitleLabel: 'Reminder title',
    reminderTitlePlaceholder: 'e.g. Check irrigation before flowering',
    dueDateLabel: 'Reminder date',
    reminderSavedMsg: 'Reminder saved locally.',
    invalidReminderError: 'Please enter a reminder title and valid date.',
    notificationsEnabled: 'Device notifications are enabled for due reminders when you open the app.',
    notificationsBlocked:
      'Browser notifications are blocked. Your In-App Reminders below will continue working reliably.',
    notificationsPromptHint:
      'Get a device alert when a crop reminder is due, or use In-App Reminders below anytime.',
    notificationConfirmTitle: 'KisanMitra Crop Reminders Active',
    notificationConfirmBody: 'Due stage reminders will alert you when you check your calendar.',
    dueBannerHeading: 'Due crop reminders',
    dueNowBadge: 'Due',
    undoDone: 'Reopen',
    afterHarvestNote: 'Your crop has passed the typical harvest window. Adjust stage dates or update sowing date if needed.',
    beforeSowingNote: 'Sowing date is upcoming. Stage dates below are planned from your scheduled sowing date.',
    sourceHeading: 'Source, Uncertainty & Local Storage',
    sourceText:
      'Stage timelines are draft ICAR/MPKV-aligned smallholder heuristics. Local weather, soil moisture, and variety can shift stage timing—you can edit stage days anytime.',
    privacyNote: 'All custom dates and reminders stay strictly on this phone (IndexedDB).',
  },
  hi: {
    sowingDateLabel: 'बुवाई की तारीख',
    durationLabel: 'अनुमानित अवधि',
    daysUnit: 'दिन',
    dayPrefix: 'दिन',
    changeProfileLink: 'फसल या बुवाई तारीख बदलें',
    stageTimelineHeading: 'फसल अवस्थाएं एवं खेत कार्य',
    statusCompleted: 'पूर्ण',
    statusActive: 'वर्तमान अवस्था',
    statusUpcoming: 'आगामी',
    waterNeedLabel: 'सिंचाई संवेदनशीलता',
    sensitivityHigh: 'अधिक पानी संवेदनशील',
    sensitivityMedium: 'मध्यम पानी संवेदनशील',
    sensitivityLow: 'कम पानी संवेदनशील',
    customEditedBadge: 'बदली हुई तारीख',
    startDayLabel: 'शुरुआती दिन',
    endDayLabel: 'अंतिम दिन',
    previewDatesLabel: 'कैलेंडर तारीखें',
    invalidRangeError: 'शुरुआती दिन 0 या अधिक होना चाहिए और अंतिम दिन शुरुआती दिन से कम नहीं होना चाहिए (अधिकतम 365)।',
    datesSavedMsg: 'बदली हुई अवस्था तारीखें इस फोन में सुरक्षित की गईं।',
    datesResetMsg: 'फसल अवस्था तारीखें डिफ़ॉल्ट पर रीसेट हो गईं।',
    remindForStage: 'रिमाइंडर जोड़ें',
    stageLabel: 'फसल अवस्था',
    customDateOption: 'अपनी तारीख चुनें',
    reminderTitleLabel: 'रिमाइंडर शीर्षक',
    reminderTitlePlaceholder: 'जैसे: फूल आने से पहले नमी की जांच करें',
    dueDateLabel: 'तारीख',
    reminderSavedMsg: 'रिमाइंडर स्थानीय रूप से सुरक्षित हुआ।',
    invalidReminderError: 'कृपया रिमाइंडर का शीर्षक और सही तारीख भरें।',
    notificationsEnabled: 'ऐप खोलने पर समय पूरे हुए रिमाइंडर की डिवाइस सूचना चालू है।',
    notificationsBlocked:
      'ब्राउज़र सूचनाएं बंद हैं। नीचे दिए गए इन-ऐप रिमाइंडर हमेशा काम करते रहेंगे।',
    notificationsPromptHint:
      'तारीख आने पर डिवाइस सूचना पाएं, या नीचे इन-ऐप रिमाइंडर का उपयोग करें।',
    notificationConfirmTitle: 'किसानमित्र फसल रिमाइंडर चालू',
    notificationConfirmBody: 'कैलेंडर खोलने पर समय पूरे हुए फसल रिमाइंडर की सूचना मिलेगी।',
    dueBannerHeading: 'आज के देय फसल रिमाइंडर',
    dueNowBadge: 'देय',
    undoDone: 'फिर खोलें',
    afterHarvestNote: 'फसल सामान्य कटाई अवधि से आगे है। जरूरत होने पर अवस्था के दिन या बुवाई तारीख बदलें।',
    beforeSowingNote: 'बुवाई की तारीख आगामी है। नीचे की तारीखें तय बुवाई दिन से गिनी गई हैं।',
    sourceHeading: 'स्रोत, अनिश्चितता और स्थानीय डेटा',
    sourceText:
      'फसल अवस्था समयरेखा ICAR/MPKV-आधारित ड्राफ्ट मार्गदर्शन है। मौसम, मिट्टी की नमी और किस्म के अनुसार दिन बदल सकते हैं—आप इन्हें कभी भी संपादित कर सकते हैं।',
    privacyNote: 'सभी कस्टम तारीखें और रिमाइंडर केवल इसी डिवाइस (IndexedDB) में सुरक्षित रहते हैं।',
  },
  mr: {
    sowingDateLabel: 'पेरणीची तारीख',
    durationLabel: 'अंदाजे कालावधी',
    daysUnit: 'दिवस',
    dayPrefix: 'दिवस',
    changeProfileLink: 'पीक किंवा पेरणी तारीख बदला',
    stageTimelineHeading: 'पिकाच्या अवस्था व शेतीची कामे',
    statusCompleted: 'पूर्ण',
    statusActive: 'सध्याची अवस्था',
    statusUpcoming: 'पुढील अवस्था',
    waterNeedLabel: 'पाण्याची संवेदनशीलता',
    sensitivityHigh: 'पाण्यासाठी अतिसंवेदनशील',
    sensitivityMedium: 'मध्यम पाणी संवेदनशील',
    sensitivityLow: 'कमी पाणी संवेदनशील',
    customEditedBadge: 'बदललेली तारीख',
    startDayLabel: 'सुरुवातीचा दिवस',
    endDayLabel: 'शेवटचा दिवस',
    previewDatesLabel: 'कॅलेंडर तारखा',
    invalidRangeError: 'सुरुवातीचा दिवस 0 किंवा त्याहून मोठा आणि शेवटचा दिवस त्यापेक्षा कमी नसावा (कमाल 365).',
    datesSavedMsg: 'बदललेल्या अवस्थांच्या तारखा या फोनमध्ये जतन केल्या आहेत.',
    datesResetMsg: 'अवस्थांच्या तारखा मूळ वेळापत्रकावर परत केल्या.',
    remindForStage: 'आठवण जोडा',
    stageLabel: 'पिकाची अवस्था',
    customDateOption: 'स्वतःची तारीख निवडा',
    reminderTitleLabel: 'आठवणीचे नाव',
    reminderTitlePlaceholder: 'उदा. फुलोऱ्यापूर्वी जमिनीतील ओलावा तपासा',
    dueDateLabel: 'तारीख',
    reminderSavedMsg: 'आठवण फोनमध्ये जतन झाली.',
    invalidReminderError: 'कृपया आठवणीचे नाव आणि योग्य तारीख भरा.',
    notificationsEnabled: 'अॅप उघडल्यावर मुदत पूर्ण झालेल्या आठवणींचे मोबाइल अलर्ट चालू आहेत.',
    notificationsBlocked:
      'ब्राउझर नोटिफिकेशन्स बंद आहेत. खालील इन-अॅप आठवणी नेहमीप्रमाणे काम करतील.',
    notificationsPromptHint:
      'वेळ झाल्यावर मोबाइल अलर्ट मिळवा किंवा खालील इन-अॅप आठवणी वापरा.',
    notificationConfirmTitle: 'किसानमित्र पीक आठवणी सुरू',
    notificationConfirmBody: 'कॅलेंडर पाहताना देय झालेल्या आठवणींची सूचना मिळेल.',
    dueBannerHeading: 'आजच्या देय पीक आठवणी',
    dueNowBadge: 'देय',
    undoDone: 'पुन्हा उघडा',
    afterHarvestNote: 'पीक नेहमीच्या काढणी कालावधीपेक्षा पुढे गेले आहे. गरज असल्यास अवस्थांचे दिवस बदला.',
    beforeSowingNote: 'पेरणीची तारीख आगामी आहे. खालील तारखा नियोजित पेरणी तारखेनुसार मोजल्या आहेत.',
    sourceHeading: 'स्रोत, अनिश्चितता व स्थानिक साठवणूक',
    sourceText:
      'अवस्थांचे वेळापत्रक हे ICAR/MPKV-सुसंगत प्राथमिक मार्गदर्शन आहे. हवामान, ओलावा व वाणानुसार दिवस बदलू शकतात—तुम्ही ते कधीही बदलू शकता.',
    privacyNote: 'तुमच्या सर्व नोंदी व आठवणी फक्त याच मोबाइलवर (IndexedDB) जतन राहतात.',
  },
};

function generateReminderId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `rem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getCalendarForCrop(crop: CropId): CropCalendarCrop {
  return (
    CROP_CALENDARS.find((entry) => entry.crop === crop) ?? CROP_CALENDARS[0]
  );
}

function getStatusBadgeClasses(status: StageStatus): string {
  switch (status) {
    case 'active':
      return 'bg-emerald-700 text-white border-emerald-800';
    case 'completed':
      return 'bg-slate-200 text-slate-800 border-slate-300';
    case 'upcoming':
      return 'bg-sky-50 text-sky-900 border-sky-300';
  }
}

function getSensitivityClasses(level: 'high' | 'medium' | 'low'): string {
  switch (level) {
    case 'high':
      return 'bg-red-50 text-red-900 border-red-300';
    case 'medium':
      return 'bg-amber-50 text-amber-900 border-amber-300';
    case 'low':
      return 'bg-emerald-50 text-emerald-900 border-emerald-300';
  }
}

export function Calendar() {
  const { t } = useTranslation();
  const { profile, language, demoMode } = useApp();
  const copy = UI_COPY[language] ?? UI_COPY.en;

  const activeCrop: CropId = profile?.crop ?? 'cotton';
  const sowingDate: string = profile?.sowingDate ?? getTodayIsoDate();
  const cropCalendar = useMemo(() => getCalendarForCrop(activeCrop), [activeCrop]);
  const todayIso = getTodayIsoDate();
  const daysAfterSowing = useMemo(() => getDaysAfterSowing(sowingDate, todayIso), [sowingDate, todayIso]);
  const isBeforeSowing = sowingDate > todayIso;

  const [overrides, setOverrides] = useState<CalendarOverrideRecord | null>(null);
  const [reminders, setReminders] = useState<CropReminder[]>([]);
  const [loadingLocal, setLoadingLocal] = useState(true);

  const [isEditingDates, setIsEditingDates] = useState(false);
  const [draftRanges, setDraftRanges] = useState<Record<string, { start: string; end: string }>>({});
  const [editError, setEditError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [notifSupported] = useState<boolean>(() => isNotificationSupported());
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermission()
  );

  const [showAddReminder, setShowAddReminder] = useState(false);
  const [reminderStageId, setReminderStageId] = useState<string>('custom');
  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderDueDate, setReminderDueDate] = useState(todayIso);
  const [reminderError, setReminderError] = useState<string | null>(null);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const notifiedCropKeyRef = useRef<string | null>(null);
  const reminderFormRef = useRef<HTMLDivElement | null>(null);

  const computedStages: ComputedCropStage[] = useMemo(
    () => computeStageDates(sowingDate, cropCalendar.stages, overrides, todayIso),
    [sowingDate, cropCalendar.stages, overrides, todayIso]
  );

  const activeStage: ComputedCropStage | null = useMemo(() => {
    return computedStages.find((stage) => stage.status === 'active') ?? null;
  }, [computedStages]);

  const isPastAllStages = useMemo(
    () => computedStages.length > 0 && computedStages.every((s) => s.status === 'completed'),
    [computedStages]
  );

  const dueReminders = useMemo(
    () => checkDueReminders(reminders, todayIso),
    [reminders, todayIso]
  );

  const sortedReminders = useMemo(() => {
    return [...reminders].sort((a, b) => {
      if (a.dismissed !== b.dismissed) {
        return a.dismissed ? 1 : -1;
      }
      return a.dueDate.localeCompare(b.dueDate);
    });
  }, [reminders]);

  const stopSpeech = useCallback(() => {
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, [speechSupported]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadCalendarData() {
      setLoadingLocal(true);
      try {
        const [loadedOverrides, loadedReminders] = await Promise.all([
          getCalendarOverrides(activeCrop),
          listReminders(activeCrop),
        ]);
        if (cancelled) return;
        setOverrides(loadedOverrides);
        setReminders(loadedReminders);

        const due = checkDueReminders(loadedReminders, getTodayIsoDate());
        const notifyKey = `${activeCrop}:${getTodayIsoDate()}`;
        if (
          due.length > 0 &&
          notifiedCropKeyRef.current !== notifyKey &&
          getNotificationPermission() === 'granted'
        ) {
          notifiedCropKeyRef.current = notifyKey;
          const first = due[0];
          const extra = due.length > 1 ? ` (+${due.length - 1})` : '';
          sendLocalNotification(
            t('calendar.reminder_due', { defaultValue: 'Crop reminder due' }),
            `${first.title}${extra}`
          );
        }
      } catch {
        if (!cancelled) {
          setOverrides(null);
          setReminders([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingLocal(false);
        }
      }
    }

    setIsEditingDates(false);
    setEditError(null);
    setStatusNotice(null);
    void loadCalendarData();

    return () => {
      cancelled = true;
    };
  }, [activeCrop, t]);

  const handleToggleSpeech = () => {
    if (!speechSupported) return;
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    const stageToRead = activeStage ?? computedStages[0];
    if (!stageToRead) return;

    const tasksText = stageToRead.tasks[language]?.join(' ') ?? '';
    const textToSpeak = `${t(`crops.${activeCrop}`, { defaultValue: activeCrop })}. ${t(
      'calendar.days_since_sowing',
      { defaultValue: 'Days after sowing' }
    )}: ${daysAfterSowing}. ${stageToRead.name[language]}. ${tasksText}`;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.lang = SPEECH_LOCALES[language] ?? 'en-IN';
      utterance.rate = 0.95;
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
    }
  };

  const handleStartEditingDates = () => {
    const initialDraft: Record<string, { start: string; end: string }> = {};
    for (const stage of computedStages) {
      initialDraft[stage.id] = {
        start: String(stage.startDayAfterSowing),
        end: String(stage.endDayAfterSowing),
      };
    }
    setDraftRanges(initialDraft);
    setEditError(null);
    setStatusNotice(null);
    setIsEditingDates(true);
  };

  const handleCancelEditDates = () => {
    setIsEditingDates(false);
    setEditError(null);
  };

  const handleDraftChange = (stageId: string, field: 'start' | 'end', value: string) => {
    setDraftRanges((prev) => ({
      ...prev,
      [stageId]: {
        start: field === 'start' ? value : prev[stageId]?.start ?? '0',
        end: field === 'end' ? value : prev[stageId]?.end ?? '0',
      },
    }));
    setEditError(null);
  };

  const handleSaveEditedDates = async () => {
    const nextStages: Record<string, { startDayAfterSowing: number; endDayAfterSowing: number }> = {};

    for (const templateStage of cropCalendar.stages) {
      const entry = draftRanges[templateStage.id];
      const startNum = Number(entry?.start);
      const endNum = Number(entry?.end);

      if (
        !Number.isFinite(startNum) ||
        !Number.isFinite(endNum) ||
        startNum < 0 ||
        endNum < startNum ||
        endNum > 365
      ) {
        setEditError(copy.invalidRangeError);
        return;
      }

      nextStages[templateStage.id] = {
        startDayAfterSowing: Math.round(startNum),
        endDayAfterSowing: Math.round(endNum),
      };
    }

    const record: CalendarOverrideRecord = {
      crop: activeCrop,
      stages: nextStages,
      updatedAt: new Date().toISOString(),
    };

    await saveCalendarOverrides(record);
    setOverrides(record);
    setIsEditingDates(false);
    setEditError(null);
    setStatusNotice(copy.datesSavedMsg);
  };

  const handleResetDates = async () => {
    const emptyRecord: CalendarOverrideRecord = {
      crop: activeCrop,
      stages: {},
      updatedAt: new Date().toISOString(),
    };
    await saveCalendarOverrides(emptyRecord);
    setOverrides(emptyRecord);
    setIsEditingDates(false);
    setEditError(null);
    setStatusNotice(copy.datesResetMsg);
  };

  const handleEnableNotifications = async () => {
    const permission = await requestNotificationPermission();
    setNotifPermission(permission);
    if (permission === 'granted') {
      if (dueReminders.length > 0) {
        sendLocalNotification(
          t('calendar.reminder_due', { defaultValue: 'Crop reminder due' }),
          dueReminders[0].title
        );
      } else {
        sendLocalNotification(copy.notificationConfirmTitle, copy.notificationConfirmBody);
      }
    }
  };

  const openReminderFormForStage = (stage?: ComputedCropStage) => {
    if (stage) {
      setReminderStageId(stage.id);
      setReminderTitle(stage.name[language]);
      setReminderDueDate(stage.startDate >= todayIso ? stage.startDate : todayIso);
    } else {
      const nextUpcoming = computedStages.find((s) => s.status === 'upcoming') ?? activeStage;
      if (nextUpcoming) {
        setReminderStageId(nextUpcoming.id);
        setReminderTitle(nextUpcoming.name[language]);
        setReminderDueDate(
          nextUpcoming.startDate >= todayIso ? nextUpcoming.startDate : todayIso
        );
      } else {
        setReminderStageId('custom');
        setReminderTitle('');
        setReminderDueDate(todayIso);
      }
    }
    setReminderError(null);
    setShowAddReminder(true);
    setTimeout(() => {
      reminderFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  };

  const handleStageSelectChange = (nextStageId: string) => {
    setReminderStageId(nextStageId);
    setReminderError(null);
    if (nextStageId === 'custom') {
      return;
    }
    const matched = computedStages.find((s) => s.id === nextStageId);
    if (matched) {
      setReminderTitle(matched.name[language]);
      setReminderDueDate(matched.startDate >= todayIso ? matched.startDate : todayIso);
    }
  };

  const handleSaveNewReminder = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleanTitle = reminderTitle.trim();
    if (!cleanTitle || !/^\d{4}-\d{2}-\d{2}$/.test(reminderDueDate)) {
      setReminderError(copy.invalidReminderError);
      return;
    }

    const newReminder: CropReminder = {
      id: generateReminderId(),
      crop: activeCrop,
      stageId: reminderStageId,
      title: cleanTitle,
      dueDate: reminderDueDate,
      enabled: true,
      dismissed: false,
      createdAt: new Date().toISOString(),
    };

    await saveReminder(newReminder);
    setReminders((prev) => [...prev, newReminder]);
    setShowAddReminder(false);
    setReminderTitle('');
    setReminderError(null);
    setStatusNotice(copy.reminderSavedMsg);

    if (newReminder.dueDate <= todayIso && notifPermission === 'granted') {
      sendLocalNotification(
        t('calendar.reminder_due', { defaultValue: 'Crop reminder due' }),
        newReminder.title
      );
    }
  };

  const handleToggleDismissReminder = async (reminder: CropReminder) => {
    const updated: CropReminder = {
      ...reminder,
      dismissed: !reminder.dismissed,
    };
    await saveReminder(updated);
    setReminders((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  };

  const handleDeleteReminder = async (id: string) => {
    await deleteReminder(id);
    setReminders((prev) => prev.filter((item) => item.id !== id));
  };

  const getStageDisplayName = (stageId: string): string | null => {
    const found = computedStages.find((s) => s.id === stageId);
    return found ? found.name[language] : null;
  };

  const sensitivityLabel = (level: 'high' | 'medium' | 'low'): string => {
    if (level === 'high') return copy.sensitivityHigh;
    if (level === 'medium') return copy.sensitivityMedium;
    return copy.sensitivityLow;
  };

  const statusLabel = (status: StageStatus): string => {
    if (status === 'active') return copy.statusActive;
    if (status === 'completed') return copy.statusCompleted;
    return copy.statusUpcoming;
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CalendarDays className="h-7 w-7 shrink-0 text-emerald-700" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-slate-900">
            {t('calendar.title', { defaultValue: 'Crop Calendar & Reminders' })}
          </h1>
        </div>
        <Link
          to="/onboarding"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 shadow-xs hover:bg-slate-50"
        >
          <Sprout className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          <span>{copy.changeProfileLink}</span>
        </Link>
      </div>

      {/* Setup prompt if no saved profile yet */}
      {!profile && !demoMode && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" aria-hidden="true" />
            <p className="text-sm font-medium">
              {t('home.setup_prompt', {
                defaultValue: 'Complete your farm profile to customize crop and sowing date.',
              })}
            </p>
          </div>
          <Link
            to="/onboarding"
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-xl bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900"
          >
            {t('nav.profile', { defaultValue: 'Setup Profile' })}
          </Link>
        </div>
      )}

      {/* Due Reminders Auto-Alert Banner */}
      {dueReminders.length > 0 && (
        <section
          aria-live="polite"
          className="rounded-2xl border-2 border-amber-500 bg-amber-50 p-4 shadow-xs"
        >
          <div className="mb-3 flex items-center gap-2 text-amber-950">
            <BellRing className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <h2 className="text-base font-bold">
              {copy.dueBannerHeading} ({dueReminders.length})
            </h2>
          </div>
          <ul className="space-y-2.5">
            {dueReminders.map((rem) => (
              <li
                key={rem.id}
                className="flex flex-col gap-2 rounded-xl border border-amber-300 bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold text-slate-900">{rem.title}</p>
                  <p className="text-sm text-slate-700">
                    {formatCalendarDate(rem.dueDate, language)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleDismissReminder(rem)}
                  className="km-btn-primary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>{t('common.mark_done', { defaultValue: 'Mark Done' })}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Status Notice Toast */}
      {statusNotice && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-950"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>{statusNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-lg text-emerald-900 hover:bg-emerald-100"
            aria-label={t('common.close', { defaultValue: 'Close' })}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Active Crop Summary Card */}
      <section className="km-card rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-900">
                <Sprout className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                {t(`crops.${activeCrop}`, { defaultValue: activeCrop })}
              </span>
              <span className="rounded-full border border-slate-300 bg-slate-100 px-3 py-1 text-sm font-medium text-slate-800 tabular-nums">
                {copy.durationLabel}: ~{cropCalendar.totalDurationDays} {copy.daysUnit}
              </span>
            </div>
            <p className="text-sm text-slate-700">
              <span className="font-semibold text-slate-900">{copy.sowingDateLabel}:</span>{' '}
              <span className="tabular-nums">{formatCalendarDate(sowingDate, language)}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                {t('calendar.days_since_sowing', { defaultValue: 'Days After Sowing' })}
              </p>
              <p className="text-2xl font-extrabold text-emerald-950 tabular-nums">
                {copy.dayPrefix} {daysAfterSowing}
              </p>
            </div>

            {speechSupported && (
              <button
                type="button"
                onClick={handleToggleSpeech}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-emerald-700 bg-white px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
              >
                {isSpeaking ? (
                  <>
                    <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>{t('common.stop_listening', { defaultValue: 'Stop' })}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                    <span>{t('common.listen', { defaultValue: 'Listen' })}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Highlighted Active Stage */}
        {activeStage ? (
          <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                {t('calendar.current_stage', { defaultValue: 'Current Stage' })}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getSensitivityClasses(
                  activeStage.irrigationSensitivity
                )}`}
              >
                <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                {sensitivityLabel(activeStage.irrigationSensitivity)}
              </span>
            </div>
            <p className="mt-1 text-lg font-bold text-slate-900">
              {activeStage.name[language]}
            </p>
            <p className="text-sm font-medium text-slate-700 tabular-nums">
              {copy.dayPrefix} {activeStage.startDayAfterSowing}–{activeStage.endDayAfterSowing} (
              {formatCalendarDate(activeStage.startDate, language)} –{' '}
              {formatCalendarDate(activeStage.endDate, language)})
            </p>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-sm text-slate-800">
            {isBeforeSowing
              ? copy.beforeSowingNote
              : isPastAllStages
                ? copy.afterHarvestNote
                : null}
          </div>
        )}
      </section>

      {/* Growth Stages Section */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">{copy.stageTimelineHeading}</h2>
          {!isEditingDates ? (
            <button
              type="button"
              onClick={handleStartEditingDates}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50"
            >
              <Pencil className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>{t('calendar.edit_dates', { defaultValue: 'Edit Stage Dates' })}</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleResetDates()}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{t('calendar.reset_dates', { defaultValue: 'Reset to Defaults' })}</span>
              </button>
              <button
                type="button"
                onClick={handleCancelEditDates}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span>{t('common.cancel', { defaultValue: 'Cancel' })}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSaveEditedDates()}
                className="km-btn-primary inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{t('calendar.save_dates', { defaultValue: 'Save Dates' })}</span>
              </button>
            </div>
          )}
        </div>

        {editError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{editError}</span>
          </div>
        )}

        {loadingLocal ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm font-medium text-slate-700">
            {t('common.loading', { defaultValue: 'Loading...' })}
          </div>
        ) : (
          <div className="space-y-3">
            {computedStages.map((stage, index) => {
              const isActive = stage.status === 'active';
              const draft = draftRanges[stage.id];
              const previewStart =
                draft && Number.isFinite(Number(draft.start)) && Number(draft.start) >= 0
                  ? addDaysToIsoDate(sowingDate, Math.round(Number(draft.start)))
                  : stage.startDate;
              const previewEnd =
                draft &&
                Number.isFinite(Number(draft.end)) &&
                Number.isFinite(Number(draft.start)) &&
                Number(draft.end) >= Number(draft.start)
                  ? addDaysToIsoDate(sowingDate, Math.round(Number(draft.end)))
                  : stage.endDate;

              return (
                <article
                  key={stage.id}
                  aria-current={isActive ? 'step' : undefined}
                  className={`km-card rounded-2xl border p-4 transition-colors ${
                    isActive
                      ? 'border-2 border-emerald-600 bg-emerald-50 shadow-sm'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${getStatusBadgeClasses(
                            stage.status
                          )}`}
                        >
                          {stage.status === 'completed' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : stage.status === 'active' ? (
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {statusLabel(stage.status)}
                        </span>

                        {stage.isOverridden && (
                          <span className="rounded-full border border-indigo-300 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-900">
                            {copy.customEditedBadge}
                          </span>
                        )}
                      </div>

                      <h3 className="text-base font-bold text-slate-900 sm:text-lg">
                        {index + 1}. {stage.name[language]}
                      </h3>

                      {!isEditingDates && (
                        <p className="text-sm font-medium text-slate-700 tabular-nums">
                          {copy.dayPrefix} {stage.startDayAfterSowing}–{stage.endDayAfterSowing}{' '}
                          <span className="text-slate-500">•</span>{' '}
                          {formatCalendarDate(stage.startDate, language)} –{' '}
                          {formatCalendarDate(stage.endDate, language)}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${getSensitivityClasses(
                          stage.irrigationSensitivity
                        )}`}
                      >
                        <Droplets className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{sensitivityLabel(stage.irrigationSensitivity)}</span>
                      </span>
                    </div>
                  </div>

                  {/* Inline Stage Date Editor */}
                  {isEditingDates && draft && (
                    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block text-sm font-semibold text-slate-800">
                          <span>{copy.startDayLabel}</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={365}
                            value={draft.start}
                            onChange={(e) => handleDraftChange(stage.id, 'start', e.target.value)}
                            className="mt-1 block min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base font-medium text-slate-900 tabular-nums"
                          />
                        </label>
                        <label className="block text-sm font-semibold text-slate-800">
                          <span>{copy.endDayLabel}</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={365}
                            value={draft.end}
                            onChange={(e) => handleDraftChange(stage.id, 'end', e.target.value)}
                            className="mt-1 block min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base font-medium text-slate-900 tabular-nums"
                          />
                        </label>
                      </div>
                      <p className="mt-2 text-xs font-medium text-slate-700 tabular-nums">
                        {copy.previewDatesLabel}: {formatCalendarDate(previewStart, language)} –{' '}
                        {formatCalendarDate(previewEnd, language)}
                      </p>
                    </div>
                  )}

                  {/* Stage Tasks */}
                  <div className="mt-3 border-t border-slate-200/80 pt-3">
                    <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                      {t('calendar.tasks_label', { defaultValue: 'Recommended Field Tasks' })}
                    </p>
                    <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-800">
                      {(stage.tasks[language] ?? stage.tasks.en).map((taskText, idx) => (
                        <li key={idx}>{taskText}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Quick Stage Reminder Button */}
                  {!isEditingDates && stage.status !== 'completed' && (
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => openReminderFormForStage(stage)}
                        className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-emerald-700 bg-white px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
                      >
                        <Bell className="h-4 w-4" aria-hidden="true" />
                        <span>{copy.remindForStage}</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Local Reminders & Device Notifications Section */}
      <section
        ref={reminderFormRef}
        className="km-card space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900">
              {t('calendar.reminders_title', { defaultValue: 'Reminders' })}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => openReminderFormForStage()}
            className="km-btn-primary inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t('calendar.add_reminder', { defaultValue: 'Add Reminder' })}</span>
          </button>
        </div>

        {/* Device Notification Permission Box */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          {!notifSupported ? (
            <div className="flex items-start gap-2.5 text-sm text-slate-800">
              <BellOff className="mt-0.5 h-5 w-5 shrink-0 text-slate-700" aria-hidden="true" />
              <p>
                {t('calendar.notifications_unsupported', {
                  defaultValue:
                    'Device notifications are not supported in this browser. Your In-App Reminders below will still alert you here.',
                })}
              </p>
            </div>
          ) : notifPermission === 'granted' ? (
            <div className="flex items-start gap-2.5 text-sm font-medium text-emerald-900">
              <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <p>{copy.notificationsEnabled}</p>
            </div>
          ) : notifPermission === 'denied' ? (
            <div className="flex items-start gap-2.5 text-sm text-amber-950">
              <BellOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" aria-hidden="true" />
              <p>{copy.notificationsBlocked}</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-800">{copy.notificationsPromptHint}</p>
              <button
                type="button"
                onClick={() => void handleEnableNotifications()}
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl border border-emerald-700 bg-white px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
              >
                <BellRing className="h-4 w-4" aria-hidden="true" />
                <span>
                  {t('calendar.enable_notifications', {
                    defaultValue: 'Enable Device Notifications',
                  })}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Add Reminder Form */}
        {showAddReminder && (
          <form
            onSubmit={(e) => void handleSaveNewReminder(e)}
            className="space-y-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-slate-900">
                <span>{copy.stageLabel}</span>
                <select
                  value={reminderStageId}
                  onChange={(e) => handleStageSelectChange(e.target.value)}
                  className="mt-1 block min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900"
                >
                  {computedStages.map((stage) => (
                    <option key={stage.id} value={stage.id}>
                      {stage.name[language]} ({formatCalendarDate(stage.startDate, language)})
                    </option>
                  ))}
                  <option value="custom">{copy.customDateOption}</option>
                </select>
              </label>

              <label className="block text-sm font-semibold text-slate-900">
                <span>{copy.dueDateLabel}</span>
                <input
                  type="date"
                  value={reminderDueDate}
                  onChange={(e) => {
                    setReminderDueDate(e.target.value);
                    setReminderError(null);
                  }}
                  required
                  className="mt-1 block min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900"
                />
              </label>
            </div>

            <label className="block text-sm font-semibold text-slate-900">
              <span>{copy.reminderTitleLabel}</span>
              <input
                type="text"
                value={reminderTitle}
                onChange={(e) => {
                  setReminderTitle(e.target.value);
                  setReminderError(null);
                }}
                placeholder={copy.reminderTitlePlaceholder}
                maxLength={120}
                required
                className="mt-1 block min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900"
              />
            </label>

            {reminderError && (
              <p role="alert" className="text-sm font-medium text-red-800">
                {reminderError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowAddReminder(false);
                  setReminderError(null);
                }}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span>{t('common.cancel', { defaultValue: 'Cancel' })}</span>
              </button>
              <button
                type="submit"
                className="km-btn-primary inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{t('common.save', { defaultValue: 'Save' })}</span>
              </button>
            </div>
          </form>
        )}

        {/* Always-Available In-App Reminders List */}
        {sortedReminders.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-sm font-medium text-slate-700">
            {t('calendar.no_reminders', {
              defaultValue: 'No reminders added yet. Tap Add Reminder above.',
            })}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {sortedReminders.map((reminder) => {
              const isDue = reminder.enabled && !reminder.dismissed && reminder.dueDate <= todayIso;
              const stageName = getStageDisplayName(reminder.stageId);

              return (
                <li
                  key={reminder.id}
                  className={`flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                    reminder.dismissed
                      ? 'border-slate-200 bg-slate-50 opacity-80'
                      : isDue
                        ? 'border-amber-400 bg-amber-50'
                        : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {isDue && (
                        <span className="rounded-full bg-amber-700 px-2.5 py-0.5 text-xs font-bold text-white">
                          {copy.dueNowBadge}
                        </span>
                      )}
                      {reminder.dismissed && (
                        <span className="rounded-full bg-slate-300 px-2.5 py-0.5 text-xs font-semibold text-slate-900">
                          {t('common.marked_done', { defaultValue: 'Done' })}
                        </span>
                      )}
                      {stageName && (
                        <span className="text-xs font-semibold text-emerald-800">
                          {stageName}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-base font-semibold text-slate-900 ${
                        reminder.dismissed ? 'line-through' : ''
                      }`}
                    >
                      {reminder.title}
                    </p>
                    <p className="text-sm text-slate-700 tabular-nums">
                      {formatCalendarDate(reminder.dueDate, language)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleDismissReminder(reminder)}
                      className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold ${
                        reminder.dismissed
                          ? 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                          : 'km-btn-primary border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800'
                      }`}
                    >
                      {reminder.dismissed ? (
                        <>
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          <span>{copy.undoDone}</span>
                        </>
                      ) : (
                        <>
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>{t('common.mark_done', { defaultValue: 'Mark Done' })}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDeleteReminder(reminder.id)}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-red-300 bg-white px-3.5 py-2 text-sm font-semibold text-red-800 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      <span>{t('common.delete', { defaultValue: 'Delete' })}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Responsible Design: Source, Uncertainty, Local Storage & KVK Expert Referral */}
      <section className="km-card space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-slate-700" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="font-bold text-slate-900">{copy.sourceHeading}</h2>
            <p>{copy.sourceText}</p>
            <p className="text-xs font-medium text-slate-700">{copy.privacyNote}</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-200 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-900">
              {t('common.kvk_referral', {
                defaultValue: 'Krishi Vigyan Kendra / Kisan Call Centre',
              })}
            </p>
            <p className="text-xs text-slate-700">
              {t('common.confirm_officer', {
                defaultValue:
                  'Confirm major irrigation or spray decisions with your local agriculture officer.',
              })}
            </p>
          </div>
          <a
            href="tel:18001801551"
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            <span>
              {t('common.call_now', { defaultValue: 'Call 1800-180-1551' })}
            </span>
          </a>
        </div>
      </section>
    </div>
  );
}

export default Calendar;
