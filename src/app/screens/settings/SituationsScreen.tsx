import { useRef, useState, type ChangeEvent } from 'react';
import { ChevronRight, Plus, Trash2, Upload } from 'lucide-react';
import { DESVIO_LABEL } from '../../../data/emotions';
import { SEED_INVITES } from '../../../data/invites';
import { SEED_SITUATIONS } from '../../../data/situations';
import { DESVIOS, type Desvio } from '../../../domain/types';
import { importSituations, mergeById } from '../../../storage/store';
import { nowUnix } from '../../../time/clock';
import { Button, IconButton } from '../../../ui/Button';
import { ChipGroup } from '../../../ui/Chip';
import { FullScreen } from '../../../ui/FullScreen';
import { ListRow } from '../../../ui/ListRow';
import { TextArea, TextField } from '../../../ui/TextField';
import { cx } from '../../../ui/cx';
import { useApp } from '../../AppContext';
import { useNav } from '../../nav';
import {
  SITUATION_PROBLEM_TEXT,
  buildSituation,
  draftFromSituation,
  emptySituationDraft,
  type SituationDraft,
} from '../../situationDraft';
import { newLogId } from '../../today';

const DESVIO_OPTIONS = DESVIOS.map((d) => ({ value: d, label: DESVIO_LABEL[d] }));

const IMPORT_ERROR: Record<string, string> = {
  not_json: 'That file isn’t JSON.',
  not_situations: 'That isn’t a situations file (format maca-verde-situations).',
};

/**
 * Situations (J12, 05-mind): your own situations and invites for the Manobra
 * drill, kept only on this device and in your backups. The built-in ones are
 * always in the rotation too.
 */
