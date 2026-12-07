/**
 * Domain types for the redesign (docs/design/00-brief.md, 02-workflows.md §3, §7).
 *
 * Time: every stamp is Unix seconds; days are daykeep day numbers computed
 * with the user's DayConfig (src/time/daykeep.ts). No civil dates.
 */

import type { DayConfig } from '../time/daykeep';

export type { DayConfig } from '../time/daykeep';

/* --- content (src/data: exercises, routines, scenarios) ------------------ */

export type EquipmentType = 'rope' | 'door_bar' | 'bodyweight';
export type GoalTarget = 'posture' | 'belly_fat' | 'cardio' | 'hybrid';
export type WorkoutProtocol = 'tabata' | 'emom' | 'amrap' | 'pyramid' | 'circuit';

export interface Exercise {
  id: string;
  name: string;
  targets: GoalTarget[];
  equipment: EquipmentType;
  difficulty: 1 | 2 | 3 | 4 | 5;
  description: string;
  /** Long-form notes from the original library; newer, lesson-taught exercises leave them out. */
  textNeckCue?: string;
  postureBenefit?: string;
  bellyBurnBenefit?: string;
  cardioBenefit?: string;
  formPoints: string[];
  defaultWorkSeconds: number;
  defaultRestSeconds: number;
  cadenceTip?: string;
  targetMuscles?: string[];
}

/* --- lessons (P14, docs/design/04-curriculum.md) ------------------------- */

/** Camera angles a lesson picture can show. */
export type LessonView = 'side' | 'front' | 'top' | 'diagonal';

export interface LessonStep {
  /** One instruction, ≤ 2 lines on the lesson screen. */
  text: string;
  /** Angles this step has a picture for, first = default; never empty. */
  views: LessonView[];
}

/** The lesson that introduces one exercise (keyed by exercise id). */
export interface Lesson {
  exerciseId: string;
  /** Exercises this one combines; each has its own earlier lesson. */
  parts: string[];
  /** Ends with the "try it" step. */
  steps: LessonStep[];
}

export interface WorkoutExerciseItem {
  exerciseId: string;
  workSeconds: number;
  restSeconds: number;
  repsGoal?: number;
  targetIntensity?: 'Sprint' | 'High' | 'Moderate' | 'Hold / Controlled';
}

export interface WorkoutRoutine {
  id: string;
  title: string;
  subtitle: string;
  protocol: WorkoutProtocol;
  description: string;
  primaryGoal: GoalTarget;
  exercises: WorkoutExerciseItem[];
  rounds: number;
  roundRestSeconds: number;
  prepSeconds: number;
  estimatedCalories: number;
  estimatedDurationMinutes: number;
  isDailyRecommended?: boolean;
  levelRequired?: number;
}

/* --- mind (docs/design/05-mind.md; content in pt-BR) ------------------- */

/** The three ways a reply goes wrong: controlling, invalidating, judging. */
export type Desvio = 'control' | 'invalidate' | 'judge';
export const DESVIOS: readonly Desvio[] = ['control', 'invalidate', 'judge'];

/** A reply that falls into a desvio. */
export interface Trap {
  text: string;
  desvio: Desvio;
}

/**
 * Where a situation or invite came from: written in the app (editor, evening
 * review) or imported from the user's Google Sheet (storage/sheet.ts; an
 * import replaces every `sheet` one). The app ships none: they live only in
 * the user's data (the repo is public).
 */
export type ContentSource = 'app' | 'sheet';

/** A situation to rehearse in the drill. */
export interface Situation {
  id: string;
  source: ContentSource;
  /** What's going on. */
  context: string;
  /** What she says, when there's a line. */
  herLine?: string;
  /** The manobra: the reply to rehearse. */
  reply: string;
  /** What I tend to say, labelled; never empty. The first one is the usual trap. */
  traps: Trap[];
  tip?: string;
  /** "Se ___, então ___" (from a review). */
  ifThen?: string;
  createdUnix?: number;
}

/** A short offer she might make, answered aloud with "Sim, e…". */
export interface Invite {
  id: string;
  source: ContentSource;
  text: string;
  createdUnix?: number;
}

/* --- mood ---------------------------------------------------------------- */

