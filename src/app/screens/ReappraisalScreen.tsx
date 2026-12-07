import { useState } from 'react';
import { nowUnix } from '../../time/clock';
import { Button } from '../../ui/Button';
import { Disclosure } from '../../ui/Disclosure';
import { FullScreen } from '../../ui/FullScreen';
import { TextArea } from '../../ui/TextField';
import { useApp } from '../AppContext';
import { useNav } from '../nav';
import { newLogId } from '../today';

/** Finkel et al. 2013's three reappraisal prompts, in pt-BR (05-mind). */
export const REAPPRAISAL_PROMPTS = {
  view: 'Pense na discordância mais recente com ela. Como um observador neutro, que quer o melhor para os dois, veria a cena? Escreva na terceira pessoa (ele, ela).',
  obstacles: 'O que pode atrapalhar você de olhar as discussões desse jeito?',
  next: 'Como você pode adotar esse olhar na próxima discordância?',
} as const;

type Field = keyof typeof REAPPRAISAL_PROMPTS;
const FIELDS: Field[] = ['view', 'obstacles', 'next'];

/**
 * Olhar de fora (J14, 05-mind): once per cycle, about 7 minutes of writing
 * about the last disagreement from a neutral third party's view (Finkel et
 * al. 2013), in the third person (self-distancing, Ayduk & Kross 2010).
 * Saving needs all three answers; there's no timer.
 */
export function ReappraisalScreen() {
  const { update } = useApp();
  const { close } = useNav();
  const [text, setText] = useState<Record<Field, string>>({ view: '', obstacles: '', next: '' });
  const ready = FIELDS.every((f) => text[f].trim() !== '');

  const save = () => {
    if (!ready) return;
    const unix = nowUnix();
    const log = { id: newLogId('o', unix), unix, view: text.view.trim(), obstacles: text.obstacles.trim(), next: text.next.trim() };
    update((d) => ({ ...d, reappraisals: [...d.reappraisals, log] }));
    close();
  };

  return (
    <FullScreen
      screen="reappraisal"
      title="Olhar de fora"
      onClose={close}
      footer={
        <Button variant="primary" full disabled={!ready} onClick={save}>
          Save
        </Button>
      }
    >
      <div className="flex flex-col gap-1 pt-2">
        <p className="text-base text-ink">About 7 minutes of writing. Take your time.</p>
        <Disclosure summary="Why?">
          In a two-year study of 120 couples, three 7-minute writings like this one stopped the usual decline in marital quality: the fights
          didn’t get rarer, they hurt less. Writing in the third person adds distance, which goes with more problem solving and less returned
          negativity.
        </Disclosure>
      </div>
      <div lang="pt-BR" className="flex flex-col gap-5 pt-4">
        {FIELDS.map((f, i) => (
          <TextArea
            key={f}
            label={`${i + 1}. ${REAPPRAISAL_PROMPTS[f]}`}
            longLabel
            rows={f === 'view' ? 6 : 3}
            value={text[f]}
            onChange={(e) => setText((t) => ({ ...t, [f]: e.target.value }))}
          />
        ))}
      </div>
    </FullScreen>
  );
}
