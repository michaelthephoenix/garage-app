'use client';

import { ChevronDown, ChevronUp, Crosshair, Minus, Plus } from 'lucide-react';
import { useReactFlow } from '@xyflow/react';
import { useFamily } from '@/lib/store';
import { fullName } from '@/types/family';

function Stepper({
  label,
  icon,
  value,
  onChange,
}: {
  label: string;
  icon: React.ReactNode;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-2 py-1">
      <span className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-slate-400">
        {icon}
        {label}
      </span>
      <button
        onClick={() => onChange(Math.max(0, value - 1))}
        className="rounded p-0.5 text-slate-300 hover:bg-slate-700"
        aria-label={`fewer ${label}`}
      >
        <Minus size={13} />
      </button>
      <span className="w-4 text-center text-sm font-semibold text-slate-100">{value}</span>
      <button
        onClick={() => onChange(Math.min(8, value + 1))}
        className="rounded p-0.5 text-slate-300 hover:bg-slate-700"
        aria-label={`more ${label}`}
      >
        <Plus size={13} />
      </button>
    </div>
  );
}

/**
 * Floating controls: expand/collapse how many generations are visible
 * above and below the focus, plus a re-center button.
 */
export function CanvasToolbar() {
  const {
    data,
    focusId,
    ancestorDepth,
    descendantDepth,
    setAncestorDepth,
    setDescendantDepth,
  } = useFamily();
  const { fitView } = useReactFlow();
  const focus = focusId ? data.persons[focusId] : null;

  return (
    <div className="absolute left-1/2 top-4 flex -translate-x-1/2 items-center gap-2">
      <Stepper
        label="up"
        icon={<ChevronUp size={13} />}
        value={ancestorDepth}
        onChange={setAncestorDepth}
      />
      <Stepper
        label="down"
        icon={<ChevronDown size={13} />}
        value={descendantDepth}
        onChange={setDescendantDepth}
      />
      <button
        onClick={() => fitView({ duration: 600, padding: 0.2 })}
        className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
        title="Fit whole view"
      >
        <Crosshair size={13} />
        Fit
      </button>
      {focus && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-300">
          Viewing <span className="font-semibold">{fullName(focus)}</span>&apos;s tree
        </div>
      )}
    </div>
  );
}
