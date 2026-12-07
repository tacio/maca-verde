/**
 * The Manobra drill (J6, docs/design/05-mind.md):
 *
 *   Situation → Elevate → Notice → Freeze → Sigh → Reply → Sim, e…
 *
 * Read the situation, raise the pulse while picturing it, name the feeling
 * and the urge, hold still, breathe it down, pick the manobra among the traps,
 * then answer a few lines aloud with "Sim, e…". Elevate is left out after a
 * workout (the pulse is already up). Content is pt-BR; the chrome is English.
 * Pure; unit-tested in drill.test.ts.
 */

import { SEED_INVITES } from '../data/invites';
import { SEED_SITUATIONS } from '../data/situations';
import type { Desvio, DrillLog, Invite, Situation } from '../domain/types';

export const DRILL_STEPS = ['situation', 'elevate', 'notice', 'freeze', 'sigh', 'reply', 'yes-and'] as const;
export type DrillStep = (typeof DRILL_STEPS)[number];

export const isDrillStep = (s: string | undefined): s is DrillStep => (DRILL_STEPS as readonly string[]).includes(s ?? '');

/** Steps that run out on their own (P12: no skipping, no primary). */
export const TIMED_STEPS: readonly DrillStep[] = ['elevate', 'freeze', 'sigh', 'yes-and'];
export const isTimed = (s: DrillStep): boolean => TIMED_STEPS.includes(s);

/** Timed steps, in seconds. */
export const ELEVATE_SECONDS = 30;
export const FREEZE_SECONDS = 20;

/** The drill's steps (after a workout: without Elevate), starting at `from`. */
export function drillSteps(afterWorkout = false, from?: DrillStep): DrillStep[] {
  const all = DRILL_STEPS.filter((s) => !(afterWorkout && s === 'elevate'));
  const i = from ? all.indexOf(from) : 0;
  return all.slice(Math.max(0, i));
}

export function nextStep(steps: readonly DrillStep[], step: DrillStep): DrillStep | null {
  const i = steps.indexOf(step);
  return i >= 0 && i + 1 < steps.length ? steps[i + 1] : null;
}

export interface StepCopy {
  title: string;
  /** One instruction line (P10). */
  line: string;
  /** The science, behind "Why?". */
  why: string;
  /** Spoken when the step starts (English voice). */
  say: string;
}

export const STEP_COPY: Record<DrillStep, StepCopy> = {
  situation: {
    title: 'The situation',
    line: 'Read it as if it were happening now.',
    why: 'Rehearsing your own hard moments, in the language you argue in, is what makes the new reply come out when it counts.',
    say: 'Read the situation as if it were happening now.',
  },
  elevate: {
    title: 'Raise your pulse',
    line: 'Jump rope or burpees, hard, for 30 s. Keep the scene in mind.',
    why: 'A racing heart is what a fight feels like. Raising it on purpose lets you rehearse staying calm inside that surge.',
    say: 'Raise your heart rate, thirty seconds. Keep the scene in mind.',
  },
  notice: {
    title: 'Notice',
    line: 'Name the feeling, and what you feel like saying.',
    why: 'Putting a feeling into words dampens the alarm in the brain (affect labeling), and people with finer words for anger act on it less. The urge is the thought about to become a sentence.',
    say: 'Notice. Name the feeling, and the urge.',
  },
  freeze: {
    title: 'Freeze',
    line: "Don't speak, don't react. Let your jaw and shoulders drop.",
    why: 'Holding back a reaction while your heart pounds trains the brake: you notice the surge without acting on it.',
    say: "Freeze. Don't react. Let your jaw and shoulders drop.",
  },
  sigh: {
    title: 'Sigh',
    line: 'Two inhales through the nose, one long exhale.',
    why: 'Exhale-focused breathing (the cyclic sigh) lowers arousal fastest: the second inhale reopens the lungs, the long exhale slows the heart.',
    say: 'Sigh. Two inhales through the nose, one long exhale.',
  },
  reply: {
    title: 'Your reply',
    line: 'Which one is the manobra?',
    why: 'Each trap is a desvio: controlling, invalidating or judging. Seeing why a reply goes wrong, with your pulse still up, is the feedback that makes rehearsal work.',
    say: 'Choose the reply that steers, not the one that crashes.',
  },
  'yes-and': {
    title: 'Sim, e…',
    line: 'Answer each line aloud, starting with “Sim, e…”.',
    why: '“Sim” accepts that her view is real for her; it is not agreement. “E” adds yours without erasing hers. Saying it aloud, without time to prepare, trains the reply itself, as improv does. Caught a “mas”? Start over.',
    say: 'Answer each line out loud. Yes, and.',
  },
};

