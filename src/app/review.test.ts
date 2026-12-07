import { describe, expect, it } from 'vitest';
import { buildReview, emptyReviewDraft } from './review';

const incident = () => ({ ...emptyReviewDraft(), incident: true, what: ' Ela mudou o plano ', desvio: 'judge' as const, noticed: 'after' as const });

describe('evening review', () => {
  it('first, the question; a calm day needs one thing done well', () => {
    expect(buildReview(emptyReviewDraft(), 'v', 1, 'p')).toEqual({ ok: false, problems: ['incident'] });
    expect(buildReview({ ...emptyReviewDraft(), incident: false }, 'v', 1, 'p')).toEqual({ ok: false, problems: ['good'] });
    expect(buildReview({ ...emptyReviewDraft(), incident: false, good: 'asked', note: ' ' }, 'v', 1, 'p')).toEqual({
      ok: true,
      review: { id: 'v', unix: 1, incident: false, good: 'asked' },
    });
  });

  it('an incident needs what happened, the desvio and when it was noticed; the rest is optional', () => {
    expect(buildReview({ ...emptyReviewDraft(), incident: true }, 'v', 1, 'p')).toEqual({ ok: false, problems: ['what', 'desvio', 'noticed'] });
    expect(buildReview({ ...incident(), emotion: 'irritado', repaired: 'later' }, 'v', 1, 'p')).toEqual({
      ok: true,
      review: { id: 'v', unix: 1, incident: true, what: 'Ela mudou o plano', desvio: 'judge', noticed: 'after', emotion: 'irritado', repaired: 'later' },
    });
  });

  it('"Treinar essa situação" makes a personal situation from it', () => {
    expect(buildReview({ ...incident(), train: true }, 'v', 1, 'p')).toEqual({ ok: false, problems: ['said', 'wished'] });
    expect(buildReview({ ...incident(), desvio: 'none', train: true, said: 'a', wished: 'b' }, 'v', 1, 'p')).toEqual({
      ok: false,
      problems: ['train_desvio'],
    });
    const r = buildReview({ ...incident(), train: true, said: 'Você sempre muda tudo', wished: 'Fiquei frustrado. Podemos combinar antes?', ifThen: 'Se X, então Y' }, 'v', 7, 'p-1');
    expect(r.ok && r.review.situationId).toBe('p-1');
    expect(r.ok && r.situation).toEqual({
      id: 'p-1',
      source: 'personal',
      context: 'Ela mudou o plano',
      reply: 'Fiquei frustrado. Podemos combinar antes?',
      traps: [{ text: 'Você sempre muda tudo', desvio: 'judge' }],
      ifThen: 'Se X, então Y',
      createdUnix: 7,
    });
  });
});
