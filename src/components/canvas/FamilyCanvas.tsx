'use client';

import { useEffect, useMemo } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  Edge,
  MiniMap,
  Node,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useFamily } from '@/lib/store';
import { layoutFamily, PERSON_H, PERSON_W } from '@/lib/layout';
import { PersonNode } from './PersonNode';
import { UnionNode } from './UnionNode';
import { CanvasToolbar } from './CanvasToolbar';

const nodeTypes = { person: PersonNode, union: UnionNode };

const ACTIVE_UNION = new Set(['married', 'partners', 'engaged']);

function edgeStyle(type: 'partner' | 'parent', flavor: string, ghost: boolean) {
  let stroke = '#38bdf8';
  let dash: string | undefined;
  if (type === 'partner') {
    if (ACTIVE_UNION.has(flavor)) stroke = '#fb7185';
    else {
      stroke = '#64748b';
      dash = '6 4';
    }
  } else {
    switch (flavor) {
      case 'adoptive':
        stroke = '#34d399';
        dash = '6 4';
        break;
      case 'step':
        stroke = '#fbbf24';
        dash = '3 4';
        break;
      case 'foster':
      case 'guardian':
        stroke = '#a78bfa';
        dash = '6 4';
        break;
      default:
        stroke = '#38bdf8';
    }
  }
  return {
    stroke,
    strokeWidth: type === 'partner' ? 2 : 1.75,
    strokeDasharray: dash,
    opacity: ghost ? 0.18 : type === 'parent' && flavor === 'biological' ? 0.75 : 0.9,
    transition: 'opacity 0.5s',
  };
}

function CanvasInner() {
  const { data, ready, focusId, setSelected, setFocus, ancestorDepth, descendantDepth } =
    useFamily();
  const { setCenter } = useReactFlow();

  const layout = useMemo(() => {
    if (!focusId) return { persons: [], unions: [], edges: [], focus: undefined };
    return layoutFamily(data, { focusId, ancestorDepth, descendantDepth });
  }, [data, focusId, ancestorDepth, descendantDepth]);

  const nodes = useMemo<Node[]>(() => {
    const personNodes: Node[] = layout.persons.map((p) => ({
      id: p.id,
      type: 'person',
      position: { x: p.x - PERSON_W / 2, y: p.y - PERSON_H / 2 },
      data: {
        person: data.persons[p.id],
        tier: p.tier,
        marriedIn: p.marriedIn,
        hiddenKin: p.hiddenKin,
      },
      draggable: false,
      zIndex: p.tier === 'ghost' ? 0 : 10,
    }));
    const unionNodes: Node[] = layout.unions.map((u) => ({
      id: u.id,
      type: 'union',
      position: { x: u.x - 8, y: u.y - 8 },
      data: { status: u.status, tier: u.tier },
      draggable: false,
      selectable: false,
      zIndex: 5,
    }));
    return [...personNodes, ...unionNodes];
  }, [layout, data.persons]);

  const edges = useMemo<Edge[]>(
    () =>
      layout.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle,
        targetHandle: e.targetHandle,
        type: e.type === 'partner' ? 'straight' : 'smoothstep',
        style: edgeStyle(e.type, e.flavor, e.tier === 'ghost'),
        selectable: false,
        focusable: false,
      })),
    [layout.edges]
  );

  // Glide the camera to the focused person whenever focus (or layout) moves.
  useEffect(() => {
    if (layout.focus) {
      setCenter(layout.focus.x, layout.focus.y, { zoom: 0.95, duration: 800 });
    }
  }, [layout.focus?.x, layout.focus?.y, focusId, setCenter]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center text-slate-500">
        Loading family…
      </div>
    );
  }

  if (Object.keys(data.persons).length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
        <div className="text-lg font-medium">No one here yet</div>
        <div className="text-sm text-slate-500">
          Add the first person from the left sidebar, or load the demo family.
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        nodesConnectable={false}
        nodesDraggable={false}
        proOptions={{ hideAttribution: true }}
        minZoom={0.15}
        maxZoom={2}
        onNodeClick={(_, node) => {
          if (node.type === 'person') {
            setSelected(node.id);
            setFocus(node.id);
          }
        }}
        onPaneClick={() => setSelected(null)}
      >
        <Background variant={BackgroundVariant.Dots} gap={26} size={1.4} color="#233047" />
        <Controls
          position="bottom-right"
          showInteractive={false}
          className="!border-slate-700 !bg-slate-900 [&>button]:!border-slate-700 [&>button]:!bg-slate-900 [&>button]:!fill-slate-300 [&>button:hover]:!bg-slate-800"
        />
        <MiniMap
          position="top-right"
          pannable
          zoomable
          className="!bg-slate-900/90 !border !border-slate-700 rounded-lg overflow-hidden"
          maskColor="rgba(9,14,26,0.7)"
          nodeColor={(n) =>
            n.type === 'union'
              ? '#fb7185'
              : (n.data as { tier?: string }).tier === 'ghost'
                ? '#334155'
                : (n.data as { tier?: string }).tier === 'focus'
                  ? '#fbbf24'
                  : '#64748b'
          }
        />
      </ReactFlow>

      <CanvasToolbar />
      <Legend />
    </div>
  );
}

function Legend() {
  return (
    <div className="pointer-events-none absolute bottom-4 left-4 rounded-lg border border-slate-700/70 bg-slate-900/85 px-3 py-2 text-[11px] text-slate-400 backdrop-blur">
      <div className="mb-1 font-semibold uppercase tracking-wider text-slate-500">Legend</div>
      <div className="grid grid-cols-1 gap-1">
        <span className="flex items-center gap-2">
          <i className="h-0.5 w-5 bg-rose-400" /> partners / married
        </span>
        <span className="flex items-center gap-2">
          <i className="h-0.5 w-5 border-t-2 border-dashed border-slate-500" /> divorced / separated
        </span>
        <span className="flex items-center gap-2">
          <i className="h-0.5 w-5 bg-sky-400" /> parent → child
        </span>
        <span className="flex items-center gap-2">
          <i className="h-0.5 w-5 border-t-2 border-dashed border-emerald-400" /> adoptive
        </span>
        <span className="flex items-center gap-2">
          <i className="h-0.5 w-5 border-t-2 border-dashed border-amber-400" /> step
        </span>
        <span className="flex items-center gap-2">
          <span className="rounded-full border border-indigo-400/60 bg-indigo-950 px-1 text-[9px] font-semibold text-indigo-300">
            +N
          </span>
          hidden family — click person to unfold
        </span>
      </div>
    </div>
  );
}

export function FamilyCanvas() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}