export type ValenceType = 'great' | 'good' | 'neutral' | 'frustrated' | 'exhausted' | 'anxious';

export interface HALTState {
  hungry: boolean;
  angry: boolean;
  lonely: boolean;
  tired: boolean;
}

export type SomaticTensionArea = 'jaw' | 'neck_shoulders' | 'chest' | 'stomach' | 'hands';

/* --- settings ----------------------------------------------------------- */

export interface DriveSettings {
  clientId: string;
  autoBackup: boolean;
  lastBackupUnix?: number;
}

export interface Settings {
  config: DayConfig;
  /** "After I ___, I train." (P4) */
  anchor: string;
  sound: boolean;
  voice: boolean;
  drive: DriveSettings;
  /** Set when onboarding finishes; absent means onboarding is due. */
  onboardedUnix?: number;
  /** The last cycle whose clean-cycle moment was shown (P13); each shows once. */
  cleanCycleShown?: number;
}

/* --- plan --------------------------------------------------------------- */

export interface WorkoutTargets {
  totalSeconds?: number;
  rounds?: number;
  hangSeconds?: number;
  ropeTurns?: number;
}

export type TargetMetric = keyof WorkoutTargets;
export const TARGET_METRICS: readonly TargetMetric[] = ['totalSeconds', 'rounds', 'hangSeconds', 'ropeTurns'];

export interface WorkoutItem {
  id: string;
  kind: 'workout';
  routineId: string;
  targets: WorkoutTargets;
}

export interface RestItem {
  id: string;
  kind: 'rest';
  /** e.g. 'meditation', 'silence' */
  restKind: string;
  durationSeconds: number;
}

export interface MoodItem {
  id: string;
  kind: 'mood';
  count: number;
}

export interface DrillItem {
  id: string;
  kind: 'drill';
  count: number;
}

/** A lesson that introduces one exercise (P14); ≤ 1 per day. */
export interface LearnItem {
  id: string;
  kind: 'learn';
  /** Exercise id the lesson teaches. */
  skillId: string;
}

/**
 * Approving the next cycle: an obligatory item on every cycle's last day
 * (day 10c+9 requires cycle c+1). Derived by the record, never stored in a
 * plan or a template, never added in the day editor.
 */
export interface PlanCycleItem {
  id: string;
  kind: 'plan-cycle';
  /** The cycle to approve. */
  cycle: number;
}

/** Revisão da noite (05-mind): one review satisfies it. */
export interface ReviewItem {
  id: string;
  kind: 'review';
}

/** Olhar de fora (05-mind): one reappraisal writing satisfies it. */
export interface ReappraisalItem {
  id: string;
  kind: 'reappraisal';
}

export type PlanItem = WorkoutItem | RestItem | MoodItem | DrillItem | ReviewItem | ReappraisalItem | LearnItem | PlanCycleItem;
export type PlanItemKind = PlanItem['kind'];

export interface DayPlan {
  day: number;
  items: PlanItem[];
  updatedUnix: number;
}

export interface CycleApproval {
  cycle: number;
  approvedUnix: number;
}

/** 10 slots indexed by the last digit of the day number; an empty slot is []. */
export type Template = PlanItem[][];

/* --- logs --------------------------------------------------------------- */

/** A workout session belongs to the day of its end moment. */
export interface WorkoutSession {
  id: string;
  routineId: string;
  startUnix: number;
  endUnix: number;
  /** false when ended early: such a session never satisfies a plan item. */
  completedFull: boolean;
  totalSeconds: number;
  roundsCompleted: number;
  totalRounds: number;
  hangSeconds?: number;
  ropeTurns?: number;
  /** Effort, 0–1 (tap scale, 2 decimals). */
  rpe: number;
  /** Neck tension, 0 (none) – 1 (worst), 2 decimals. */
  neck: number;
  estimatedCalories: number;
}

/** A rest practice session belongs to the day of its end moment. */
export interface RestSession {
  id: string;
  restKind: string;
  startUnix: number;
  endUnix: number;
  durationSeconds: number;
  completedFull: boolean;
}

