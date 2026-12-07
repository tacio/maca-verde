import { describe, expect, it } from 'vitest';
import { buildSituation, draftFromReview, draftFromSituation, emptySituationDraft } from './situationDraft';

describe('situation drafts', () => {
  it('needs a context, the usual reply with its desvio, and the manobra', () => {
    expect(buildSituation(emptySituationDraft(), 'p', 1)).toEqual({ ok: false, problems: ['context', 'usual', 'desvio', 'reply'] });
    const d = { ...emptySituationDraft(), context: ' Ela chega ', usual: 'Não esquenta', desvio: 'invalidate' as const, reply: 'Quer desabafar?', other: 'x' };
    expect(buildSituation(d, 'p', 1)).toEqual({ ok: false, problems: ['other_desvio'] });
  });

  it('builds a personal situation, leaving out empty optional fields; round-trips through the draft', () => {
    const d = { ...emptySituationDraft(), context: ' Ela chega ', usual: 'Não esquenta', desvio: 'invalidate' as const, reply: 'Quer desabafar?', tip: ' ' };
    const r = buildSituation(d, 'p-1', 9);
    expect(r).toEqual({
      ok: true,
      situation: { id: 'p-1', source: 'personal', context: 'Ela chega', reply: 'Quer desabafar?', traps: [{ text: 'Não esquenta', desvio: 'invalidate' }], createdUnix: 9 },
    });
    if (r.ok) expect(buildSituation(draftFromSituation(r.situation), 'p-1', 9)).toEqual(r);
  });

  it('a review becomes a draft: what happened, what I said and its desvio, the if-then, the wished reply', () => {
    const d = draftFromReview(
      { id: 'v', unix: 1, incident: true, what: 'Ela mudou o plano', said: 'Você sempre faz isso', desvio: 'judge', ifThen: 'Se sentir calor, pergunto' },
      'Fiquei frustrado, podemos combinar antes?',
    );
    expect(d).toMatchObject({ context: 'Ela mudou o plano', usual: 'Você sempre faz isso', desvio: 'judge', ifThen: 'Se sentir calor, pergunto', reply: 'Fiquei frustrado, podemos combinar antes?' });
    expect(draftFromReview({ id: 'v', unix: 1, incident: true, desvio: 'none' }, '').desvio).toBeNull();
  });
});
