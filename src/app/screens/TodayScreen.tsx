import { useEffect, useState } from 'react';
import { BadgeCheck, BarChart3, CalendarPlus, Check, ChevronRight, Clock, GraduationCap, PenLine, Play, Smile, Sparkles, Sprout, Sunrise, TriangleAlert } from 'lucide-react';
import { formatDuration, formatTimeOfDay, fromUnix, shortDay } from '../../time/daykeep';
import { dayStartUnix } from '../../domain/plan';
import { Button } from '../../ui/Button';
import { DayHeader } from '../../ui/DayHeader';
import { EmptyState } from '../../ui/EmptyState';
import { ListRow } from '../../ui/ListRow';
import { ProgressRing } from '../../ui/ProgressRing';
import { StatsBlock } from '../../ui/StatsBlock';
import { StatusGlyph } from '../../ui/StatusGlyph';
import type { ItemProgress } from '../../domain/record';
import { useApp } from '../AppContext';
import { Moment } from '../Moment';
import { useNav } from '../nav';
import { CYCLE_NOTICE_DAYS, haltLine, itemFlow, nextCycleDue, primaryText, recoveryLine, todayPrimary } from '../today';
import { DAY_DONE_TITLE, cleanCycleDue, cycleRowMeta, dayDoneKind, isWaiting, progressText } from '../view';
import { cycleRange } from './CycleEditor';
import { TabScreen } from './TabScreen';
import { WorkoutPreview } from './WorkoutPreview';

/**
 * What Today last showed, kept across unmounts (a flow replaces Today while
 * it's open): on return, items that completed meanwhile get the inline tick
 * and a day that just became done gets the day-done moment (P13).
 */
let seen: { day: number; done: Set<string>; all: boolean } | null = null;

/**
 * Today (J4): day header, stats, the checklist with one primary action.
 * A pending justification blocks it (J7). `preview` opens the workout
 * preview sheet for that item (the `preview:<itemId>` flow).
 */