/** A mood check belongs to the day of its `unix`. */
export interface MoodCheck {
  id: string;
  unix: number;
  valence: ValenceType;
  halt: HALTState;
  /** 0 (drained) – 1 (charged), 2 decimals. */
  energy?: number;
  tension?: SomaticTensionArea[];
  /** 0 (rarely) – 1 (every time) paused before speaking, 2 decimals. */
  speakingRating?: number;
  notes?: string;
  /** A pt-BR emotion word (src/data/emotions.ts). */
  emotion?: string;
  /** Urge ids (src/data/emotions.ts URGES). */
  urges?: string[];
}

/** A drill belongs to the day of its `unix`. */
export interface DrillLog {
  id: string;
  unix: number;
  /** `manobra` since day 14377; the others are the legacy drill's. */
  drillType: 'high_hr_pause' | 'speech_filter' | 'physiological_sigh' | 'manobra';
  heartRateState: 'elevated_post_hiit' | 'resting';
  pauseSecondsAchieved: number;
  /** The situation rehearsed (a legacy scenario id on old logs). */
  scenarioId?: string;
  /** Chose the manobra. */
  impulseResisted: boolean;
  reflection?: string;
  emotion?: string;
  urges?: string[];
  /** The desvio of the trap chosen, when one was. */
  chosenDesvio?: Desvio;
  inviteIds?: string[];
}

/** When the slide was noticed: before saying it, in the middle, after, or only when she said so. */
export type Noticed = 'before' | 'during' | 'after' | 'told';
export const NOTICED: readonly Noticed[] = ['before', 'during', 'after', 'told'];
export type Repaired = 'yes' | 'no' | 'later';
export const REPAIRED: readonly Repaired[] = ['yes', 'no', 'later'];
export type GoodThing = 'validated' | 'asked' | 'accepted' | 'apologized' | 'other';
export const GOOD_THINGS: readonly GoodThing[] = ['validated', 'asked', 'accepted', 'apologized', 'other'];

/** Revisão da noite; belongs to the day of its `unix`. Free text is pt-BR, as typed. */
export interface ReviewLog {
  id: string;
  unix: number;
  /** A hard moment with her today. */
  incident: boolean;
  /** No incident: one thing done well. */
  good?: GoodThing;
  note?: string;
  /** Incident: a mini chain analysis. */
  what?: string;
  emotion?: string;
  thought?: string;
  said?: string;
  desvio?: Desvio | 'none';
  noticed?: Noticed;
  repaired?: Repaired;
  ifThen?: string;
  /** The personal situation made from it ("Treinar essa situação"). */
  situationId?: string;
}

/** Olhar de fora (Finkel et al. 2013); belongs to the day of its `unix`. */
export interface ReappraisalLog {
  id: string;
  unix: number;
  /** The last disagreement, seen by a neutral observer. */
  view: string;
  /** What gets in the way of seeing it like that. */
  obstacles: string;
  /** How to see it like that next time. */
  next: string;
}

/** A completed lesson; belongs to the day of its `unix`. */
export interface LessonLog {
  id: string;
  skillId: string;
  unix: number;
}

export type JustificationReason = 'plan_too_big' | 'time' | 'energy' | 'pain' | 'forgot' | 'other';
export const JUSTIFICATION_REASONS: readonly JustificationReason[] = [
  'plan_too_big',
  'time',
  'energy',
  'pain',
  'forgot',
  'other',
];

export interface Justification {
  day: number;
  reason: JustificationReason;
  text: string;
  unix: number;
}

/* --- all data ----------------------------------------------------------- */

export interface AppData {
  settings: Settings;
  template: Template;
  cycles: CycleApproval[];
  plans: DayPlan[];
  sessions: WorkoutSession[];
  rests: RestSession[];
  moods: MoodCheck[];
  drills: DrillLog[];
  justifications: Justification[];
  /** Completed lessons (P14). */
  lessons: LessonLog[];
  /** Custom routines (built-ins live in src/data/routines.ts). */
  routines: WorkoutRoutine[];
  /** The user's situations and invites (none built in); never in the repo. */
  situations: Situation[];
  invites: Invite[];
  reviews: ReviewLog[];
  reappraisals: ReappraisalLog[];
}

/** The parts of AppData the record is derived from. */
export type RecordData = Pick<
  AppData,
  'cycles' | 'plans' | 'sessions' | 'rests' | 'moods' | 'drills' | 'justifications' | 'lessons' | 'reviews' | 'reappraisals'
>;
