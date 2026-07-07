'use client';

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  emptyFamily,
  FamilyData,
  LifeEvent,
  ParentRole,
  Person,
  UnionStatus,
} from '@/types/family';
import { buildIndex, defaultFocus } from './kinship';
import { seedFamily } from './seed';

const STORAGE_KEY = 'family-graph-v1';

function newId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

export interface FamilyStore {
  data: FamilyData;
  ready: boolean;

  focusId: string | null;
  setFocus: (id: string | null) => void;
  selectedId: string | null;
  setSelected: (id: string | null) => void;

  ancestorDepth: number;
  descendantDepth: number;
  setAncestorDepth: (n: number) => void;
  setDescendantDepth: (n: number) => void;

  addPerson: (p: Omit<Person, 'id' | 'createdAt'>) => string;
  updatePerson: (id: string, patch: Partial<Person>) => void;
  deletePerson: (id: string) => void;

  addUnion: (personIds: string[], status: UnionStatus, startDate?: string, endDate?: string) => string;
  addParentChild: (parentId: string, childId: string, role: ParentRole) => void;
  addLifeEvent: (e: Omit<LifeEvent, 'id'>) => void;
  deleteLifeEvent: (id: string) => void;

  resetToDemo: () => void;
}

const Ctx = createContext<FamilyStore | null>(null);

export function FamilyProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<FamilyData>(emptyFamily);
  const [ready, setReady] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [selectedId, setSelected] = useState<string | null>(null);
  const [ancestorDepth, setAncestorDepth] = useState(3);
  const [descendantDepth, setDescendantDepth] = useState(3);
  const loadedRef = useRef(false);

  // Load from localStorage (or seed) after mount to avoid SSR mismatch.
  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    let next: FamilyData;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      next = raw ? (JSON.parse(raw) as FamilyData) : seedFamily();
    } catch {
      next = seedFamily();
    }
    setData(next);
    setFocusId(defaultFocus(next, buildIndex(next)));
    setReady(true);
  }, []);

  // Persist on change (after initial load).
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // storage full/unavailable — keep going in memory
    }
  }, [data, ready]);

  const setFocus = useCallback((id: string | null) => {
    setFocusId(id);
  }, []);

  const addPerson = useCallback((p: Omit<Person, 'id' | 'createdAt'>) => {
    const id = newId('p');
    setData((d) => ({
      ...d,
      persons: {
        ...d.persons,
        [id]: { ...p, id, createdAt: new Date().toISOString() },
      },
    }));
    return id;
  }, []);

  const updatePerson = useCallback((id: string, patch: Partial<Person>) => {
    setData((d) => {
      const cur = d.persons[id];
      if (!cur) return d;
      return {
        ...d,
        persons: { ...d.persons, [id]: { ...cur, ...patch, id } },
      };
    });
  }, []);

  const deletePerson = useCallback(
    (id: string) => {
      setData((d) => {
        const persons = { ...d.persons };
        delete persons[id];
        const unionPartners = d.unionPartners.filter((up) => up.personId !== id);
        const keptUnionIds = new Set(unionPartners.map((up) => up.unionId));
        const unions: FamilyData['unions'] = {};
        for (const [uid, u] of Object.entries(d.unions)) {
          if (keptUnionIds.has(uid)) unions[uid] = u;
        }
        return {
          persons,
          unions,
          unionPartners,
          parentChild: d.parentChild.filter(
            (pc) => pc.parentId !== id && pc.childId !== id
          ),
          lifeEvents: d.lifeEvents.filter((e) => e.personId !== id),
        };
      });
      setSelected((s) => (s === id ? null : s));
      setFocusId((f) => (f === id ? null : f));
    },
    []
  );

  const addUnion = useCallback(
    (personIds: string[], status: UnionStatus, startDate?: string, endDate?: string) => {
      const unionId = newId('u');
      setData((d) => ({
        ...d,
        unions: { ...d.unions, [unionId]: { id: unionId, status, startDate, endDate } },
        unionPartners: [
          ...d.unionPartners,
          ...personIds.map((pid) => ({
            id: newId('up'),
            unionId,
            personId: pid,
          })),
        ],
      }));
      return unionId;
    },
    []
  );

  const addParentChild = useCallback(
    (parentId: string, childId: string, role: ParentRole) => {
      setData((d) => {
        if (
          parentId === childId ||
          d.parentChild.some(
            (pc) => pc.parentId === parentId && pc.childId === childId
          )
        ) {
          return d;
        }
        return {
          ...d,
          parentChild: [
            ...d.parentChild,
            { id: newId('pc'), parentId, childId, role },
          ],
        };
      });
    },
    []
  );

  const addLifeEvent = useCallback((e: Omit<LifeEvent, 'id'>) => {
    setData((d) => ({
      ...d,
      lifeEvents: [...d.lifeEvents, { ...e, id: newId('le') }],
    }));
  }, []);

  const deleteLifeEvent = useCallback((id: string) => {
    setData((d) => ({
      ...d,
      lifeEvents: d.lifeEvents.filter((e) => e.id !== id),
    }));
  }, []);

  const resetToDemo = useCallback(() => {
    const next = seedFamily();
    setData(next);
    setSelected(null);
    setFocusId(defaultFocus(next, buildIndex(next)));
  }, []);

  // If focus was cleared (deletion, empty data), re-derive a sensible one.
  useEffect(() => {
    if (!ready) return;
    if (focusId && data.persons[focusId]) return;
    setFocusId(defaultFocus(data, buildIndex(data)));
  }, [data, focusId, ready]);

  const value = useMemo<FamilyStore>(
    () => ({
      data,
      ready,
      focusId,
      setFocus,
      selectedId,
      setSelected,
      ancestorDepth,
      descendantDepth,
      setAncestorDepth,
      setDescendantDepth,
      addPerson,
      updatePerson,
      deletePerson,
      addUnion,
      addParentChild,
      addLifeEvent,
      deleteLifeEvent,
      resetToDemo,
    }),
    [
      data,
      ready,
      focusId,
      setFocus,
      selectedId,
      ancestorDepth,
      descendantDepth,
      addPerson,
      updatePerson,
      deletePerson,
      addUnion,
      addParentChild,
      addLifeEvent,
      deleteLifeEvent,
      resetToDemo,
    ]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFamily(): FamilyStore {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useFamily must be used inside <FamilyProvider>');
  return ctx;
}
