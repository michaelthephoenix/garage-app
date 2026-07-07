'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';
import { ArrowLeft, Crosshair } from 'lucide-react';
import { useFamily } from '@/lib/store';
import { buildIndex, siblingsOf, unionsWithPartners } from '@/lib/kinship';
import {
  EventTimeline,
  RoleBadge,
  Section,
  StatusBadge,
} from '@/components/details/DetailsPanel';
import { fullName, lifespan } from '@/types/family';

export default function PersonProfilePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { data, ready } = useFamily();

  const index = useMemo(() => buildIndex(data), [data]);
  const person = id ? data.persons[id] : undefined;

  if (!ready) {
    return <Shell><div className="p-8 text-slate-500">Loading…</div></Shell>;
  }
  if (!person) {
    return (
      <Shell>
        <div className="p-8 text-slate-400">
          Person not found.{' '}
          <Link href="/" className="text-sky-400 hover:underline">
            Back to the tree
          </Link>
        </div>
      </Shell>
    );
  }

  const unions = unionsWithPartners(data, index, person.id);
  const parents = index.parentsOf.get(person.id) ?? [];
  const children = index.childrenOf.get(person.id) ?? [];
  const siblings = siblingsOf(index, person.id);
  const events = data.lifeEvents
    .filter((e) => e.personId === person.id)
    .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));

  const PersonChip = ({ pid, badge }: { pid: string; badge?: React.ReactNode }) => {
    const p = data.persons[pid];
    if (!p) return null;
    return (
      <Link
        href={`/person/${pid}`}
        className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-sm text-slate-200 hover:border-slate-600"
      >
        <span>{fullName(p)}</span>
        <span className="text-xs text-slate-500">{lifespan(p)}</span>
        {badge}
      </Link>
    );
  };

  return (
    <Shell>
      <div className="mx-auto max-w-3xl px-6 py-8">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-slate-200">
            <ArrowLeft size={15} /> Back to tree
          </Link>
          <Link
            href={`/?focus=${person.id}`}
            className="flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-3 py-1.5 text-sm font-medium text-amber-300 hover:bg-amber-500/25"
          >
            <Crosshair size={14} /> Open in tree
          </Link>
        </div>

        <header className="mb-8">
          <h1 className="text-3xl font-bold text-slate-50">{fullName(person)}</h1>
          <div className="mt-1 text-slate-400">
            {lifespan(person)}
            {person.deathDate ? ' · deceased' : ''}
          </div>
          {person.bio && (
            <p className="mt-4 max-w-2xl leading-relaxed text-slate-300">{person.bio}</p>
          )}
        </header>

        <div className="grid gap-8 md:grid-cols-2">
          <div className="space-y-6">
            <Section title="Partnerships">
              <div className="space-y-2">
                {unions.length === 0 && <p className="text-sm text-slate-600">None recorded.</p>}
                {unions.map(({ union, others }) => (
                  <div key={union.id} className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                    <div className="flex items-center justify-between">
                      <div className="flex flex-wrap gap-2">
                        {others.map((o) => (
                          <Link key={o} href={`/person/${o}`} className="text-sky-300 hover:underline">
                            {data.persons[o] ? fullName(data.persons[o]) : 'Unknown'}
                          </Link>
                        ))}
                      </div>
                      <StatusBadge status={union.status} />
                    </div>
                    {(union.startDate || union.endDate) && (
                      <div className="mt-1 text-xs text-slate-500">
                        {union.startDate ?? '?'}
                        {union.endDate ? ` → ${union.endDate}` : ''}
                      </div>
                    )}
                    {union.notes && <div className="mt-1 text-xs text-slate-500">{union.notes}</div>}
                  </div>
                ))}
              </div>
            </Section>

            <Section title="Parents">
              <div className="space-y-2">
                {parents.length === 0 && <p className="text-sm text-slate-600">None recorded.</p>}
                {parents.map((pc) => (
                  <PersonChip
                    key={pc.id}
                    pid={pc.parentId}
                    badge={pc.role !== 'biological' ? <RoleBadge role={pc.role} /> : undefined}
                  />
                ))}
              </div>
            </Section>

            <Section title="Siblings">
              <div className="space-y-2">
                {siblings.length === 0 && <p className="text-sm text-slate-600">None recorded.</p>}
                {siblings.map((s) => (
                  <PersonChip
                    key={s.personId}
                    pid={s.personId}
                    badge={
                      s.kind !== 'full' ? (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] uppercase text-slate-400">
                          {s.kind}
                        </span>
                      ) : undefined
                    }
                  />
                ))}
              </div>
            </Section>

            <Section title="Children">
              <div className="space-y-2">
                {children.length === 0 && <p className="text-sm text-slate-600">None recorded.</p>}
                {children.map((pc) => (
                  <PersonChip
                    key={pc.id}
                    pid={pc.childId}
                    badge={pc.role !== 'biological' ? <RoleBadge role={pc.role} /> : undefined}
                  />
                ))}
              </div>
            </Section>
          </div>

          <div>
            <Section title="Life timeline">
              <div className="rounded-lg border border-slate-800 bg-slate-900/40 p-4">
                <EventTimeline events={events} />
              </div>
            </Section>
          </div>
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="h-screen overflow-y-auto bg-slate-950">{children}</div>;
}
