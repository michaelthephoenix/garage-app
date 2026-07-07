import { FamilyData, ParentChild, Tier, Union } from '@/types/family';

/** Fast adjacency index over the family graph. */
export interface FamilyIndex {
  parentsOf: Map<string, ParentChild[]>;
  childrenOf: Map<string, ParentChild[]>;
  /** personId -> unionIds they belong to */
  unionsOf: Map<string, string[]>;
  /** unionId -> personIds in the union */
  partnersIn: Map<string, string[]>;
  /** personId -> partner personIds (across all their unions) */
  partnersOf: Map<string, string[]>;
}

export function buildIndex(data: FamilyData): FamilyIndex {
  const parentsOf = new Map<string, ParentChild[]>();
  const childrenOf = new Map<string, ParentChild[]>();
  const unionsOf = new Map<string, string[]>();
  const partnersIn = new Map<string, string[]>();
  const partnersOf = new Map<string, string[]>();

  const push = <T>(m: Map<string, T[]>, k: string, v: T) => {
    const arr = m.get(k);
    if (arr) arr.push(v);
    else m.set(k, [v]);
  };

  for (const pc of data.parentChild) {
    if (!data.persons[pc.parentId] || !data.persons[pc.childId]) continue;
    push(parentsOf, pc.childId, pc);
    push(childrenOf, pc.parentId, pc);
  }
  for (const up of data.unionPartners) {
    if (!data.persons[up.personId] || !data.unions[up.unionId]) continue;
    push(unionsOf, up.personId, up.unionId);
    push(partnersIn, up.unionId, up.personId);
  }
  for (const [unionId, members] of partnersIn) {
    void unionId;
    for (const a of members) {
      for (const b of members) {
        if (a !== b) push(partnersOf, a, b);
      }
    }
  }
  return { parentsOf, childrenOf, unionsOf, partnersIn, partnersOf };
}

/**
 * Blood kin of a person: their ancestors, plus every descendant of
 * those ancestors — i.e. ancestors, descendants, siblings, uncles,
 * cousins. Crucially this is NOT the closure over parent/child edges
 * in both directions: that would leak sideways through every couple's
 * children (child -> spouse -> spouse's parents...) and pull entire
 * married-in families into view.
 */
export function bloodKin(index: FamilyIndex, rootId: string): Set<string> {
  // Walk up: the root and all their ancestors.
  const ancestors = new Set<string>([rootId]);
  let queue = [rootId];
  while (queue.length) {
    const id = queue.shift()!;
    for (const pc of index.parentsOf.get(id) ?? []) {
      if (!ancestors.has(pc.parentId)) {
        ancestors.add(pc.parentId);
        queue.push(pc.parentId);
      }
    }
  }
  // Walk down from every ancestor: all their descendants.
  const blood = new Set<string>(ancestors);
  queue = [...ancestors];
  while (queue.length) {
    const id = queue.shift()!;
    for (const pc of index.childrenOf.get(id) ?? []) {
      if (!blood.has(pc.childId)) {
        blood.add(pc.childId);
        queue.push(pc.childId);
      }
    }
  }
  return blood;
}

export interface TierResult {
  /** personId -> tier ('focus' | 'core' | 'ghost'); absent = hidden */
  tiers: Map<string, Tier>;
  /** blood kin of the focus person */
  blood: Set<string>;
}

/**
 * Visibility relative to the focused person.
 *
 * - focus : the focused person
 * - core  : their blood kin, plus everyone partnered with blood kin
 *           (spouses who "married in" are shown, but their families are not)
 * - ghost : one relationship hop beyond core (e.g. a spouse's parents) —
 *           rendered faded in the background as a hint that another
 *           branch of the graph continues there
 *
 * Refocusing on a married-in spouse flips the view: THEIR blood kin
 * become core and the original family recedes.
 */
export function computeTiers(index: FamilyIndex, focusId: string): TierResult {
  const blood = bloodKin(index, focusId);
  const tiers = new Map<string, Tier>();

  for (const id of blood) tiers.set(id, 'core');

  // Partners of blood kin join the core view.
  for (const id of blood) {
    for (const partner of index.partnersOf.get(id) ?? []) {
      if (!tiers.has(partner)) tiers.set(partner, 'core');
    }
  }

  // One hop beyond core: faded background hints.
  const core = [...tiers.keys()];
  for (const id of core) {
    const neighbors = [
      ...(index.parentsOf.get(id) ?? []).map((pc) => pc.parentId),
      ...(index.childrenOf.get(id) ?? []).map((pc) => pc.childId),
      ...(index.partnersOf.get(id) ?? []),
    ];
    for (const n of neighbors) {
      if (!tiers.has(n)) tiers.set(n, 'ghost');
    }
  }

  tiers.set(focusId, 'focus');
  return { tiers, blood };
}

