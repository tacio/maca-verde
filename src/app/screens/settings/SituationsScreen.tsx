import { useState } from 'react';
import { ChevronRight, CloudDownload, ExternalLink, Plus, Settings2, Trash2 } from 'lucide-react';
import { DESVIO_LABEL } from '../../../data/emotions';
import { DESVIOS, type Desvio } from '../../../domain/types';
import { connect, currentToken, driveErrorText, fetchSheet, sheetLink } from '../../../storage/drive';
import { SHEET_NAME, SHEET_TEMPLATE, readSheet, sheetProblemText, toCsv, withSheet } from '../../../storage/sheet';
import { nowUnix } from '../../../time/clock';
import { Button, IconButton } from '../../../ui/Button';
import { ChipGroup } from '../../../ui/Chip';
import { Disclosure } from '../../../ui/Disclosure';
import { FullScreen } from '../../../ui/FullScreen';
import { ListRow } from '../../../ui/ListRow';
import { TextArea, TextField } from '../../../ui/TextField';
import { cx, focusRing } from '../../../ui/cx';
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

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

interface ImportNote {
  text: string;
  error?: boolean;
  /** Rows left out, one line each. */
  rows?: string[];
  link?: string;
}

/**
 * Situations (J12, 05-mind): the drill's content, all the user's own (the
 * app ships none). Most come from their Google Sheet ("Import from Drive":
 * the first import creates it from a template, later ones replace what the
 * sheet gave); a few are written here or from the evening review. Kept on
 * this device and in backups.
 */
export function SituationsScreen() {
  const { data, update } = useApp();
  const { open, close } = useNav();
  const [note, setNote] = useState<ImportNote | null>(null);
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState('');
  const clientId = data.settings.drive.clientId.trim();
  const fromSheet = { situations: data.situations.filter((s) => s.source === 'sheet').length, invites: data.invites.filter((i) => i.source === 'sheet').length };
  const own = data.situations.filter((s) => s.source === 'app');
  const ownInvites = data.invites.filter((i) => i.source === 'app');

  const importFromDrive = async () => {
    setBusy(true);
    setNote({ text: 'Reading your sheet…' });
    try {
      const token = currentToken() ?? (await connect(clientId));
      const r = await fetchSheet(token, toCsv(SHEET_TEMPLATE));
      const link = sheetLink(r.file.id);
      if (r.created) return setNote({ text: `Created “${SHEET_NAME}” in your Drive. Fill it in, then import.`, link });
      const c = readSheet(r.csv);
      update((d) => ({ ...d, situations: withSheet(d.situations, c.situations), invites: withSheet(d.invites, c.invites) }));
      setNote({
        text: `Imported ${plural(c.situations.length, 'situation', 'situations')} and ${plural(c.invites.length, 'invite', 'invites')}`,
        rows: c.problems.map(sheetProblemText),
        link,
      });
    } catch (e) {
      setNote({ text: driveErrorText(e), error: true });
    } finally {
      setBusy(false);
    }
  };

  const addInvite = () => {
    const text = invite.trim();
    if (!text) return;
    const unix = nowUnix();
    update((d) => ({ ...d, invites: [...d.invites, { id: newLogId('pi', unix), source: 'app', text, createdUnix: unix }] }));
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
      <p className="pb-4 text-sm text-ink-muted">Your own hard moments, for the Manobra drill. Kept on this device and in your backups.</p>

      <section aria-labelledby="sheet-title" className="flex flex-col gap-3 pb-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="sheet-title" className="text-base font-semibold text-ink">
            Your sheet
          </h2>
          <p className="text-sm tabular-nums text-ink-muted">
            {fromSheet.situations + fromSheet.invites
              ? `${plural(fromSheet.situations, 'situation', 'situations')} · ${plural(fromSheet.invites, 'invite', 'invites')}`
              : 'Nothing imported'}
          </p>
        </div>
        {clientId ? (
          <Button icon={CloudDownload} className="self-start" disabled={busy} onClick={importFromDrive}>
            Import from Drive
          </Button>
        ) : (
          <>
            <p className="text-base text-ink-muted">Set up Google Drive in Settings → Data first.</p>
            <Button icon={Settings2} className="self-start" onClick={() => open('settings-data')}>
              Open Data
            </Button>
          </>
        )}
        <Disclosure summary="How?">
          The first import creates “{SHEET_NAME}” in your Drive. Write one row per situation (tipo situação) or invite (tipo
          convite); the exemplo rows show how. Importing again replaces what came from the sheet.
        </Disclosure>
        {note && (
          <div role="status" className="flex flex-col gap-1">
            <p className={cx('text-sm', note.error ? 'text-caution' : 'text-ink-muted')}>{note.text}</p>
            {note.rows?.map((r) => (
              <p key={r} lang="pt-BR" className="text-sm text-caution">
                {r}
              </p>
            ))}
            {note.link && (
              <a
                href={note.link}
                target="_blank"
                rel="noreferrer"
                className={cx('inline-flex min-h-12 items-center gap-2 self-start rounded-card px-1 text-base font-medium text-accent hover:bg-surface-2', focusRing)}
              >
                <ExternalLink aria-hidden size={18} />
                Open in Google Sheets
              </a>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="own-title" className="border-t border-line pb-5 pt-5">
        <h2 id="own-title" className="pb-1 text-sm font-medium text-ink-muted">
          Written here
        </h2>
        {own.length ? (
          <ul lang="pt-BR" className="-mx-3 flex flex-col">
            {own.map((s) => (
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
          <p className="rounded-card border border-dashed border-line p-4 text-base text-ink-muted">None yet. Evening reviews can add some.</p>
        )}
      </section>

      <section aria-labelledby="invites-title" className="flex flex-col gap-2 border-t border-line pt-5">
        <h2 id="invites-title" className="text-sm font-medium text-ink-muted">
          Invites written here · Sim, e…
        </h2>
        {ownInvites.length > 0 && (
          <ul lang="pt-BR" className="-mx-3 flex flex-col">
            {ownInvites.map((i) => (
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