export function TodayScreen({ preview }: { preview?: string }) {
  const { data, record, now, cfg, update } = useApp();
  const { open, close, setTab } = useNav();
  const today = record.today;
  const t = record.todayEval;
  const custom = data.routines;
  const primary = todayPrimary(record, data.cycles, now);
  const allDone = t.status === 'done';

  // Frozen at mount: what changed since Today was last on screen.
  const [fresh] = useState(() => (seen?.day === today ? t.items.filter((p) => p.satisfied && !seen!.done.has(p.item.id)).map((p) => p.item.id) : []));
  const [moment, setMoment] = useState(() => seen?.day === today && !seen.all && allDone);
  // A clean cycle (10/10, none protected) gets its moment on the first open after it closes, once.
  // Not over the warm-up, empty or justification screens; it waits until Today itself shows.
  const blocked = primary.kind === 'warmup' || primary.kind === 'unplanned' || primary.kind === 'justify';
  const [clean, setClean] = useState(() => (blocked ? null : cleanCycleDue(record, data.settings.cleanCycleShown)));
  useEffect(() => {
    if (clean === null) return;
    update((d) => (d.settings.cleanCycleShown === clean ? d : { ...d, settings: { ...d.settings, cleanCycleShown: clean } }));
  }, [clean, update]);
  useEffect(() => {
    seen = { day: today, done: new Set(t.items.filter((p) => p.satisfied).map((p) => p.item.id)), all: allDone };
  }, [today, t, allDone]);

  const header = <DayHeader day={today} now={now} cfg={cfg} eyebrow={primary.kind === 'warmup' ? 'Warm-up day' : 'Today'} />;

  if (primary.kind === 'warmup') {
    return (
      <TabScreen
        screen="today"
        action={
          <Button variant="primary" full onClick={() => setTab('plan')}>
            See tomorrow's plan
          </Button>
        }
      >
        {header}
        <EmptyState
          icon={Sunrise}
          title="Your record starts tomorrow"
          body={`Day ${shortDay(primary.start, 3)} is the first planned day. Today, move freely.`}
        />
      </TabScreen>
    );
  }

  if (primary.kind === 'unplanned') {
    return (
      <TabScreen
        screen="today"
        action={
          <Button variant="primary" full icon={CalendarPlus} onClick={() => open('cycle')}>
            Plan a cycle
          </Button>
        }
      >
        {header}
        <EmptyState icon={Sprout} title="Nothing planned yet" body="Plan a few days ahead. Your record starts with the first one." />
      </TabScreen>
    );
  }

  // J7 blocks Today: only the way into the note, nothing else competes.
  if (primary.kind === 'justify') {
    const days = primary.days;
    return (
      <TabScreen
        screen="today"
        action={
          <Button variant="primary" full icon={PenLine} onClick={() => open('justify')}>
            {days.length === 1 ? `Close day ${shortDay(days[0], 3)}` : `Close ${days.length} days`}
          </Button>
        }
      >
        {header}
        <EmptyState
          icon={PenLine}
          title={days.length === 1 ? `Day ${shortDay(days[0], 3)} wasn't completed` : `${days.length} days weren't completed`}
          body="A short note on what got in the way, then on with today."
        />
      </TabScreen>
    );
  }

  const stats = (
    <StatsBlock
      streak={record.streak}
      average={record.average}
      averageDays={record.averageDays}
    />
  );

  if (primary.kind === 'no-plan' && primary.late) {
    const { cycle, days } = primary.late;
    return (
      <TabScreen
        screen="today"
        action={
          <Button variant="primary" full icon={CalendarPlus} onClick={() => open(`cycle:${cycle}`)}>
            Plan cycle {cycle}
          </Button>
        }
      >
        {header}
        {stats}
        <EmptyState
          tone="caution"
          icon={TriangleAlert}
          title={`Cycle ${cycle} started without a plan`}
          body={`Today won't count. Plan now so the other ${days === 1 ? 'day' : `${days} days`} do.`}
        />
      </TabScreen>
    );
  }

  if (primary.kind === 'no-plan') {
    return (
      <TabScreen
        screen="today"
        action={
          <Button variant="primary" full icon={CalendarPlus} onClick={() => open('cycle')}>
            Plan next cycle
          </Button>
        }
      >
        {header}
        {stats}
        <EmptyState icon={CalendarPlus} title="No plan for today" body="Plan the next cycle so tomorrow counts." />
      </TabScreen>
    );
  }

  const done = t.satisfiedCount;
  const total = t.totalCount;
  const recovery = recoveryLine(record);
  const halt = haltLine(data.moods, today, cfg);
  const due = nextCycleDue(data.cycles, today, now, cfg);
  // On a cycle's last day, planning the next one is an item of the checklist instead.
  const planCycleToday = t.items.some((p) => p.item.kind === 'plan-cycle');
  const showCycleRow = !planCycleToday && due !== null && due.in <= CYCLE_NOTICE_DAYS * cfg.dayLength;
  const previewItem = preview ? t.items.find((p) => p.item.id === preview && p.item.kind === 'workout') : undefined;

  // A spaced mood check counts from its moment; past the day's end it can't fit today.
  const countsFrom = (at: number) => (at < dayStartUnix(today + 1, cfg) ? formatTimeOfDay(fromUnix(at, cfg), cfg) : null);
  const moodWaiting = t.items.some((p) => p.item.kind === 'mood' && isWaiting(p, now));
  const rowMeta = (p: ItemProgress) => {
    if (isWaiting(p, now)) {
      const at = countsFrom(p.notBefore!);
      return at ? `Next counts from ${at}` : "Next one won't fit today";
    }
    return p.item.kind === 'workout' && !p.satisfied && data.settings.anchor ? data.settings.anchor : undefined;
  };

  const openItem = (p: ItemProgress) => open(p.item.kind === 'workout' ? `preview:${p.item.id}` : itemFlow(p.item));

  let action;
  if (previewItem) action = undefined; // the sheet holds the one primary (Start)
  else if (primary.kind === 'item') {
    const k = primary.progress.item.kind;
    action = (
      <Button variant="primary" full icon={k === 'mood' ? Smile : k === 'learn' ? GraduationCap : k === 'plan-cycle' ? CalendarPlus : Play} onClick={() => open(itemFlow(primary.progress.item))}>
        {primaryText(primary.progress.item, cfg, data.sessions, custom)}
      </Button>
    );
  } else if (primary.kind === 'wait') {
    const at = countsFrom(primary.at);
    action = (
      <Button variant="primary" full icon={Clock} disabled>
        {at ? `Next check-in at ${at}` : "Next check-in won't fit today"}
      </Button>
    );
  } else
    action = (
      <Button variant="primary" full icon={BarChart3} onClick={() => setTab('progress')}>
        See progress
      </Button>
    );

  const title = allDone ? (record.isRecoveryDay ? 'Back on track' : 'Day done') : `${done} of ${total} done`;
  const sub = allDone ? 'Every item is complete. See you tomorrow.' : 'Locked for today';
  const moodIsPrimary = primary.kind === 'item' && primary.progress.item.kind === 'mood';

  return (
    <TabScreen screen="today" action={action}>
      {header}
      {stats}
      <section aria-labelledby="today-plan" className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <ProgressRing value={total ? done / total : 0} label={`${done} of ${total} done`} size={44} stroke={4}>
            {allDone ? <Check aria-hidden size={18} strokeWidth={2.5} className="text-accent" /> : undefined}
          </ProgressRing>
          <div className="min-w-0">
            <h2 id="today-plan" className="text-base font-semibold text-ink">
              {title}
            </h2>
            <p className="truncate text-sm text-ink-muted">{sub}</p>
          </div>
        </div>
        {recovery && !allDone && (
          <p className="flex items-start gap-2.5 rounded-card bg-accent-soft px-4 py-3 text-sm text-ink">
            <Sunrise aria-hidden size={18} strokeWidth={2} className="mt-px shrink-0 text-accent" />
            {recovery}
          </p>
        )}
        <ul className="-mx-3 flex flex-col">
          {t.items.map((p) => (
            <li key={p.item.id}>
              <ListRow
                leading={
                  <span className={fresh.includes(p.item.id) ? 'tick-in' : undefined}>
                    <StatusGlyph status={p.satisfied ? 'done' : 'todo'} />
                  </span>
                }
                title={progressText(p, cfg, custom)}
                meta={rowMeta(p)}
                muted={p.satisfied}
                trailing={<ChevronRight aria-hidden size={18} />}
                onClick={() => openItem(p)}
              />
            </li>
          ))}
        </ul>
      </section>

      {halt && (
        <section aria-label="HALT" className="-mt-2 flex items-center gap-3 rounded-card bg-caution-soft py-1 pl-4 pr-1">
          <TriangleAlert aria-hidden size={18} strokeWidth={2} className="shrink-0 text-caution" />
          <p className="min-w-0 flex-1 text-sm text-ink">{halt}</p>
          <Button variant="quiet" className="shrink-0 px-3 text-caution" onClick={() => open('drill')}>
            Drill
          </Button>
        </section>
      )}

      {(showCycleRow || !moodIsPrimary) && (
        <div className="-mx-3 -mt-2 flex flex-col">
          {showCycleRow && due && (
            <ListRow
              leading={<CalendarPlus aria-hidden size={20} strokeWidth={1.75} className="text-ink-muted" />}
              title={`Cycle ${due.cycle} starts in ${formatDuration(Math.max(0, due.in), cfg)}`}
              meta={cycleRowMeta(record.reservesHeld)}
              trailing={<ChevronRight aria-hidden size={18} />}
              onClick={() => open(`cycle:${due.cycle}`)}
            />
          )}
          {!moodIsPrimary && (
            <Button variant="quiet" icon={Smile} className="self-start" onClick={() => open('mood')}>
              {allDone || moodWaiting ? 'Extra mood check' : 'Mood check now'}
            </Button>
          )}
        </div>
      )}

      {previewItem && previewItem.item.kind === 'workout' && <WorkoutPreview item={previewItem.item} onClose={close} />}
      {moment && <DayDoneMoment day={today} recovery={record.isRecoveryDay} total={total} onDismiss={() => setMoment(false)} />}
      {!moment && clean !== null && (
        <Moment icon={BadgeCheck} title="Clean cycle" body={`Days ${cycleRange(clean)} · 10 of 10 done`} onDismiss={() => setClean(null)} />
      )}
    </TabScreen>
  );
}

const DAY_DONE_ICON = { recovery: Sunrise, rare: Sparkles, plain: Check } as const;

/** The day-done moment (P13): "Back on track" on a recovery day, a rare variant about 1 day in 10. */
function DayDoneMoment({ day, recovery, total, onDismiss }: { day: number; recovery: boolean; total: number; onDismiss: () => void }) {
  const kind = dayDoneKind(day, recovery);
  return <Moment icon={DAY_DONE_ICON[kind]} title={DAY_DONE_TITLE[kind]} body={`Day ${shortDay(day, 3)} · ${total} of ${total}`} onDismiss={onDismiss} />;
}