/* --- the sigh ----------------------------------------------------------------- */

export type SighPhase = 'ready' | 'inhale' | 'topup' | 'exhale' | 'done';

/** Lead-in so the step's spoken intro ends before the first breath. */
export const SIGH_READY_MS = 4000;
export const SIGH_CYCLES = 3;
export const SIGH_PHASE_MS: Record<'inhale' | 'topup' | 'exhale', number> = { inhale: 2000, topup: 1000, exhale: 6000 };
const CYCLE_MS = SIGH_PHASE_MS.inhale + SIGH_PHASE_MS.topup + SIGH_PHASE_MS.exhale;
export const SIGH_TOTAL_MS = SIGH_READY_MS + SIGH_CYCLES * CYCLE_MS;

export const SIGH_WORD: Record<'inhale' | 'topup' | 'exhale', string> = { inhale: 'In', topup: 'Once more', exhale: 'Out, slowly' };

export interface SighState {
  phase: SighPhase;
  /** 1-based; 0 during the lead-in. */
  cycle: number;
}

/** Where the breathing guide is `ms` after the sigh step started. */
export function sighAt(ms: number): SighState {
  if (ms < SIGH_READY_MS) return { phase: 'ready', cycle: 0 };
  const t = ms - SIGH_READY_MS;
  const cycle = Math.floor(t / CYCLE_MS);
  if (cycle >= SIGH_CYCLES) return { phase: 'done', cycle: SIGH_CYCLES };
  const inCycle = t - cycle * CYCLE_MS;
  const phase = inCycle < SIGH_PHASE_MS.inhale ? 'inhale' : inCycle < SIGH_PHASE_MS.inhale + SIGH_PHASE_MS.topup ? 'topup' : 'exhale';
  return { phase, cycle: cycle + 1 };
}

/* --- Sim, e… ------------------------------------------------------------------ */

/** Lead-in for the spoken intro, then per line: a read, then an answer aloud. */
export const YES_AND_READY_MS = 4000;
export const YES_AND_READ_MS = 3000;
export const YES_AND_ANSWER_MS = 9000;
const LINE_MS = YES_AND_READ_MS + YES_AND_ANSWER_MS;
/** Invites drawn per drill (her line from the situation comes first, when there is one). */
export const YES_AND_INVITES = 3;

export const yesAndTotalMs = (lines: number): number => YES_AND_READY_MS + lines * LINE_MS;

export type YesAndPhase = 'ready' | 'read' | 'answer' | 'done';

export interface YesAndState {
  phase: YesAndPhase;
  /** 0-based line; during the lead-in, 0. */
  line: number;
  /** ms left in the current phase. */
  leftMs: number;
}

export function yesAndAt(ms: number, lines: number): YesAndState {
  if (ms < YES_AND_READY_MS) return { phase: 'ready', line: 0, leftMs: YES_AND_READY_MS - ms };
  const t = ms - YES_AND_READY_MS;
  const line = Math.floor(t / LINE_MS);
  if (line >= lines) return { phase: 'done', line: Math.max(0, lines - 1), leftMs: 0 };
  const inLine = t - line * LINE_MS;
  return inLine < YES_AND_READ_MS
    ? { phase: 'read', line, leftMs: YES_AND_READ_MS - inLine }
    : { phase: 'answer', line, leftMs: LINE_MS - inLine };
}

/** The lines of the round: her line from the situation, then the invites. */
export function yesAndLines(s: Situation, invites: readonly Invite[]): string[] {
  return [...(s.herLine ? [s.herLine] : []), ...invites.map((i) => i.text)];
}

/* --- choosing what to rehearse -------------------------------------------------- */

export interface Practised {
  /** Situation or invite id → last unix it was practised. */
  last: Map<string, number>;
  /** The latest drill's situation and invites. */
  latestSituation?: string;
  latestInvites: string[];
}

