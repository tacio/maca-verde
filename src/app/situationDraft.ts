/**
 * Personal situations (05-mind): the editor's working copy and the review →
 * situation conversion. Pure; unit-tested in situationDraft.test.ts.
 */

import type { Desvio, ReviewLog, Situation } from '../domain/types';

export interface SituationDraft {
  context: string;
  herLine: string;
  /** What I tend to say, and its desvio. */
  usual: string;
  desvio: Desvio | null;
  /** A second trap, optional. */
  other: string;
  otherDesvio: Desvio | null;
  reply: string;
  tip: string;
  ifThen: string;
}

export const emptySituationDraft = (): SituationDraft => ({
  context: '',
  herLine: '',
  usual: '',
  desvio: null,
  other: '',
  otherDesvio: null,
  reply: '',
  tip: '',
  ifThen: '',
});

export function draftFromSituation(s: Situation): SituationDraft {
  const [first, second] = s.traps;
  return {
    context: s.context,
    herLine: s.herLine ?? '',
    usual: first?.text ?? '',
    desvio: first?.desvio ?? null,
    other: second?.text ?? '',
    otherDesvio: second?.desvio ?? null,
    reply: s.reply,
    tip: s.tip ?? '',
    ifThen: s.ifThen ?? '',
  };
}

export type SituationProblem = 'context' | 'usual' | 'desvio' | 'reply' | 'other_desvio';

export const SITUATION_PROBLEM_TEXT: Record<SituationProblem, string> = {
  context: 'Describe the situation',
  usual: 'Write what you tend to say',
  desvio: 'Pick its desvio',
  reply: 'Write the manobra',
  other_desvio: 'Pick the desvio of the second trap',
};

/** The situation for a draft, or what's missing. Text is trimmed; empty optional fields are left out. */
export function buildSituation(
  d: SituationDraft,
  id: string,
  createdUnix: number,
): { ok: true; situation: Situation } | { ok: false; problems: SituationProblem[] } {
  const t = (s: string) => s.trim();
  const problems: SituationProblem[] = [];
  if (!t(d.context)) problems.push('context');
  if (!t(d.usual)) problems.push('usual');
  if (!d.desvio) problems.push('desvio');
  if (!t(d.reply)) problems.push('reply');
  if (t(d.other) && !d.otherDesvio) problems.push('other_desvio');
  if (problems.length || !d.desvio) return { ok: false, problems };
  const s: Situation = {
    id,
    source: 'personal',
    context: t(d.context),
    reply: t(d.reply),
    traps: [{ text: t(d.usual), desvio: d.desvio }, ...(t(d.other) && d.otherDesvio ? [{ text: t(d.other), desvio: d.otherDesvio }] : [])],
    createdUnix,
  };
  if (t(d.herLine)) s.herLine = t(d.herLine);
  if (t(d.tip)) s.tip = t(d.tip);
  if (t(d.ifThen)) s.ifThen = t(d.ifThen);
  return { ok: true, situation: s };
}

/**
 * "Treinar essa situação": a draft from an incident review. What happened is
 * the context, what I said the usual trap (with its desvio), the if-then the
 * tip; the manobra is what I wish I had said.
 */
export function draftFromReview(r: ReviewLog, wished: string): SituationDraft {
  return {
    ...emptySituationDraft(),
    context: r.what ?? '',
    usual: r.said ?? '',
    desvio: r.desvio && r.desvio !== 'none' ? r.desvio : null,
    reply: wished,
    ifThen: r.ifThen ?? '',
  };
}
