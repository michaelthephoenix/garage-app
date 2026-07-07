'use client';

import { memo } from 'react';
import { Handle, NodeProps, Position } from '@xyflow/react';
import { Tier } from '@/types/family';

export interface UnionNodeData extends Record<string, unknown> {
  status: string;
  tier: Tier;
}

const ACTIVE = new Set(['married', 'partners', 'engaged']);

function UnionNodeInner({ data }: NodeProps) {
  const { status, tier } = data as UnionNodeData;
  const active = ACTIVE.has(status);
  const ghost = tier === 'ghost';

  return (
    <div
      title={status}
      className={[
        'flex h-4 w-4 items-center justify-center rounded-full border transition-opacity duration-500',
        active
          ? 'border-rose-400/80 bg-rose-500/25'
          : 'border-slate-500 bg-slate-800',
        ghost ? 'opacity-30' : 'opacity-100',
      ].join(' ')}
    >
      <Handle type="target" position={Position.Left} id="left" className="!h-1 !w-1 !border-0 !bg-transparent" />
      <Handle type="target" position={Position.Right} id="right" className="!h-1 !w-1 !border-0 !bg-transparent" />
      <Handle type="source" position={Position.Bottom} id="bottom" className="!h-1 !w-1 !border-0 !bg-transparent" />
      <span
        className={[
          'block h-1.5 w-1.5 rounded-full',
          active ? 'bg-rose-400' : 'bg-slate-500',
        ].join(' ')}
      />
    </div>
  );
}

export const UnionNode = memo(UnionNodeInner);
