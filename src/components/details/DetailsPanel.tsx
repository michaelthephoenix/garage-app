'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  Baby,
  Crosshair,
  Flower2,
  GraduationCap,
  Heart,
  HeartCrack,
  HeartHandshake,
  Medal,
  Pencil,
  Plane,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useFamily } from '@/lib/store';
import {
  buildIndex,
  siblingsOf,
  unionsWithPartners,
} from '@/lib/kinship';
import {
  fullName,
  LifeEvent,
  LifeEventType,
  lifespan,
  Person,
} from '@/types/family';

export const EVENT_ICONS: Record<LifeEventType, React.ReactNode> = {
  birth: <Baby size={14} />,
  death: <Flower2 size={14} />,
  marriage: <Heart size={14} />,
  divorce: <HeartCrack size={14} />,
  adoption: <HeartHandshake size={14} />,
  graduation: <GraduationCap size={14} />,
  immigration: <Plane size={14} />,
  military: <Medal size={14} />,
  other: <Sparkles size={14} />,
};

/**
 * Right-side detail panel. This is where the complexity that the canvas
 * hides lives: every union with status and dates, parent roles
 * (adoptive / step / guardian), half- and step-siblings, life events.
 */
export function DetailsPanel() {
  const store = useFamily();
  const { data, selectedId, setSelected, setFocus, deletePerson } = store;
  const person = selectedId ? data.persons[selectedId] : null;

  const index = useMemo(() => buildIndex(data), [data]);

  if (!person) return null;

  const unions = unionsWithPartners(data, index, person.id);
  const parents = index.parentsOf.get(person.id) ?? [];
  const children = index.childrenOf.get(person.id) ?? [];
  const siblings = siblingsOf(index, person.id);
  const events = data.lifeEvents
    .filter((e) => e.personId === person.id)
    .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));

  const personLink = (id: string) => {
    const p = data.persons[id];
    if (!p) return null;
    return (
      <button
        key={id}
        onClick={() => {
          setSelected(id);
          setFocus(id);
        }}
        className="text-sky-300 hover:text-sky-200 hover:underline"
      >
        {fullName(p)}
      </button>
    );
  };

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-slate-800 bg-slate-950/90">
      <div className="flex items-start justify-between border-b border-slate-800 p-4">
        <div>
          <div className="text-base font-semibold text-slate-100">{fullName(person)}</div>
          <div className="text-xs text-slate-500">
            {lifespan(person)}
            {person.deathDate ? ' · deceased' : ''}
          </div>
        </div>
        <button
          onClick={() => setSelected(null)}
          className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-slate-200"
          aria-label="Close details"
        >
          <X size={16} />
        </button>
      </div>

      <div className="flex gap-2 border-b border-slate-800 p-3">
        <button
          onClick={() => setFocus(person.id)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-500/15 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/25"
        >
          <Crosshair size={13} /> Focus tree
        </button>
        <Link
          href={`/person/${person.id}`}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-800 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
        >
          <User size={13} /> Full profile
        </Link>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        <EditablePersonFields person={person} />

        <Section title="Partnerships">
          {unions.length === 0 && <Empty>None recorded.</Empty>}
          {unions.map(({ union, others }) => (
            <div key={union.id} className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="flex flex-wrap gap-1 text-slate-200">
                  {others.map((o) => personLink(o))}
                  {others.length === 0 && <span className="text-slate-500">unknown partner</span>}
                </span>
                <StatusBadge status={union.status} />
              </div>
              {(union.startDate || union.endDate) && (
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {union.startDate?.slice(0, 4) ?? '?'}
                  {union.endDate ? ` – ${union.endDate.slice(0, 4)}` : ''}
                </div>
              )}
            </div>
          ))}
        </Section>

        <Section title="Parents">
          {parents.length === 0 && <Empty>None recorded.</Empty>}
          <ul className="space-y-1 text-sm">
            {parents.map((pc) => (
              <li key={pc.id} className="flex items-center justify-between">
                {personLink(pc.parentId)}
                {pc.role !== 'biological' && <RoleBadge role={pc.role} />}
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Children">
          {children.length === 0 && <Empty>None recorded.</Empty>}
          <ul className="space-y-1 text-sm">
            {children.map((pc) => (
              <li key={pc.id} className="flex items-center justify-between">
                {personLink(pc.childId)}
                {pc.role !== 'biological' && <RoleBadge role={pc.role} />}
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Siblings">
          {siblings.length === 0 && <Empty>None recorded.</Empty>}
          <ul className="space-y-1 text-sm">
            {siblings.map((s) => (
              <li key={s.personId} className="flex items-center justify-between">
                {personLink(s.personId)}
                {s.kind !== 'full' && (
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-slate-400">
                    {s.kind}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Life events">
          <EventTimeline events={events} editable personId={person.id} />
          <AddEventForm personId={person.id} />
        </Section>

        <button
          onClick={() => {
            if (confirm(`Delete ${fullName(person)} and all their relationships?`)) {
              deletePerson(person.id);
            }
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-900/60 py-2 text-xs text-rose-400 hover:bg-rose-950/50"
        >
          <Trash2 size={13} /> Delete person
        </button>
      </div>
    </aside>
  );
}

// ---- pieces ---------------------------------------------------------------

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="text-xs text-slate-600">{children}</div>;
}

export function StatusBadge({ status }: { status: string }) {
  const cls =
    status === 'married' || status === 'partners' || status === 'engaged'
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
      : 'bg-slate-800 text-slate-400 border-slate-700';
  return (
    <span className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wide ${cls}`}>
      {status}
    </span>
  );
}

export function RoleBadge({ role }: { role: string }) {
  const colors: Record<string, string> = {
    adoptive: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    step: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    foster: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    guardian: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  };
  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wide ${colors[role] ?? 'bg-slate-800 text-slate-400 border-slate-700'}`}
    >
      {role}
    </span>
  );
}

export function EventTimeline({
  events,
  editable = false,
  personId,
}: {
  events: LifeEvent[];
  editable?: boolean;
  personId?: string;
}) {
  const { deleteLifeEvent } = useFamily();
  void personId;
  if (events.length === 0) return <Empty>No events yet.</Empty>;
  return (
    <ul className="space-y-2">
      {events.map((e) => (
        <li key={e.id} className="group flex items-start gap-2 text-sm">
          <span className="mt-0.5 text-slate-500">{EVENT_ICONS[e.type]}</span>
          <div className="min-w-0 flex-1">
            <div className="text-slate-200">
              <span className="capitalize">{e.type}</span>
              {e.date && <span className="text-slate-500"> · {e.date}</span>}
            </div>
            {(e.place || e.description) && (
              <div className="text-xs text-slate-500">
                {[e.place, e.description].filter(Boolean).join(' — ')}
              </div>
            )}
          </div>
          {editable && (
            <button
              onClick={() => deleteLifeEvent(e.id)}
              className="invisible rounded p-0.5 text-slate-600 hover:text-rose-400 group-hover:visible"
              aria-label="Delete event"
            >
              <Trash2 size={12} />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function AddEventForm({ personId }: { personId: string }) {
  const { addLifeEvent } = useFamily();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<LifeEventType>('other');
  const [date, setDate] = useState('');
  const [place, setPlace] = useState('');
  const [description, setDescription] = useState('');

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="mt-2 text-xs text-emerald-400 hover:text-emerald-300"
      >
        + Add life event
      </button>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        addLifeEvent({
          personId,
          type,
          date: date || undefined,
          place: place || undefined,
          description: description || undefined,
        });
        setOpen(false);
        setDate('');
        setPlace('');
        setDescription('');
      }}
      className="mt-2 space-y-2 rounded-lg border border-slate-800 bg-slate-900/60 p-2.5"
    >
      <div className="grid grid-cols-2 gap-2">
        <select value={type} onChange={(e) => setType(e.target.value as LifeEventType)} className={miniInput}>
          {Object.keys(EVENT_ICONS).map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={miniInput} />
      </div>
      <input placeholder="Place" value={place} onChange={(e) => setPlace(e.target.value)} className={miniInput + ' w-full'} />
      <input
        placeholder="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        className={miniInput + ' w-full'}
      />
      <div className="flex gap-2">
        <button type="submit" className="flex-1 rounded bg-emerald-600 py-1 text-xs font-medium text-white hover:bg-emerald-500">
          Save
        </button>
        <button type="button" onClick={() => setOpen(false)} className="flex-1 rounded border border-slate-700 py-1 text-xs text-slate-400">
          Cancel
        </button>
      </div>
    </form>
  );
}

function EditablePersonFields({ person }: { person: Person }) {
  const { updatePerson } = useFamily();
  const [editing, setEditing] = useState(false);
  const [firstName, setFirstName] = useState(person.firstName);
  const [lastName, setLastName] = useState(person.lastName ?? '');
  const [birthDate, setBirthDate] = useState(person.birthDate ?? '');
  const [deathDate, setDeathDate] = useState(person.deathDate ?? '');
  const [bio, setBio] = useState(person.bio ?? '');

  if (!editing) {
    return (
      <div>
        {person.bio && <p className="text-sm leading-relaxed text-slate-400">{person.bio}</p>}
        <button
          onClick={() => {
            setFirstName(person.firstName);
            setLastName(person.lastName ?? '');
            setBirthDate(person.birthDate ?? '');
            setDeathDate(person.deathDate ?? '');
            setBio(person.bio ?? '');
            setEditing(true);
          }}
          className="mt-1 flex items-center gap-1 text-xs text-slate-500 hover:text-slate-300"
        >
          <Pencil size={11} /> Edit details
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        updatePerson(person.id, {
          firstName: firstName.trim() || person.firstName,
          lastName: lastName.trim() || undefined,
          birthDate: birthDate || undefined,
          deathDate: deathDate || undefined,
          bio: bio.trim() || undefined,
        });
        setEditing(false);
      }}
      className="space-y-2 rounded-lg border border-slate-800 bg-slate-900/60 p-2.5"
    >
      <div className="grid grid-cols-2 gap-2">
        <input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First name" className={miniInput} />
        <input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last name" className={miniInput} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[10px] uppercase text-slate-500">
          Born
          <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className={miniInput + ' mt-0.5 w-full'} />
        </label>
        <label className="text-[10px] uppercase text-slate-500">
          Died
          <input type="date" value={deathDate} onChange={(e) => setDeathDate(e.target.value)} className={miniInput + ' mt-0.5 w-full'} />
        </label>
      </div>
      <textarea
        value={bio}
        onChange={(e) => setBio(e.target.value)}
        placeholder="Short bio…"
        rows={3}
        className={miniInput + ' w-full resize-none'}
      />
      <div className="flex gap-2">
        <button type="submit" className="flex-1 rounded bg-emerald-600 py-1 text-xs font-medium text-white hover:bg-emerald-500">
          Save
        </button>
        <button type="button" onClick={() => setEditing(false)} className="flex-1 rounded border border-slate-700 py-1 text-xs text-slate-400">
          Cancel
        </button>
      </div>
    </form>
  );
}

const miniInput =
  'rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200 outline-none focus:border-emerald-500 [color-scheme:dark]';
