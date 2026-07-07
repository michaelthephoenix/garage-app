import { FamilyData, Tier } from '@/types/family';
import {
  buildIndex,
  computeGenerations,
  computeTiers,
  FamilyIndex,
  hiddenKinCount,
} from './kinship';

// ---- geometry constants -------------------------------------------------

export const PERSON_W = 168;
export const PERSON_H = 72;
const SLOT_W = PERSON_W + 36; // horizontal slot per person
const BLOCK_GAP = 48; // extra gap between blocks
const LEVEL_H = 190; // vertical distance between generations

// ---- output shapes ------------------------------------------------------

export interface LaidOutPerson {
  kind: 'person';
  id: string; // person id
  x: number; // center x
  y: number; // center y
  tier: Tier;
  gen: number;
  marriedIn: boolean; // in view only through a partnership with blood kin
  hiddenKin: number; // relatives that unfold when this person is focused
}

export interface LaidOutUnion {
  kind: 'union';
  id: string; // union id
  x: number;
  y: number;
  tier: Tier;
  status: string;
}

export interface LayoutEdge {
  id: string;
  type: 'partner' | 'parent';
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  tier: Tier;
  /** union status for partner edges; parent role for parent edges */
  flavor: string;
}

export interface FamilyLayout {
  persons: LaidOutPerson[];
  unions: LaidOutUnion[];
  edges: LayoutEdge[];
  focus?: { x: number; y: number };
}

export interface LayoutOptions {
  focusId: string;
  ancestorDepth: number; // generations shown above focus
  descendantDepth: number; // generations shown below focus
}

// ---- main ---------------------------------------------------------------

export function layoutFamily(data: FamilyData, opts: LayoutOptions): FamilyLayout {
  const index = buildIndex(data);
  if (!data.persons[opts.focusId]) return { persons: [], unions: [], edges: [] };

  const { tiers, blood } = computeTiers(index, opts.focusId);
  const visible = new Set(tiers.keys());
  const gens = computeGenerations(index, opts.focusId, visible);

  // Clamp to the requested generation window; drop anything unreachable.
  const shown = new Set<string>();
  for (const id of visible) {
    const g = gens.get(id);
    if (g === undefined) continue;
    if (g < -opts.ancestorDepth || g > opts.descendantDepth) continue;
    shown.add(id);
  }

  const levels = groupByLevel(shown, gens);
  const blocks = buildBlocks(index, levels, gens);
  orderBlocks(blocks, index, gens);
  const pos = assignPositions(blocks);

  // ---- build node list ----
  const persons: LaidOutPerson[] = [];
  for (const id of shown) {
    const p = pos.get(id);
    if (!p) continue;
    const tier = tiers.get(id)!;
    const marriedIn = tier !== 'ghost' && !blood.has(id);
    persons.push({
      kind: 'person',
      id,
      x: p.x,
      y: p.y,
      tier,
      gen: gens.get(id)!,
      marriedIn,
      hiddenKin:
        marriedIn || tier === 'ghost' ? hiddenKinCount(index, id, shown) : 0,
    });
  }

  // ---- unions & edges ----
  const unions: LaidOutUnion[] = [];
  const edges: LayoutEdge[] = [];
  const unionVisible = new Map<string, string[]>(); // unionId -> visible partners

  for (const [unionId, members] of index.partnersIn) {
    const vis = members.filter((m) => pos.has(m));
    if (vis.length >= 2) unionVisible.set(unionId, vis);
  }

  for (const [unionId, members] of unionVisible) {
    const union = data.unions[unionId];
    const pts = members.map((m) => pos.get(m)!);
    const x = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const y = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const tier = mildestTier(members.map((m) => tiers.get(m)!));
    unions.push({ kind: 'union', id: unionId, x, y, tier, status: union.status });

    for (const m of members) {
      const mp = pos.get(m)!;
      edges.push({
        id: `pe-${unionId}-${m}`,
        type: 'partner',
        source: m,
        target: unionId,
        sourceHandle: mp.x <= x ? 'right' : 'left',
        targetHandle: mp.x <= x ? 'left' : 'right',
        tier,
        flavor: union.status,
      });
    }
  }

  // Parent-child edges. If a child's visible parents share a visible
  // union, hang the child from the union junction; otherwise draw a
  // direct edge from each visible parent.
  for (const childId of shown) {
    const links = (index.parentsOf.get(childId) ?? []).filter((pc) =>
      pos.has(pc.parentId)
    );
    if (links.length === 0) continue;

    let handled = new Set<string>();
    if (links.length >= 2) {
      for (const [unionId, members] of unionVisible) {
        const inUnion = links.filter((pc) => members.includes(pc.parentId));
        if (inUnion.length >= 2) {
          const role = inUnion.every((pc) => pc.role === 'biological')
            ? 'biological'
            : inUnion.find((pc) => pc.role !== 'biological')!.role;
          edges.push({
            id: `ce-${unionId}-${childId}`,
            type: 'parent',
            source: unionId,
            target: childId,
            sourceHandle: 'bottom',
            targetHandle: 'top',
            tier: tiers.get(childId)!,
            flavor: role,
          });
          handled = new Set(inUnion.map((pc) => pc.parentId));
          break;
        }
      }
    }
    for (const pc of links) {
      if (handled.has(pc.parentId)) continue;
      edges.push({
        id: `ce-${pc.parentId}-${childId}`,
        type: 'parent',
        source: pc.parentId,
        target: childId,
        sourceHandle: 'bottom',
        targetHandle: 'top',
        tier: tiers.get(childId)!,
        flavor: pc.role,
      });
    }
  }

  const focusPos = pos.get(opts.focusId);
  return {
    persons,
    unions,
    edges,
    focus: focusPos ? { x: focusPos.x, y: focusPos.y } : undefined,
  };
}