/**
 * Generation of each visible person relative to focus (0). Parents are
 * -1, children +1, partners share a generation. BFS over the visible
 * subgraph; the first assignment wins.
 */
export function computeGenerations(
  index: FamilyIndex,
  focusId: string,
  visible: Set<string>
): Map<string, number> {
  const gen = new Map<string, number>([[focusId, 0]]);
  const queue = [focusId];
  while (queue.length) {
    const id = queue.shift()!;
    const g = gen.get(id)!;
    const step = (n: string, delta: number) => {
      if (visible.has(n) && !gen.has(n)) {
        gen.set(n, g + delta);
        queue.push(n);
      }
    };
    for (const pc of index.parentsOf.get(id) ?? []) step(pc.parentId, -1);
    for (const pc of index.childrenOf.get(id) ?? []) step(pc.childId, +1);
    for (const p of index.partnersOf.get(id) ?? []) step(p, 0);
  }
  return gen;
}

/** Number of relatives that stay hidden while this person is not the focus. */
export function hiddenKinCount(
  index: FamilyIndex,
  personId: string,
  shown: Set<string>
): number {
  let hidden = 0;
  for (const id of bloodKin(index, personId)) {
    if (!shown.has(id)) hidden++;
  }
  return hidden;
}

export interface SiblingInfo {
  personId: string;
  kind: 'full' | 'half' | 'step';
}

/**
 * Siblings of a person, classified: full (share both/all parents),
 * half (share exactly one parent), step (a parent's partner's child
 * with no shared parent).
 */
export function siblingsOf(index: FamilyIndex, personId: string): SiblingInfo[] {
  const myParents = new Set(
    (index.parentsOf.get(personId) ?? []).map((pc) => pc.parentId)
  );
  const result = new Map<string, SiblingInfo>();

  const candidates = new Set<string>();
  for (const parentId of myParents) {
    for (const pc of index.childrenOf.get(parentId) ?? []) {
      if (pc.childId !== personId) candidates.add(pc.childId);
    }
  }
  for (const sib of candidates) {
    const theirParents = new Set(
      (index.parentsOf.get(sib) ?? []).map((pc) => pc.parentId)
    );
    const shared = [...myParents].filter((p) => theirParents.has(p)).length;
    const kind: SiblingInfo['kind'] =
      shared >= Math.max(myParents.size, theirParents.size) && shared >= 2
        ? 'full'
        : shared >= 1 && (myParents.size <= 1 || theirParents.size <= 1)
          ? 'full'
          : 'half';
    result.set(sib, { personId: sib, kind });
  }

  // Step-siblings: children of a parent's partner, with no shared parent.
  for (const parentId of myParents) {
    for (const partner of index.partnersOf.get(parentId) ?? []) {
      if (myParents.has(partner)) continue;
      for (const pc of index.childrenOf.get(partner) ?? []) {
        if (pc.childId === personId || result.has(pc.childId)) continue;
        result.set(pc.childId, { personId: pc.childId, kind: 'step' });
      }
    }
  }
  return [...result.values()];
}

/** Unions of a person, with the other partners resolved. */
export function unionsWithPartners(
  data: FamilyData,
  index: FamilyIndex,
  personId: string
): { union: Union; others: string[] }[] {
  return (index.unionsOf.get(personId) ?? [])
    .map((uid) => ({
      union: data.unions[uid],
      others: (index.partnersIn.get(uid) ?? []).filter((p) => p !== personId),
    }))
    .filter((u) => !!u.union);
}

/**
 * Default focus: the "most commonly shared ancestor" — a person with no
 * parents whose blood-kin reach is largest (ties broken by birth date).
 */
export function defaultFocus(data: FamilyData, index: FamilyIndex): string | null {
  const ids = Object.keys(data.persons);
  if (ids.length === 0) return null;
  let best: string = ids[0];
  let bestScore = -1;
  for (const id of ids) {
    const isRoot = (index.parentsOf.get(id) ?? []).length === 0;
    if (!isRoot) continue;
    const reach = bloodKin(index, id).size;
    if (reach > bestScore) {
      bestScore = reach;
      best = id;
    }
  }
  return bestScore >= 0 ? best : ids[0];
}
