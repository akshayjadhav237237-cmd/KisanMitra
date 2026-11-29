export type LanguageCode = 'en' | 'hi' | 'mr';

export type SpeechLocale = 'en-IN' | 'hi-IN' | 'mr-IN';

export type CropId =
  | 'cotton'
  | 'soybean'
  | 'wheat'
  | 'maize'
  | 'bajra'
  | 'onion'
  | 'jowar'
  | 'gram';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface DistrictInfo {
  id: string;
  name: string;
  state: string;
  lat: number;
  lon: number;
  kvkName: string;
}

export interface FarmerProfile {
  id: 'current';
  language: LanguageCode;
  districtId: string;
  districtName: string;
  lat: number;
  lon: number;
  locationSource: 'geolocation' | 'manual' | 'demo';
  crop: CropId;
  sowingDate: string; // YYYY-MM-DD
  consentAccepted: boolean;
  consentTimestamp: string; // ISO string
  updatedAt: string; // ISO string
}

export interface WeatherDay {
  date: string; // YYYY-MM-DD
  tempMinC: number;
  tempMaxC: number;
  rainMm: number;
  rainProbPct: number;
  windMaxKmh: number;
  humidityMeanPct: number;
  dayConfidence: ConfidenceLevel;
}

export interface WeatherResponse {
  source: string; // "Open-Meteo"
  fetchedAt: string; // ISO string
  cached: boolean;
  location: { lat: number; lon: number };
  dataDateRange: { start: string; end: string };
  confidence: ConfidenceLevel;
  uncertaintyLabel: string;
  days: WeatherDay[];
  summary: {
    next48hRainMm: number;
    maxRainProb48h: number;
    maxWind48h: number;
    heavyRainRisk: boolean;
  };
  isDemo?: boolean;
}

export interface SoilPoint {
  date: string; // YYYY-MM-DD
  gwettop: number; // 0..1
  gwetroot: number; // 0..1
}

export interface SoilResponse {
  source: string; // "NASA POWER API (GEOS-IT)"
  fetchedAt: string; // ISO string
  cached: boolean;
  location: { lat: number; lon: number };
  dataDateRange: { start: string; end: string };
  lagDays: number;
  lagNote: string;
  latestTop: number;
  latestRoot: number;
  avgTop: number;
  avgRoot: number;
  trend: 'drying' | 'stable' | 'wetting';
  category: 'dry' | 'moderate' | 'wet';
  points: SoilPoint[];
  isDemo?: boolean;
}

export interface DataSourceAttribution {
  name: string;
  date: string;
  note?: string;
  validatedBy?: string;
}

export interface ExpertReferral {
  name: string;
  phone: string; // "1800-180-1551"
  note: string;
}

export interface AdvisoryEvidence {
  label: string;
  value: string;
  source: string;
  date: string;
}

export interface AdvisoryAction {
  id: string;
  category: 'irrigation' | 'spray' | 'crop_stage' | 'weather_alert';
  title: string;
  detail: string;
  urgency: 'high' | 'medium' | 'low';
  evidence?: AdvisoryEvidence[];
}

export interface AdvisoryWeeklyOutlook {
  windowLabel: string;
  irrigationNote: string;
  sprayNote: string;
  summary: string;
}

export interface AdvisoryAlerts {
  heavyRain: {
    active: boolean;
    level: 'none' | 'watch' | 'alert';
    maxRainMm: number;
    date: string;
    message: string;
  };
  heat: {
    active: boolean;
    maxTempC: number;
    date: string;
    message: string;
  };
}

export interface AdvisoryRequest {
  crop: CropId;
  sowingDate: string; // YYYY-MM-DD
  weather: WeatherResponse;
  soil: SoilResponse;
  language: LanguageCode;
  districtName?: string;
}