export function practised(drills: readonly DrillLog[]): Practised {
  const last = new Map<string, number>();
  let latest: DrillLog | undefined;
  for (const d of drills) {
    for (const id of [d.scenarioId, ...(d.inviteIds ?? [])]) if (id) last.set(id, Math.max(last.get(id) ?? -Infinity, d.unix));
    if (!latest || d.unix > latest.unix) latest = d;
  }
  return { last, latestSituation: latest?.scenarioId, latestInvites: latest?.inviteIds ?? [] };
}

/** Personal situations count double in the draw. */
export const PERSONAL_WEIGHT = 2;

/**
 * The situation to rehearse: never the latest one (when there's a choice),
 * among the least recently practised third (at least 3), drawn with personal
 * ones counting double.
 */
export function pickSituation(all: readonly Situation[], p: Practised, rand: () => number = Math.random): Situation {
  const pool = all.length > 1 ? all.filter((s) => s.id !== p.latestSituation) : [...all];
  const lastOf = (s: Situation) => p.last.get(s.id) ?? -Infinity;
  const oldest = [...pool].sort((a, b) => lastOf(a) - lastOf(b) || a.id.localeCompare(b.id));
  const n = Math.min(oldest.length, Math.max(3, Math.ceil(pool.length / 3)));
  // Ties at the cut stay in: every never-practised situation can be drawn.
  const cut = lastOf(oldest[n - 1]);
  const candidates = oldest.filter((s, i) => i < n || lastOf(s) === cut);
  const weight = (s: Situation) => (s.source === 'personal' ? PERSONAL_WEIGHT : 1);
  const total = candidates.reduce((t, s) => t + weight(s), 0);
  let r = rand() * total;
  for (const s of candidates) {
    r -= weight(s);
    if (r < 0) return s;
  }
  return candidates[candidates.length - 1];
}

/** `n` distinct invites, avoiding the latest drill's when there are enough. */
export function pickInvites(all: readonly Invite[], p: Practised, n = YES_AND_INVITES, rand: () => number = Math.random): Invite[] {
  const fresh = all.filter((i) => !p.latestInvites.includes(i.id));
  const pool = fresh.length >= n ? [...fresh] : [...all];
  const out: Invite[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.min(pool.length - 1, Math.floor(rand() * pool.length)), 1)[0]);
  return out;
}

/** Built-in and personal content together. */
export const allSituations = (personal: readonly Situation[]): Situation[] => [...personal, ...SEED_SITUATIONS];
export const allInvites = (personal: readonly Invite[]): Invite[] => [...personal, ...SEED_INVITES];

/* --- the reply ------------------------------------------------------------------ */

export interface ReplyOption {
  text: string;
  /** null = the manobra. */
  desvio: Desvio | null;
}

/** The manobra and the traps, shuffled (so the answer isn't always in the same place). */
export function replyOptions(s: Situation, rand: () => number = Math.random): ReplyOption[] {
  const opts: ReplyOption[] = [{ text: s.reply, desvio: null }, ...s.traps.map((t) => ({ text: t.text, desvio: t.desvio }))];
  for (let i = opts.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [opts[i], opts[j]] = [opts[j], opts[i]];
  }
  return opts;
}

/* --- the log ---------------------------------------------------------------------- */

export interface DrillOutcome {
  afterWorkout: boolean;
  /** Seconds actually held in Freeze. */
  freezeSeconds: number;
  situationId: string;
  /** The desvio of the reply chosen; null = the manobra. */
  chosen: Desvio | null;
  emotion?: string;
  urges?: string[];
  inviteIds?: string[];
}

export function buildDrillLog(o: DrillOutcome, id: string, unix: number): DrillLog {
  const log: DrillLog = {
    id,
    unix,
    drillType: 'manobra',
    heartRateState: o.afterWorkout ? 'elevated_post_hiit' : 'resting',
    pauseSecondsAchieved: Math.max(0, Math.round(o.freezeSeconds)),
    scenarioId: o.situationId,
    impulseResisted: o.chosen === null,
  };
  if (o.chosen) log.chosenDesvio = o.chosen;
  if (o.emotion) log.emotion = o.emotion;
  if (o.urges?.length) log.urges = o.urges;
  if (o.inviteIds?.length) log.inviteIds = o.inviteIds;
  return log;
}
