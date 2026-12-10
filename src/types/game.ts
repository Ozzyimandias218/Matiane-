export type Language = 'ka' | 'en';

export type GamePhase = 'title' | 'playing' | 'results';

export type QuestionType = 'mcq' | 'year';

export type QuestionFocus = 'year' | 'achievement' | 'landmark' | 'enemy';

export type EraLighting = 'dawn' | 'golden' | 'dusk';

export type LandmarkType =
  | 'domed_church'
  | 'cruciform_cathedral'
  | 'hilltop_fortress'
  | 'mountain_tower'
  | 'cave_monastery'
  | 'royal_palace';

export type EnemyArchetype = 'infantry' | 'cavalry' | 'archer' | 'raider';

export interface LocalizedText {
  ka: string;
  en: string;
}

export interface LandmarkPalette {
  stone: string;
  stoneHighlight: string;
  stoneShadow: string;
  roof: string;
  accent: string;
}

export interface LandmarkSpec {
  type: LandmarkType;
  wikiEnTitle: string;
  wikiKaTitle: string;
  name: LocalizedText;
  isEraRepresentative?: boolean;
  palette: LandmarkPalette;
}

export interface FactionPalette {
  primary: string;
  secondary: string;
  accent: string;
  metal: string;
  mount?: string;
}

export interface MonarchEnemy {
  archetype: EnemyArchetype;
  factionName: LocalizedText;
  palette: FactionPalette;
}

export interface Monarch {
  id: string;
  name: LocalizedText;
  reignLabel: LocalizedText;
  startYear: number; // Negative = BC (e.g. -299 for 299 BC)
  endYear: number;
  isPre1000: boolean;
  isPost1400: boolean;
  lighting: EraLighting;
  periodLabel: LocalizedText;
  wikiEnTitle: string;
  wikiKaTitle: string;
  landmark: LandmarkSpec;
  enemy: MonarchEnemy;
  milestoneYear?: number; // Undisputed exact year if suitable for year-guess
  milestonePrompt?: LocalizedText;
  achievementPrompt: LocalizedText;
  achievementAnswer: LocalizedText;
  achievementDistractors: LocalizedText[];
  summary: LocalizedText;
}

export interface McqOption {
  id: string;
  label: LocalizedText;
}

export interface GeneratedQuestion {
  id: string;
  monarch: Monarch;
  focus: QuestionFocus;
  type: QuestionType;
  prompt: LocalizedText;
  options?: McqOption[];
  correctOptionId?: string;
  correctYear?: number;
  minYear?: number;
  maxYear?: number;
  summary: LocalizedText;
  wikipediaEnUrl: string;
  wikipediaKaUrl: string;
}

export interface WikiSummaryEntry {
  title: string;
  extract: string;
  url: string;
}

export interface CachedMonarchWiki {
  en?: WikiSummaryEntry;
  ka?: WikiSummaryEntry;
}

export interface QuestionResult {
  questionId: string;
  monarchId: string;
  monarchName: LocalizedText;
  reignLabel: LocalizedText;
  landmarkName: LocalizedText;
  isEraLandmark: boolean;
  factionName: LocalizedText;
  summary: LocalizedText;
  type: QuestionType;
  isCorrect: boolean;
  isPerfect: boolean;
  timedOut: boolean;
  pointsEarned: number;
  timeRemainingSec: number;
  comboAtAnswer: number;
  guessedYear?: number;
  correctYear?: number;
  yearDiff?: number;
  selectedOptionLabel?: LocalizedText;
  correctOptionLabel?: LocalizedText;
  wikipediaEnUrl: string;
  wikipediaKaUrl: string;
}

export interface DailyRecord {
  dateKey: string;
  totalScore: number;
  correctCount: number;
  maxCombo: number;
  results: QuestionResult[];
  completedAt: string;
}

export interface ArchiveRecordSummary {
  dateKey: string;
  totalScore: number;
  correctCount: number;
  completedAt: string;
}

export interface StoredState {
  language: Language;
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  dailyStreak: number;
  lastCompletedDateKey: string | null;
  bestScore: number;
  todayRecord: DailyRecord | null;
  archiveRecords: Record<string, ArchiveRecordSummary>;
  unlockedKingIds: string[];
  currentRoomCode: string;
}

export interface CommonsLandmarkPhoto {
  thumbUrl: string;
  filePageUrl: string;
  author: string;
  licenseName: string;
  title: string;
}

export type MonarchHeadgear =
  | 'byzantine_crown'
  | 'diadem'
  | 'wolf_helmet'
  | 'royal_veil'
  | 'fresco_halo'
  | 'chokha_crown';

export type MonarchBeardStyle = 'full' | 'short' | 'mustache' | 'none';

export interface MonarchPortraitTraits {
  headgear: MonarchHeadgear;
  beard: MonarchBeardStyle;
  isFemale: boolean;
  robePrimary: string;
  robeAccent: string;
}

export interface MonarchGroundingSource {
  title: string;
  url: string;
}

export interface MonarchPortraitServerResult {
  monarchId: string;
  photoDataUrl: string | null;
  sourceKind: 'wikipedia+google' | 'wikipedia' | 'commons' | 'historical-pixel';
  wikipediaUrl: string;
  commonsFilePageUrl?: string;
  author?: string;
  licenseName?: string;
  googleSources: MonarchGroundingSource[];
  traits: MonarchPortraitTraits;
}
