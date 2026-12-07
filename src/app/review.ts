/**
 * Revisão da noite (J13, docs/design/05-mind.md): the form's working copy and
 * the log (plus, optionally, a personal situation to rehearse). Pure;
 * unit-tested in review.test.ts.
 */

import type { Desvio, GoodThing, Noticed, Repaired, ReviewLog, Situation } from '../domain/types';
import { buildSituation, draftFromReview } from './situationDraft';

export interface ReviewDraft {
  incident: boolean | null;
  good: GoodThing | null;
  note: string;
  what: string;
  emotion: string | null;
  thought: string;
  said: string;
  desvio: Desvio | 'none' | null;
  noticed: Noticed | null;
  repaired: Repaired | null;
  ifThen: string;
  /** "Treinar essa situação" and what I wish I had said. */
  train: boolean;
  wished: string;
}

export const emptyReviewDraft = (): ReviewDraft => ({
  incident: null,
  good: null,
  note: '',
  what: '',
  emotion: null,
  thought: '',
  said: '',
  desvio: null,
  noticed: null,
  repaired: null,
  ifThen: '',
  train: false,
  wished: '',
});

export type ReviewProblem = 'incident' | 'good' | 'what' | 'desvio' | 'noticed' | 'said' | 'wished' | 'train_desvio';

export const REVIEW_PROBLEM_TEXT: Record<ReviewProblem, string> = {
  incident: 'Answer the first question',
  good: 'Pick one thing',
  what: 'Say what happened',
  desvio: 'Pick the desvio, or none',
  noticed: 'Pick when you noticed',
  said: 'Write what you said, to rehearse it',
  wished: 'Write what you wish you had said',
  train_desvio: 'A situation to rehearse needs a desvio',
};

export type ReviewResult = { ok: true; review: ReviewLog; situation?: Situation } | { ok: false; problems: ReviewProblem[] };

/** The review to store (and the situation to rehearse, when asked), or what's missing. */
export function buildReview(d: ReviewDraft, id: string, unix: number, situationId: string): ReviewResult {
  const t = (s: string) => s.trim();
  if (d.incident === null) return { ok: false, problems: ['incident'] };
  if (!d.incident) {
    if (!d.good) return { ok: false, problems: ['good'] };
    const review: ReviewLog = { id, unix, incident: false, good: d.good };
    if (t(d.note)) review.note = t(d.note);
    return { ok: true, review };
  }
  const problems: ReviewProblem[] = [];
  if (!t(d.what)) problems.push('what');
  if (!d.desvio) problems.push('desvio');
  if (!d.noticed) problems.push('noticed');
  if (d.train) {
    if (!t(d.said)) problems.push('said');
    if (!t(d.wished)) problems.push('wished');
    if (d.desvio === 'none') problems.push('train_desvio');
  }
  if (problems.length || !d.desvio || !d.noticed) return { ok: false, problems };
  const review: ReviewLog = { id, unix, incident: true, what: t(d.what), desvio: d.desvio, noticed: d.noticed };
  if (d.emotion) review.emotion = d.emotion;
  if (t(d.thought)) review.thought = t(d.thought);
  if (t(d.said)) review.said = t(d.said);
  if (d.repaired) review.repaired = d.repaired;
  if (t(d.ifThen)) review.ifThen = t(d.ifThen);
  if (!d.train) return { ok: true, review };
  const s = buildSituation(draftFromReview(review, t(d.wished)), situationId, unix);
  if (!s.ok) return { ok: false, problems: ['wished'] };
  review.situationId = situationId;
  return { ok: true, review, situation: s.situation };
}