export interface AdvisoryResponse {
  id: string;
  crop: CropId;
  stage: {
    id: string;
    name: string;
    daysAfterSowing: number;
  };
  language: LanguageCode;
  headline: string;
  spokenSummary: string;
  decisions: {
    irrigation: 'irrigate' | 'hold' | 'monitor';
    sprayWindow: 'safe' | 'caution' | 'avoid';
    timingNote: string;
    heavyRainAlert: 'none' | 'watch' | 'alert';
  };
  actions: AdvisoryAction[];
  reasons: string[];
  weeklyOutlook?: AdvisoryWeeklyOutlook;
  alerts?: AdvisoryAlerts;
  sources: DataSourceAttribution[];
  uncertainty: {
    confidence: ConfidenceLevel;
    label: string;
  };
  expertConfirmNote: string;
  referral: ExpertReferral;
  generatedAt: string;
  usedFallback: boolean;
  isDemo?: boolean;
}

export interface TriageIssue {
  name: string;
  confidence: number; // 0..1
  visible_symptoms: string;
}

export interface TriageRequest {
  imageBase64: string; // raw base64 or data URL
  mimeType: string;
  crop: CropId;
  language: LanguageCode;
  notes?: string;
}

export interface TriageResponse {
  id: string;
  crop: CropId;
  language: LanguageCode;
  preliminaryBanner: string;
  needsRetake?: boolean;
  retakeReason?: string;
  possible_issues: TriageIssue[];
  general_care_steps: string[];
  refer_to_expert: boolean;
  expert_contact_hint: string;
  sources: DataSourceAttribution[];
  uncertainty: {
    confidence: ConfidenceLevel;
    label: string;
  };
  generatedAt: string;
  usedFallback: boolean;
  isDemo?: boolean;
}

export interface AskRequest {
  question: string;
  crop: CropId;
  sowingDate?: string;
  weather?: WeatherResponse | null;
  soil?: SoilResponse | null;
  language: LanguageCode;
  districtName?: string;
}

export interface AskResponse {
  id: string;
  question: string;
  answer: string;
  language: LanguageCode;
  sources: DataSourceAttribution[];
  uncertainty: {
    confidence: ConfidenceLevel;
    label: string;
  };
  expertConfirmNote: string;
  referral: ExpertReferral;
  generatedAt: string;
  usedFallback: boolean;
  isDemo?: boolean;
}

export interface CropStageTemplate {
  id: string;
  name: Record<LanguageCode, string>;
  startDayAfterSowing: number;
  endDayAfterSowing: number;
  irrigationSensitivity: 'high' | 'medium' | 'low';
  tasks: Record<LanguageCode, string[]>;
}

export interface CropCalendarCrop {
  crop: CropId;
  totalDurationDays: number;
  stages: CropStageTemplate[];
}

export interface CalendarOverrideRecord {
  crop: CropId;
  stages: Record<string, { startDayAfterSowing: number; endDayAfterSowing: number }>;
  updatedAt: string;
}

export interface CropReminder {
  id: string;
  crop: CropId;
  stageId: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  enabled: boolean;
  dismissed: boolean;
  createdAt: string;
}

export interface SavedAdvisoryItem {
  id: string;
  type: 'advisory';
  createdAt: string;
  districtName: string;
  data: AdvisoryResponse;
  doneActionIds: string[];
}

export interface SavedTriageItem {
  id: string;
  type: 'triage';
  createdAt: string;
  thumbnailDataUrl?: string;
  data: TriageResponse;
}

export interface InputSavingsReport {
  id: string;
  note: string;
  createdAt: string;
}

export interface ImpactStats {
  id: 'stats';
  advisoriesViewed: number;
  actionsMarkedDone: number;
  voiceQueries: number;
  photoTriages: number;
  referralsShown: number;
  helpfulYes: number;
  helpfulNo: number;
  inputSavingsReports: InputSavingsReport[];
  updatedAt: string;
}

export interface A11yPreferences {
  largeText: boolean;
  highContrast: boolean;
}

export interface DemoProfileBundle {
  id: string;
  label: Record<LanguageCode, string>;
  profile: FarmerProfile;
  weather: WeatherResponse;
  soil: SoilResponse;
  advisory: Record<LanguageCode, AdvisoryResponse>;
  triageSample: TriageResponse;
  askSamples: Record<LanguageCode, AskResponse>;
}