// ---- layout internals ---------------------------------------------------

function groupByLevel(
  shown: Set<string>,
  gens: Map<string, number>
): Map<number, string[]> {
  const levels = new Map<number, string[]>();
  for (const id of shown) {
    const g = gens.get(id)!;
    const arr = levels.get(g);
    if (arr) arr.push(id);
    else levels.set(g, [id]);
  }
  return levels;
}

/**
 * A block is a run of people that must stay adjacent on a level:
 * a couple, a remarriage chain (ex — person — new spouse), or a single.
 */
interface Block {
  gen: number;
  members: string[]; // left-to-right
  x: number; // assigned center x
  order: number;
}

function buildBlocks(
  index: FamilyIndex,
  levels: Map<number, string[]>,
  gens: Map<string, number>
): Map<number, Block[]> {
  const result = new Map<number, Block[]>();
  for (const [gen, ids] of levels) {
    const inLevel = new Set(ids);
    const seen = new Set<string>();
    const blocks: Block[] = [];

    for (const id of ids) {
      if (seen.has(id)) continue;
      // Connected component over partner edges within this level.
      const comp: string[] = [];
      const queue = [id];
      seen.add(id);
      while (queue.length) {
        const cur = queue.shift()!;
        comp.push(cur);
        for (const p of index.partnersOf.get(cur) ?? []) {
          if (inLevel.has(p) && gens.get(p) === gen && !seen.has(p)) {
            seen.add(p);
            queue.push(p);
          }
        }
      }
      blocks.push({ gen, members: orderChain(comp, index), x: 0, order: 0 });
    }
    result.set(gen, blocks);
  }
  return result;
}

/** Order a partner-connected component as a path (ex - person - spouse). */
function orderChain(comp: string[], index: FamilyIndex): string[] {
  if (comp.length <= 2) return comp;
  const inComp = new Set(comp);
  const deg = (id: string) =>
    (index.partnersOf.get(id) ?? []).filter((p) => inComp.has(p)).length;
  const start = comp.find((id) => deg(id) === 1) ?? comp[0];
  const ordered: string[] = [];
  const used = new Set<string>();
  let cur: string | undefined = start;
  while (cur && !used.has(cur)) {
    ordered.push(cur);
    used.add(cur);
    cur = (index.partnersOf.get(cur) ?? []).find(
      (p) => inComp.has(p) && !used.has(p)
    );
  }
  for (const id of comp) if (!used.has(id)) ordered.push(id); // safety
  return ordered;
}

/** Barycenter ordering: pull blocks toward their relatives on other levels. */
function orderBlocks(
  blocks: Map<number, Block[]>,
  index: FamilyIndex,
  gens: Map<string, number>
) {
  void gens;
  // Initial x: sequential per level.
  for (const levelBlocks of blocks.values()) assignLevel(levelBlocks);

  const personX = new Map<string, number>();
  const refresh = () => {
    for (const levelBlocks of blocks.values()) {
      for (const b of levelBlocks) {
        b.members.forEach((m, i) => {
          personX.set(m, b.x + (i - (b.members.length - 1) / 2) * SLOT_W);
        });
      }
    }
  };
  refresh();

  for (let iter = 0; iter < 6; iter++) {
    for (const levelBlocks of blocks.values()) {
      for (const b of levelBlocks) {
        const neighbors: number[] = [];
        for (const m of b.members) {
          for (const pc of index.parentsOf.get(m) ?? []) {
            const x = personX.get(pc.parentId);
            if (x !== undefined) neighbors.push(x);
          }
          for (const pc of index.childrenOf.get(m) ?? []) {
            const x = personX.get(pc.childId);
            if (x !== undefined) neighbors.push(x);
          }
        }
        b.order = neighbors.length
          ? neighbors.reduce((s, v) => s + v, 0) / neighbors.length
          : b.x;
      }
      levelBlocks.sort((a, b) => a.order - b.order);
      assignLevel(levelBlocks, true);
    }
    refresh();
  }
}

/** Place blocks sequentially; optionally center the level on its desired mean. */
function assignLevel(levelBlocks: Block[], centerOnDesired = false) {
  const width = (b: Block) => b.members.length * SLOT_W;
  const total =
    levelBlocks.reduce((s, b) => s + width(b), 0) +
    BLOCK_GAP * Math.max(0, levelBlocks.length - 1);

  let cursor = -total / 2;
  for (const b of levelBlocks) {
    b.x = cursor + width(b) / 2;
    cursor += width(b) + BLOCK_GAP;
  }
  if (centerOnDesired && levelBlocks.length) {
    const meanAssigned =
      levelBlocks.reduce((s, b) => s + b.x, 0) / levelBlocks.length;
    const meanDesired =
      levelBlocks.reduce((s, b) => s + b.order, 0) / levelBlocks.length;
    const shift = meanDesired - meanAssigned;
    for (const b of levelBlocks) b.x += shift;
  }
}

function assignPositions(
  blocks: Map<number, Block[]>
): Map<string, { x: number; y: number }> {
  const pos = new Map<string, { x: number; y: number }>();
  for (const [gen, levelBlocks] of blocks) {
    for (const b of levelBlocks) {
      b.members.forEach((m, i) => {
        pos.set(m, {
          x: b.x + (i - (b.members.length - 1) / 2) * SLOT_W,
          y: gen * LEVEL_H,
        });
      });
    }
  }
  return pos;
}

function mildestTier(tiers: Tier[]): Tier {
  if (tiers.includes('focus')) return 'focus';
  if (tiers.includes('core')) return 'core';
  return 'ghost';
}