export function SituationsScreen() {
  const { data, update } = useApp();
  const { open, close } = useNav();
  const fileRef = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [invite, setInvite] = useState('');

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const r = importSituations(await file.text());
    if (!r.ok) return setNote({ text: IMPORT_ERROR[r.error] ?? `Couldn’t import: ${r.error.replace('invalid:', 'a malformed entry in ')}.`, error: true });
    update((d) => ({ ...d, situations: mergeById(d.situations, r.situations), invites: mergeById(d.invites, r.invites) }));
    setNote({ text: `Imported ${r.situations.length} situations and ${r.invites.length} invites` });
  };

  const addInvite = () => {
    const text = invite.trim();
    if (!text) return;
    const unix = nowUnix();
    update((d) => ({ ...d, invites: [...d.invites, { id: newLogId('pi', unix), source: 'personal', text, createdUnix: unix }] }));
    setInvite('');
  };

  return (
    <FullScreen
      screen="settings-situations"
      title="Situations"
      onClose={close}
      dismiss="back"
      footer={
        <Button variant="primary" full icon={Plus} onClick={() => open('settings-situation-edit:new')}>
          New situation
        </Button>
      }
    >
      <p className="pb-4 text-sm text-ink-muted">For the Manobra drill. Yours stay on this device and in your backups.</p>

      <section aria-labelledby="own-title" className="pb-5">
        <h2 id="own-title" className="pb-1 text-sm font-medium text-ink-muted">
          Yours
        </h2>
        {data.situations.length ? (
          <ul lang="pt-BR" className="-mx-3 flex flex-col">
            {data.situations.map((s) => (
              <li key={s.id}>
                <ListRow
                  title={s.context}
                  meta={`${DESVIO_LABEL[s.traps[0].desvio]} · ${s.reply}`}
                  trailing={<ChevronRight aria-hidden size={18} />}
                  onClick={() => open(`settings-situation-edit:${s.id}`)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-card border border-dashed border-line p-4 text-base text-ink-muted">No situations of your own yet.</p>
        )}
        <Button icon={Upload} className="mt-3" onClick={() => fileRef.current?.click()}>
          Import file
        </Button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
        {note && (
          <p role="status" className={cx('pt-2 text-sm', note.error ? 'text-caution' : 'text-ink-muted')}>
            {note.text}
          </p>
        )}
      </section>

      <section aria-labelledby="invites-title" className="flex flex-col gap-2 border-t border-line pb-5 pt-5">
        <h2 id="invites-title" className="text-sm font-medium text-ink-muted">
          Your invites · Sim, e…
        </h2>
        {data.invites.length > 0 && (
          <ul lang="pt-BR" className="-mx-3 flex flex-col">
            {data.invites.map((i) => (
              <li key={i.id}>
                <ListRow
                  title={i.text}
                  trailing={
                    <IconButton
                      icon={Trash2}
                      label={`Delete “${i.text}”`}
                      onClick={() => update((d) => ({ ...d, invites: d.invites.filter((x) => x.id !== i.id) }))}
                    />
                  }
                />
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-end gap-2">
          <div lang="pt-BR" className="min-w-0 flex-1">
            <TextField label="Something she might say" value={invite} onChange={(e) => setInvite(e.target.value)} placeholder="Tô pensando em…" />
          </div>
          <Button icon={Plus} disabled={!invite.trim()} onClick={addInvite}>
            Add
          </Button>
        </div>
      </section>

      <p className="border-t border-line pt-5 text-sm tabular-nums text-ink-muted">
        Built in: {SEED_SITUATIONS.length} situations and {SEED_INVITES.length} invites.
      </p>
    </FullScreen>
  );
}

/** One situation (J12): new (`id` = 'new') or one of yours. */
export function SituationEditScreen({ id }: { id: string }) {
  const { data, update } = useApp();
  const { close } = useNav();
  const existing = data.situations.find((s) => s.id === id);
  const [d, setD] = useState<SituationDraft>(() => (existing ? draftFromSituation(existing) : emptySituationDraft()));
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<SituationDraft>) => setD((x) => ({ ...x, ...patch }));
  const unix = nowUnix();
  const result = buildSituation(d, existing?.id ?? newLogId('p', unix), existing?.createdUnix ?? unix);
  const problems = !result.ok && tried ? result.problems : [];
  const err = (p: (typeof problems)[number]) => (problems.includes(p) ? SITUATION_PROBLEM_TEXT[p] : null);

  const save = () => {
    setTried(true);
    if (!result.ok) return;
    const s = result.situation;
    update((data) => ({ ...data, situations: existing ? data.situations.map((x) => (x.id === s.id ? s : x)) : [...data.situations, s] }));
    close();
  };

  const remove = () => {
    update((data) => ({ ...data, situations: data.situations.filter((x) => x.id !== id) }));
    close();
  };

  return (
    <FullScreen
      screen="settings-situation-edit"
      title={existing ? 'Edit situation' : 'New situation'}
      onClose={close}
      dismiss="back"
      footer={
        <Button variant="primary" full onClick={save}>
          Save
        </Button>
      }
    >
      <div lang="pt-BR" className="flex flex-col gap-5 pt-2">
        <TextArea label="What’s going on" value={d.context} onChange={(e) => set({ context: e.target.value })} error={err('context')} />
        <TextField label="What she says (optional)" value={d.herLine} onChange={(e) => set({ herLine: e.target.value })} />
        <TextArea label="What I tend to say" value={d.usual} onChange={(e) => set({ usual: e.target.value })} error={err('usual')} />
        <DesvioPicker label="Its desvio" value={d.desvio} onChange={(desvio) => set({ desvio })} error={err('desvio')} />
        <TextArea label="The manobra: what I want to say" value={d.reply} onChange={(e) => set({ reply: e.target.value })} error={err('reply')} />
        <TextArea label="Another trap (optional)" rows={2} value={d.other} onChange={(e) => set({ other: e.target.value })} />
        {d.other.trim() !== '' && (
          <DesvioPicker label="Its desvio" value={d.otherDesvio} onChange={(otherDesvio) => set({ otherDesvio })} error={err('other_desvio')} />
        )}
        <TextField label="Tip (optional)" value={d.tip} onChange={(e) => set({ tip: e.target.value })} />
        <TextField label="Se…, então… (optional)" value={d.ifThen} onChange={(e) => set({ ifThen: e.target.value })} />
        {existing && (
          <Button icon={Trash2} className="self-start text-caution" onClick={remove}>
            Delete situation
          </Button>
        )}
      </div>
    </FullScreen>
  );
}

function DesvioPicker({ label, value, onChange, error }: { label: string; value: Desvio | null; onChange: (d: Desvio | null) => void; error: string | null }) {
  return (
    <div className="flex flex-col gap-1.5">
      <ChipGroup label={label} showLabel options={DESVIO_OPTIONS} value={value} onChange={onChange} />
      {error && <p className="text-sm text-caution">{error}</p>}
    </div>
  );
}
