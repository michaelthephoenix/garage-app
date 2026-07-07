'use client';

import { useMemo, useState } from 'react';
import { Heart, Link2, RotateCcw, Search, TreePine, UserPlus } from 'lucide-react';
import { useFamily } from '@/lib/store';
import {
  fullName,
  lifespan,
  ParentRole,
  Sex,
  UnionStatus,
} from '@/types/family';

export function LeftSidebar() {
  const { data, ready, focusId, setFocus, setSelected, resetToDemo } = useFamily();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'people' | 'add' | 'relate'>('people');

  const people = useMemo(() => {
    const all = Object.values(data.persons).sort((a, b) =>
      fullName(a).localeCompare(fullName(b))
    );
    if (!query.trim()) return all;
    const q = query.toLowerCase();
    return all.filter((p) => fullName(p).toLowerCase().includes(q));
  }, [data.persons, query]);

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-slate-800 bg-slate-950/80">
      <div className="flex items-center gap-2 border-b border-slate-800 px-4 py-3.5">
        <TreePine className="text-emerald-400" size={20} />
        <div>
          <div className="text-sm font-semibold text-slate-100">Family Graph</div>
          <div className="text-[11px] text-slate-500">
            {Object.keys(data.persons).length} people ·{' '}
            {Object.keys(data.unions).length} unions
          </div>
        </div>
      </div>

      <div className="flex border-b border-slate-800 text-xs">
        {(
          [
            ['people', 'People'],
            ['add', 'Add person'],
            ['relate', 'Relate'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={[
              'flex-1 px-2 py-2.5 font-medium transition-colors',
              tab === key
                ? 'border-b-2 border-emerald-400 text-emerald-300'
                : 'text-slate-400 hover:text-slate-200',
            ].join(' ')}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {!ready ? (
          <div className="p-4 text-sm text-slate-500">Loading…</div>
        ) : tab === 'people' ? (
          <div className="p-3">
            <div className="mb-2 flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5">
              <Search size={14} className="text-slate-500" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search people…"
                className="w-full bg-transparent text-sm text-slate-200 outline-none placeholder:text-slate-600"
              />
            </div>
            <ul className="space-y-1">
              {people.map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => {
                      setFocus(p.id);
                      setSelected(p.id);
                    }}
                    className={[
                      'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                      p.id === focusId
                        ? 'bg-amber-500/15 text-amber-200'
                        : 'text-slate-300 hover:bg-slate-800/80',
                    ].join(' ')}
                  >
                    <span className="truncate">{fullName(p)}</span>
                    <span className="ml-2 shrink-0 text-[11px] text-slate-500">
                      {lifespan(p)}
                    </span>
                  </button>
                </li>
              ))}
              {people.length === 0 && (
                <li className="px-2 py-4 text-sm text-slate-500">No matches.</li>
              )}
            </ul>
          </div>
        ) : tab === 'add' ? (
          <AddPersonForm onDone={() => setTab('people')} />
        ) : (
          <AddRelationshipForm onDone={() => setTab('people')} />
        )}
      </div>

      <div className="border-t border-slate-800 p-3">
        <button
          onClick={() => {
            if (confirm('Replace current data with the demo family?')) resetToDemo();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 py-2 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200"
        >
          <RotateCcw size={13} />
          Reset to demo family
        </button>
      </div>
    </aside>
  );
}

// ---- Add person ----------------------------------------------------------

function AddPersonForm({ onDone }: { onDone: () => void }) {
  const { addPerson, setFocus, setSelected } = useFamily();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [sex, setSex] = useState<Sex>('unknown');
  const [birthDate, setBirthDate] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) return;
    const id = addPerson({
      firstName: firstName.trim(),
      lastName: lastName.trim() || undefined,
      sex,
      birthDate: birthDate || undefined,
    });
    setFocus(id);
    setSelected(id);
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-3 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
        <UserPlus size={15} className="text-emerald-400" /> New person
      </div>
      <Field label="First name *">
        <input value={firstName} onChange={(e) => setFirstName(e.target.value)} className={inputCls} required />
      </Field>
      <Field label="Last name">
        <input value={lastName} onChange={(e) => setLastName(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Sex">
        <select value={sex} onChange={(e) => setSex(e.target.value as Sex)} className={inputCls}>
          <option value="unknown">Unknown</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="other">Other</option>
        </select>
      </Field>
      <Field label="Birth date">
        <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className={inputCls} />
      </Field>
      <button type="submit" className={primaryBtn}>
        Add person
      </button>
    </form>
  );
}

// ---- Add relationship ----------------------------------------------------

function AddRelationshipForm({ onDone }: { onDone: () => void }) {
  const { data, addUnion, addParentChild } = useFamily();
  const [kind, setKind] = useState<'union' | 'parent'>('union');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [status, setStatus] = useState<UnionStatus>('married');
  const [role, setRole] = useState<ParentRole>('biological');
  const [startDate, setStartDate] = useState('');

  const people = useMemo(
    () =>
      Object.values(data.persons).sort((x, y) =>
        fullName(x).localeCompare(fullName(y))
      ),
    [data.persons]
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!a || !b || a === b) return;
    if (kind === 'union') addUnion([a, b], status, startDate || undefined);
    else addParentChild(a, b, role);
    onDone();
  };

  const personSelect = (
    value: string,
    onChange: (v: string) => void,
    placeholder: string
  ) => (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} required>
      <option value="">{placeholder}</option>
      {people.map((p) => (
        <option key={p.id} value={p.id}>
          {fullName(p)}
        </option>
      ))}
    </select>
  );

  return (
    <form onSubmit={submit} className="space-y-3 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
        <Link2 size={15} className="text-emerald-400" /> New relationship
      </div>

      <div className="flex gap-2 text-xs">
        <button
          type="button"
          onClick={() => setKind('union')}
          className={kind === 'union' ? chipActive : chip}
        >
          <Heart size={12} className="mr-1 inline" />
          Partnership
        </button>
        <button
          type="button"
          onClick={() => setKind('parent')}
          className={kind === 'parent' ? chipActive : chip}
        >
          Parent → Child
        </button>
      </div>

      {kind === 'union' ? (
        <>
          <Field label="Partner A *">{personSelect(a, setA, 'Choose person…')}</Field>
          <Field label="Partner B *">{personSelect(b, setB, 'Choose person…')}</Field>
          <Field label="Status">
            <select value={status} onChange={(e) => setStatus(e.target.value as UnionStatus)} className={inputCls}>
              <option value="married">Married</option>
              <option value="partners">Partners</option>
              <option value="engaged">Engaged</option>
              <option value="divorced">Divorced</option>
              <option value="separated">Separated</option>
              <option value="widowed">Widowed</option>
            </select>
          </Field>
          <Field label="Start date">
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
          </Field>
        </>
      ) : (
        <>
          <Field label="Parent *">{personSelect(a, setA, 'Choose parent…')}</Field>
          <Field label="Child *">{personSelect(b, setB, 'Choose child…')}</Field>
          <Field label="Role">
            <select value={role} onChange={(e) => setRole(e.target.value as ParentRole)} className={inputCls}>
              <option value="biological">Biological</option>
              <option value="adoptive">Adoptive</option>
              <option value="step">Step</option>
              <option value="foster">Foster</option>
              <option value="guardian">Guardian</option>
            </select>
          </Field>
        </>
      )}

      {a && b && a === b && (
        <div className="text-xs text-rose-400">Pick two different people.</div>
      )}
      <button type="submit" className={primaryBtn}>
        Add relationship
      </button>
    </form>
  );
}

// ---- small shared bits ----------------------------------------------------

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-slate-500">
        {label}
      </span>
      {children}
    </label>
  );
}

const inputCls =
  'w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-slate-200 outline-none focus:border-emerald-500 [color-scheme:dark]';
const primaryBtn =
  'w-full rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors';
const chip =
  'rounded-full border border-slate-700 px-3 py-1.5 text-slate-400 hover:text-slate-200';
const chipActive =
  'rounded-full border border-emerald-500 bg-emerald-500/15 px-3 py-1.5 text-emerald-300';
