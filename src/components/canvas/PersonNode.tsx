'use client';

import { memo } from 'react';
import { Handle, NodeProps, Position } from '@xyflow/react';
import { Person, Tier, fullName, lifespan } from '@/types/family';
import { PERSON_H, PERSON_W } from '@/lib/layout';

export interface PersonNodeData extends Record<string, unknown> {
  person: Person;
  tier: Tier;
  marriedIn: boolean;
  hiddenKin: number;
}

const sexAccent: Record<string, string> = {
  male: 'from-sky-500/30 to-sky-500/5 text-sky-300',
  female: 'from-rose-500/30 to-rose-500/5 text-rose-300',
  other: 'from-violet-500/30 to-violet-500/5 text-violet-300',
  unknown: 'from-slate-500/30 to-slate-500/5 text-slate-300',
};

function initials(p: Person): string {
  return (p.firstName[0] ?? '?') + (p.lastName?.[0] ?? '');
}

function PersonNodeInner({ data }: NodeProps) {
  const { person, tier, marriedIn, hiddenKin } = data as PersonNodeData;
  const isFocus = tier === 'focus';
  const isGhost = tier === 'ghost';
  const deceased = !!person.deathDate;

  return (
    <div
      style={{ width: PERSON_W, height: PERSON_H }}
      className={[
        'relative flex items-center gap-2.5 rounded-xl border px-3 transition-all duration-500',
        'bg-slate-900/95 backdrop-blur',
        isFocus
          ? 'border-amber-400 shadow-[0_0_28px_rgba(251,191,36,0.35)] ring-2 ring-amber-400/50'
          : isGhost
            ? 'border-slate-700/60'
            : 'border-slate-600/80 shadow-lg shadow-black/40 hover:border-slate-400',
        isGhost ? 'opacity-40 saturate-0' : 'opacity-100',
        'cursor-pointer select-none',
      ].join(' ')}
    >
      <Handle type="target" position={Position.Top} id="top" className="!h-1.5 !w-1.5 !border-0 !bg-slate-500" />
      <Handle type="source" position={Position.Bottom} id="bottom" className="!h-1.5 !w-1.5 !border-0 !bg-slate-500" />
      <Handle type="source" position={Position.Left} id="left" className="!h-1.5 !w-1.5 !border-0 !bg-transparent" />
      <Handle type="source" position={Position.Right} id="right" className="!h-1.5 !w-1.5 !border-0 !bg-transparent" />

      <div
        className={[
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-sm font-semibold',
          sexAccent[person.sex] ?? sexAccent.unknown,
          deceased ? 'grayscale' : '',
        ].join(' ')}
      >
        {initials(person)}
      </div>

      <div className="min-w-0">
        <div
          className={[
            'truncate text-[13px] font-semibold leading-tight',
            isFocus ? 'text-amber-200' : 'text-slate-100',
          ].join(' ')}
        >
          {fullName(person)}
        </div>
        <div className="truncate text-[11px] text-slate-400">
          {lifespan(person)}
          {deceased ? ' †' : ''}
        </div>
      </div>

      {hiddenKin > 0 && (
        <div
          title={`${hiddenKin} more relatives — click to explore ${person.firstName}'s family`}
          className="absolute -right-2 -top-2 rounded-full border border-indigo-400/60 bg-indigo-950 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-300 shadow"
        >
          +{hiddenKin}
        </div>
      )}

      {marriedIn && !isFocus && (
        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-slate-800 px-1.5 text-[9px] uppercase tracking-wide text-slate-400 border border-slate-700">
          married in
        </div>
      )}
    </div>
  );
}

export const PersonNode = memo(PersonNodeInner);
