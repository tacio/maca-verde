import { useState, type ReactNode } from 'react';
import { DESVIO_LABEL, GOOD_THING_LABEL, HARD_WORDS, NOTICED_LABEL, REPAIRED_LABEL } from '../../data/emotions';
import { DESVIOS, GOOD_THINGS, NOTICED, REPAIRED, type Desvio } from '../../domain/types';
import { nowUnix } from '../../time/clock';
import { Button } from '../../ui/Button';
import { Checkbox } from '../../ui/Checkbox';
import { ChipGroup } from '../../ui/Chip';
import { FullScreen } from '../../ui/FullScreen';
import { TextArea, TextField } from '../../ui/TextField';
import { cx, focusRing } from '../../ui/cx';
import { useApp } from '../AppContext';
import { useNav } from '../nav';
import { REVIEW_PROBLEM_TEXT, buildReview, emptyReviewDraft, type ReviewDraft, type ReviewProblem } from '../review';
import { newLogId } from '../today';

const DESVIO_OPTIONS: { value: Desvio | 'none'; label: string }[] = [...DESVIOS.map((d) => ({ value: d, label: DESVIO_LABEL[d] })), { value: 'none', label: 'nenhum' }];

/**
 * Revisão da noite (J13, 05-mind): a hard moment with her today? No → one
 * thing done well. Yes → a mini chain analysis (what happened, feeling,
 * thought, what I said, desvio, when I noticed, repair, if-then), optionally
 * turned into a situation to rehearse. Content pt-BR. `initial` (dev
 * scenarios) answers the first question.
 */
export function ReviewScreen({ initial }: { initial?: 'yes' | 'no' }) {
  const { update } = useApp();
  const { close } = useNav();
  const [d, setD] = useState<ReviewDraft>(() => ({ ...emptyReviewDraft(), incident: initial === undefined ? null : initial === 'yes' }));
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<ReviewDraft>) => setD((x) => ({ ...x, ...patch }));

  const save = () => {
    setTried(true);
    const unix = nowUnix();
    const r = buildReview(d, newLogId('v', unix), unix, newLogId('p', unix));
    if (!r.ok) return;
    update((data) => ({
      ...data,
      reviews: [...data.reviews, r.review],
      situations: r.situation ? [...data.situations, r.situation] : data.situations,
    }));
    close();
  };

  const check = buildReview(d, 'v', 0, 'p');
  const problems: ReviewProblem[] = tried && !check.ok ? check.problems : [];
  const err = (p: ReviewProblem) => (problems.includes(p) ? REVIEW_PROBLEM_TEXT[p] : null);

  return (
    <FullScreen
      screen="review"
      title="Evening review"
      onClose={close}
      footer={
        <Button variant="primary" full disabled={d.incident === null} onClick={save}>
          Save
        </Button>
      }
    >
      <div lang="pt-BR" className="flex flex-col gap-6 pt-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold text-ink">Teve algum momento difícil com ela hoje?</h2>
          <div role="radiogroup" aria-label="Momento difícil" className="grid grid-cols-2 gap-2">
            {[
              { v: true, label: 'Sim' },
              { v: false, label: 'Não' },
            ].map(({ v, label }) => (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={d.incident === v}
                onClick={() => set({ incident: v })}
                className={cx(
                  'min-h-14 rounded-card border text-base transition-colors duration-fast ease-calm',
                  d.incident === v ? 'border-accent bg-accent-soft font-medium text-ink' : 'border-line bg-surface text-ink hover:bg-surface-2',
                  focusRing,
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {d.incident === false && (
          <>
            <Field error={err('good')}>
              <ChipGroup
                label="Uma coisa que fiz bem hoje"
                showLabel
                options={GOOD_THINGS.map((g) => ({ value: g, label: GOOD_THING_LABEL[g] }))}
                value={d.good}
                onChange={(good) => set({ good })}
              />
            </Field>
            <TextArea label="Nota (opcional)" rows={2} value={d.note} onChange={(e) => set({ note: e.target.value })} />
          </>
        )}

        {d.incident === true && (
          <>
            <TextArea label="O que aconteceu?" value={d.what} onChange={(e) => set({ what: e.target.value })} error={err('what')} />
            <ChipGroup
              label="Sinto-me…"
              showLabel
              options={HARD_WORDS.map((w) => ({ value: w, label: w }))}
              value={d.emotion}
              onChange={(emotion) => set({ emotion })}
            />
            <TextArea label="O que eu pensei" rows={2} value={d.thought} onChange={(e) => set({ thought: e.target.value })} />
            <TextArea label="O que eu disse" rows={2} value={d.said} onChange={(e) => set({ said: e.target.value })} error={err('said')} />
            <Field error={err('desvio') ?? err('train_desvio')}>
              <ChipGroup label="Desvio" showLabel options={DESVIO_OPTIONS} value={d.desvio} onChange={(desvio) => set({ desvio })} />
            </Field>
            <Field error={err('noticed')}>
              <ChipGroup
                label="Percebi…"
                showLabel
                options={NOTICED.map((n) => ({ value: n, label: NOTICED_LABEL[n] }))}
                value={d.noticed}
                onChange={(noticed) => set({ noticed })}
              />
            </Field>
            <ChipGroup
              label="Reparei?"
              showLabel
              options={REPAIRED.map((r) => ({ value: r, label: REPAIRED_LABEL[r] }))}
              value={d.repaired}
              onChange={(repaired) => set({ repaired })}
            />
            <TextField
              label="Da próxima vez: se…, então…"
              value={d.ifThen}
              onChange={(e) => set({ ifThen: e.target.value })}
              placeholder="Se eu sentir…, então eu…"
            />
            <Checkbox checked={d.train} onChange={(train) => set({ train })}>
              Treinar essa situação no drill
            </Checkbox>
            {d.train && (
              <TextArea label="O que eu queria ter dito" value={d.wished} onChange={(e) => set({ wished: e.target.value })} error={err('wished')} />
            )}
          </>
        )}
      </div>
    </FullScreen>
  );
}

function Field({ error, children }: { error: string | null; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      {children}
      {error && <p className="text-sm text-caution">{error}</p>}
    </div>
  );
}
